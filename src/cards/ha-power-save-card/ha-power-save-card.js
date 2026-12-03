// HA Power Save Card (Claude AI, 2026-12-02): the whole "sparetilstand" (low power mode) page in one card – the state and a
// big on/off button, the level, the light and "when" choices as buttons, what the chosen level switches off (and what each
// part does right now), the plan with the price chart, which parts each level holds, and the limits.
// The card holds no saving logic: everything comes from the entities in the config (see README.md for the attribute
// shapes the card reads), so a YAML package and an integration can feed it the same way. Services follow each entity's
// domain: input_boolean/switch turn_on/off, input_select/select select_option, input_number/number and input_text/text
// set_value; the level in use may be an input_select or a sensor.
import { keepScroll } from "../shared/keep-scroll.js";
import { Drift, DRIFT_CSS, healthWarn } from "./drift.js";
import { psNow, money, moneyRound, definite, left, pauseWhen, levelName as LN, levelNames, levelColors } from "../shared/power-save.js";
import { OV_CSS, ovIds, offRows, offListHtml, offCount, histHtml, OFF_INFO, HIST_INFO } from "./overview.js"; // b25

const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const p2 = (n) => String(n).padStart(2, "0");
const clock = (d) => `${p2(d.getHours())}.${p2(d.getMinutes())}`;
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const kr = (v, d = 2) => Number(v).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const BAD = ["unknown", "unavailable", "", undefined, null];
const up = (t) => String(t || "").replace(/^./, (c) => c.toUpperCase());
const isoDay = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const PAUSE_INFO = "Pause slår alt tilbage med det samme. Når pausen er slut, fortsætter planen af sig selv. Pausen gælder også efter en genstart.";
const TOMORROW_INFO = "Her kan du se, hvornår der spares i morgen. Tryk \"Spring over\", hvis en periode skal køre helt normalt – så slukkes der intet i den. \"Kør alligevel\" fortryder det. Under \"Niveau i morgen\" kan du vælge ét niveau til hele dagen. \"Som valgt\" bruger det niveau, du plejer. Beløbene er et skøn ud fra prisen.";
const VAEK = "__vaek"; // b22: the "Væk" (Når ingen er hjemme) column in the device table

/** Money for the saving lines: "3,20 kr" (whole kroner from 100 or when exactly whole). */
export function fmtKr(v) { const n = num(v) ?? 0; return `${kr(n, n >= 100 || Number.isInteger(n) ? 0 : 2)} kr`; }
/** Energy: one decimal, two when under 0,1. */
export function fmtKwh(v) { const n = num(v) ?? 0; return `${kr(n, n > 0 && n < 0.1 ? 2 : 1)} kWh`; }
/** The small saving text of one part, or "" – saved (now/today) wins over expected; hidden when null or 0. Fields are optional. */
export function rowSaving(p) {
  const sk = num(p?.sparet_kr), sw = num(p?.sparet_kwh), fk = num(p?.forventet_kr), fw = num(p?.forventet_kwh);
  const txt = (k, w, pre) => {
    const parts = [k != null && k >= 0.005 ? `ca. ${fmtKr(k)}` : "", w != null && w >= 0.05 ? fmtKwh(w) : ""].filter(Boolean);
    return parts.length ? `${pre} ${parts.join(" · ")}` : "";
  };
  const saved = txt(sk, sw, "sparet"), expected = txt(fk, fw, "forventet");
  return p?.aktiv === true || (sk != null && sk > 0) ? saved || expected : expected;
}
/** The number shown at the right of a part: { kr, kwh, kind: "sparet"|"forventet" } or null (same rule as rowSaving). */
export function rowAmount(p) {
  const sk = num(p?.sparet_kr), sw = num(p?.sparet_kwh), fk = num(p?.forventet_kr), fw = num(p?.forventet_kwh);
  const has = (k, w) => (k != null && k >= 0.005) || (w != null && w >= 0.05);
  const saved = has(sk, sw) ? { kr: sk, kwh: sw, kind: "sparet" } : null, expected = has(fk, fw) ? { kr: fk, kwh: fw, kind: "forventet" } : null;
  return p?.aktiv === true || (sk != null && sk > 0) ? saved || expected : expected;
}
/** Parts in display order, or by impact (biggest kr first; parts not on the level last). rows: [{ p, on, amt }]. */
export function sortRows(rows, mode) {
  if (mode !== "impact") return rows;
  const v = (r) => (r.on || r.amt?.kind === "sparet" ? num(r.amt?.kr) ?? (num(r.amt?.kwh) ?? 0) / 10 : -1);
  return rows.map((r, i) => ({ r, i })).sort((a, b) => (Number(b.r.on) - Number(a.r.on)) || v(b.r) - v(a.r) || a.i - b.i).map((x) => x.r);
}
/** 7 day slots (local midnight) with the kr saved per day from recorder statistics ("change" per day). */
export function weekBars(stats, now = new Date()) {
  const days = Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i));
  const by = new Map();
  for (const x of Array.isArray(stats) ? stats : []) {
    const t = typeof x?.start === "number" ? x.start : Date.parse(x?.start);
    const d = new Date(t), v = num(x?.change);
    if (Number.isFinite(t) && v != null) { const k = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); by.set(k, (by.get(k) || 0) + Math.max(0, v)); }
  }
  return days.map((d) => ({ d, kr: by.get(d.getTime()) || 0 }));
}
/** Distinct lamp names: a repeated name gets " 2", " 3" … in list order. */
export function lampNames(lamps) {
  const count = {}, seen = {};
  for (const l of lamps) { const n = l?.navn || l?.id || ""; count[n] = (count[n] || 0) + 1; }
  return lamps.map((l) => { const n = l?.navn || l?.id || ""; if (count[n] < 2) return n; seen[n] = (seen[n] || 0) + 1; return seen[n] === 1 ? n : `${n} ${seen[n]}`; });
}
/**
 * Parts that use power but have no meter (no `kilde`). Left out: the light row, parts marked `ingen_maaler_noedvendig`,
 * and – until the integration marks them – Adaptive Lighting switches, which use no power themselves. → names
 */
export function noMeterParts(dele) {
  if (!Array.isArray(dele)) return null;
  return dele.filter((d) => d && typeof d === "object" && d.id !== "lys" && d.del !== "l" && !String(d.kilde ?? "").trim() && d.ingen_maaler_noedvendig !== true
    && !(/^switch\./.test(String(d.entity_id || "")) && String(d.entity_id).includes("adaptive_lighting")))
    .map((d) => String(d.navn ?? d.id ?? "").replace(/\s*\([^)]*\)\s*$/, "").trim()).filter(Boolean);
}
const HIST = new Map(); // statistic id → { t, bars, p } shared by all cards (fetched at most every 15 minutes)

/** The total line from `besparelse` (or ""): expected for the coming period, or saved today. */
export function totalSaving(b, now = new Date()) {
  if (!b || typeof b !== "object") return "";
  const join = (k, w) => [num(k) > 0 ? `ca. ${fmtKr(k)}` : "", num(w) > 0 ? fmtKwh(w) : ""].filter(Boolean).join(" · ");
  const fc = join(b.forventet_kr, b.forventet_kwh), sv = join(b.sparet_kr, b.sparet_kwh);
  if ((b.fase === "sparet" && sv) || (!fc && sv)) return `Sparet i dag ${sv}`;
  if (!fc) return "";
  let when = "";
  const d = b.dag ? new Date(`${b.dag}T12:00:00`) : null;
  if (d && Number.isFinite(d.getTime())) when = dayWord(now, d);
  if (b.periode) when = `${when} ${b.periode}`.trim();
  return `Forventet besparelse ${fc}${when ? ` (${when})` : ""}`;
}

const FN_SW = { lysprofiler: "switch.sparetilstand_lysprofiler", dagsrapport: "switch.sparetilstand_dagsrapport", tomt_hus_fuld: "switch.sparetilstand_tomt_hus_fuld", maskineforslag: "switch.sparetilstand_maskineforslag", forvarmning: "switch.sparetilstand_forvarmning", tjek: "switch.sparetilstand_tjek", slutrapport: "switch.sparetilstand_slutrapport", maanedsrapport: "switch.sparetilstand_maanedsrapport" };
const FN_NAMES = { lysprofiler: ["Lysprofiler", "Bestemmer hvilke lamper der tænder svagt"], dagsrapport: ["Dagsrapport", "En kort opsummering af dagens besparelse"], tomt_hus_fuld: ["Høj når alle er væk", "Højeste niveau, mens ingen er hjemme"], maskineforslag: ["Starttids-forslag til maskiner", "Foreslår billige tidspunkter"], forvarmning: ["Forvarm før dyre perioder", "Varmer lidt ekstra op, før det bliver dyrt"], tjek: ["Tjek efter hver handling", "Ser efter, at enheden faktisk slukkede eller tændte"], slutrapport: ["Besked hvis noget ikke kom tilbage", "Tjekker alt, når perioden slutter"], maanedsrapport: ["Månedsrapport", "En besked den 1. med sidste måneds besparelse"] };
/** b20: the longer plain-Danish explanation behind the (i) of a switch under "Ekstra". */
const FN_INFO = {
  maanedsrapport: "Den 1. i hver måned kommer en kort besked på telefonen om, hvad der blev sparet i måneden før, og hvad der sparede mest. Rapporten kan altid ses her i kortet under Månedsrapport, også når beskeden er slået fra.",
  tjek: "Når Sparetilstand slukker, tænder eller indstiller noget, ser den efter et par sekunder, om det skete. Er det ikke sket, prøver den igen op til tre gange, med længere pause hver gang. Virker det stadig ikke, får I én samlet besked. Ændrer en person selv enheden imens, prøver den ikke igen.",
  slutrapport: "Når perioden er slut, og alt er sat tilbage, tjekkes hver enhed. Er alt i orden, kommer der ingen besked – det står bare her i kortet. Er noget ikke kommet tilbage, kommer der en besked på telefonen med listen og en knap «Prøv igen».",
};
/** One line about a room's light profile ("3 lamper · 25 % · kun når mørkt"). */
export function profilResume(p) {
  if (!p || typeof p !== "object") return "Ingen profil – tænder normalt dæmpet";
  const n = Array.isArray(p.lys) ? p.lys.length : 0, pct = num(p.pct);
  if (p.altid && !n) return `Altid svagt${pct != null ? ` ${Math.round(pct)} %` : ""}`;
  const out = [];
  if (n) out.push(n === 1 ? "1 lampe" : `${n} lamper`);
  if (pct != null) out.push(`${Math.round(pct)} %`);
  if (p.altid) out.push("altid svagt");
  if (p.mork) out.push("kun når mørkt");
  return out.length ? out.join(" · ") : "Tom profil";
}
/** "i dag", "i morgen" or the weekday. */
export function dayWord(now, d) {
  if (sameDay(now, d)) return "i dag";
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return sameDay(t, d) ? "i morgen" : d.toLocaleDateString("da-DK", { weekday: "long" });
}
/** "kl. 07.15–21.15" or "hele dagen". */
export function span(a, b) {
  const s = clock(a), e = clock(b);
  return s === "00.00" && e === "00.00" ? "hele dagen" : `kl. ${s}–${e}`;
}

export const LEVELS = ["Let", "Mellem", "Fuld"];
// b23: log book and month report (Claude AI, 2026-12-03)
const LOG_INFO = "Her kan du se, hvad Sparetilstand har gjort de sidste 7 dage: hvad der blev slukket, tændt og sat tilbage, hvad den spurgte om, og hvad der blev svaret. Står der «Sparetilstand», skete det af sig selv. Står der et navn, var det en person. Vælg en enhed for kun at se den.";
const MONTH_INFO = "Det, der er sparet i måneden, lagt sammen dag for dag – på samme måde som «Sparet i dag». Kun enheder med en måler tælles med. Den 1. i måneden kommer en kort besked på telefonen (kan slås fra under Ekstra).";
const LOG_ICON = { slukket: "mdi:power-off", taendt: "mdi:power", skruet_ned: "mdi:arrow-down-circle-outline", aendret: "mdi:tune-variant", sat_tilbage: "mdi:restore", overstyret: "mdi:hand-back-right-outline", spurgt: "mdi:help-circle-outline", svaret: "mdi:message-reply-text-outline", til: "mdi:leaf", fra: "mdi:leaf-off", pause: "mdi:pause-circle-outline", fortsat: "mdi:play-circle-outline" };
const MONTHS = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
const LOG_STEP = 25;
/** "I dag", "I går" or "3. december" for an ISO date (yyyy-mm-dd), seen from `now`. */
export function logDay(iso, now) {
  const [y, m, d] = String(iso || "").split("-").map(Number); if (!y || !m || !d) return String(iso || "");
  const day = new Date(y, m - 1, d), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today - day) / 864e5);
  return diff === 0 ? "I dag" : diff === 1 ? "I går" : `${d}. ${MONTHS[m - 1]}${y !== now.getFullYear() ? ` ${y}` : ""}`;
}
/** The small line under a log entry: who, why and how many times ("Sparetilstand · Sparer på niveau Mellem · 3 gange, sidst 14.40"). */
export function logSub(e) {
  const out = [e?.hvem, e?.hvorfor].filter(Boolean).map(String);
  const n = Number(e?.n) || 1;
  if (n > 1) out.push(`${n} gange${e?.sidst_tid ? `, sidst ${e.sidst_tid}` : ""}`);
  return out.join(" · ");
}
const ALL_LEVELS = ["Let", "Mellem", "Fuld", "Niveau4", "Niveau5"]; // the integration's fixed level ids (b10)
// Matrix keys (see README): l light choice, p decorations, s screen, k standby plugs, u extractor fan, v heat pumps, e ventilation.
export const KEYS = ["l", "p", "s", "k", "u", "v", "e"];
const ADV_STATUS = { spurgt: "Spurgt på telefonen – venter til den er færdig", slukket: "Slukket af sparetilstanden", slukkes_nu: "Slukkes nu",
  koerer_i_dag: "Kører i dag (slukkes ikke)", taendt_i_haanden: "Tændt i hånden – slukkes ikke i hvile", udsat: "Spørger igen om lidt" };
/** The "Sluk med bekræft" status as text; b21 "udsat" says when it asks again. */
export function advStatus(A) {
  if (A?.status === "udsat") { const d = new Date(A.udsat_til); if (Number.isFinite(d.getTime())) return `Spørger igen kl. ${clock(d)}`; }
  return ADV_STATUS[A?.status];
}
const KEY_NAMES = { l: "Lys i rummene", p: "Julelys og pynt", s: "Skærm", k: "Standby-stik", u: "Udsugning", v: "Varmepumper", e: "Ventilation" };
const SHORT = { l: "lys", p: "pynt", s: "skærm", k: "stik", u: "udsugning", v: "varmepumper", e: "ventilation" };
const LIGHTS = ["Normalt", "Svagt", "Slukket"];
const WHEN_SHORT = { "Kun de dyreste timer": "Dyreste timer", "Over prisgrænsen": "Over grænsen", "Hele dagen": "Hele dagen" };
const WHEN_INFO = {
  "Kun de dyreste timer": "Kun når prisen er over \"kør altid ved\".",
  "Over prisgrænsen": "Når prisen er over grænsen og det varer længe nok – eller prisen et sted er over \"kør altid ved\".",
  "Hele dagen": "Hele døgnet på de dage, der er dyre.",
};
const LIGHT_INFO = {
  Normalt: "Lyset tænder og slukker, som det plejer.",
  Svagt: "Lyset tænder svagt af sig selv. Kontakter og appen virker som altid.",
  Slukket: "Lyset tænder ikke af sig selv. Kontakter og appen virker som altid.",
};

/** The level whose parts are shown: the chosen one, or – for an automatic choice – the level in use now. */
export function shownLevel(chosen, active) {
  return LEVELS.includes(chosen) ? chosen : LEVELS.includes(active) ? active : "Let";
}

/**
 * What one part does on a level. part: an item of the parts sensor's `dele`; matrix: `niveau_dele`;
 * light: the light choice to use for "l" (the live one on the level in use, else the level's own).
 * Returns { on, text, info }.
 */
export function partOnLevel(part, level, matrix, light) {
  const d = part.del;
  if (d === "l") {
    const lv = LIGHTS.includes(light) ? light : matrix?.[level]?.l || "Normalt";
    return { on: lv !== "Normalt", text: part.gor_lys?.[lv] || lv, info: part.info_lys?.[lv] || LIGHT_INFO[lv] || "" };
  }
  const on = part.med && typeof part.med === "object" ? !!part.med[level] : Number(matrix?.[level]?.[d]) === 1;
  return { on, text: on ? part.gor || "Slukkes" : "Slukkes ikke på dette niveau", info: part.info || "" };
}

/** A short line for a level from the matrix: what it adds compared with the level below. */
export function levelBlurb(matrix, level, order = LEVELS, name = LN) {
  const m = matrix?.[level]; if (!m) return "";
  const i = order.indexOf(level), prev = i > 0 ? matrix[order[i - 1]] : null;
  const has = (x, k) => (k === "l" ? x?.l && x.l !== "Normalt" : Number(x?.[k]) === 1);
  const light = (x) => (x?.l === "Svagt" ? "svagt lys" : x?.l === "Slukket" ? "lys slukket" : "");
  if (!prev) {
    const list = KEYS.filter((k) => k !== "l" && has(m, k)).map((k) => SHORT[k]);
    if (light(m)) list.push(light(m));
    return list.length ? list.join(", ").replace(/^./, (c) => c.toUpperCase()) : "Intet";
  }
  const add = KEYS.filter((k) => k !== "l" && has(m, k) && !has(prev, k)).map((k) => SHORT[k]);
  if (m.l !== prev.l && light(m)) add.push(light(m));
  return add.length ? `+ ${add.join(", ")}` : "Som " + name(order[i - 1]);
}

/** "Pynt, skærm og varmepumper" from niveau_enheder lines ("Pynt: slukkes", …): the text before ":", at most `max`
 *  names, then "og N mere". "" when there are none. */
export function unitList(lines, max = 6) {
  const out = [];
  for (const l of Array.isArray(lines) ? lines : []) {
    let t = String(l ?? "").split(":")[0].trim(); if (!t) continue;
    if (out.length && /^[A-ZÆØÅ][^A-ZÆØÅ]*$/.test(t)) t = t[0].toLowerCase() + t.slice(1); // "Skærm" → "skærm", "PlayStation" stays
    if (!out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  if (!out.length) return "";
  if (out.length > max) return `${out.slice(0, max).join(", ")} og ${out.length - max} mere`;
  return out.length === 1 ? out[0] : `${out.slice(0, -1).join(", ")} og ${out[out.length - 1]}`;
}

/** The plan periods still to come: [{ s, e, maks, runs, kor, niveauer, id, skip }]. blocks = periods that will run.
 *  b21: id (the period's start, for spring_periode) and skip (sprunget_over); both missing on older integrations. */
export function planPeriods(plan, now = new Date()) {
  const a = plan?.attributes || {};
  const runs = (a.blocks || []).map((b) => Date.parse(b.start));
  return (a.perioder || []).map((p) => ({ s: new Date(p.start), e: new Date(p.slut), maks: num(p.maks), kor: !!p.kor,
    runs: runs.includes(Date.parse(p.start)), id: typeof p.id === "string" && p.id ? p.id : null, skip: !!p.sprunget_over, niveauer: (p.niveauer || []).map((x) => ({ s: new Date(x.start), e: new Date(x.slut), niveau: x.niveau })) }))
    .filter((p) => Number.isFinite(p.s.getTime()) && p.e > now).sort((x, y) => x.s - y.s);
}

// --- automatic level by price (same rule as the integration's plan.py) ------------------------------------------
const tsOf = (v) => (typeof v === "number" ? (v < 1e11 ? v * 1000 : v) : typeof v === "string" ? Date.parse(v) : v instanceof Date ? v.getTime() : NaN);
const priceOf = (x) => { for (const k of ["price", "value", "total", "price_vat"]) { const n = typeof x[k] === "boolean" ? null : num(x[k]); if (n != null) return n; } return null; };
/** A price list (Strømligning `prices` start/end/price, Energi Data Service `raw_today` hour/price, Nord Pool start/end/value) → [{ s, e, p }] in ms. */
export function parsePrices(items) {
  if (!Array.isArray(items)) return [];
  const raw = items.filter((x) => x && typeof x === "object").map((x) => ({ s: tsOf(x.start ?? x.hour ?? x.time), e: tsOf(x.end), p: priceOf(x) }))
    .filter((x) => Number.isFinite(x.s) && x.p != null).sort((a, b) => a.s - b.s);
  const steps = raw.slice(1).map((x, i) => x.s - raw[i].s).filter((d) => d > 0), step = steps.length ? Math.min(...steps) : 36e5;
  return raw.map((x, i) => {
    if (Number.isFinite(x.e) && x.e > x.s) return x;
    const nx = raw[i + 1]?.s;
    return { ...x, e: nx != null && nx - x.s <= step ? nx : x.s + step };
  });
}
/** Joins lists; the first slot for a start time wins (today before tomorrow). */
export function mergeSlots(...lists) {
  const seen = new Set(), out = [];
  for (const l of lists) for (const x of l) if (!seen.has(x.s)) { seen.add(x.s); out.push(x); }
  return out.sort((a, b) => a.s - b.s);
}
/** Quarter prices averaged per clock hour. */
export function toHours(slots) {
  const by = new Map();
  for (const x of slots) { const k = x.s - (x.s % 36e5), v = by.get(k) || [0, 0]; v[0] += x.p; v[1]++; by.set(k, v); }
  return [...by].sort((a, b) => a[0] - b[0]).map(([k, [t, n]]) => ({ s: k, e: k + 36e5, p: t / n }));
}
/** The highest level whose limit the price has reached (ids in order; lims = the limits of level 2..N; equal: the higher wins). */
export function levelForPriceN(p, ids, lims) {
  for (let i = Math.min(lims.length, ids.length - 1) - 1; i >= 0; i--) if (lims[i] != null && p >= lims[i]) return ids[i + 1];
  return ids[0];
}
export function levelForPrice(p, mellem, fuld) { return levelForPriceN(p, LEVELS, [mellem, fuld]); }
/**
 * The level through one period (ms) by the price, the same rule as the integration: a level is held at least holdMs before it
 * steps down; a step up comes at once (b10: any step up, upAny; b9: only the top level). → [{ s, e, niveau }]
 */
export function levelTimesN(s0, e0, slots, ids, lims, holdMs, upAny = false) {
  const out = [], top = ids[ids.length - 1]; let cur = null, since = s0;
  for (const x of slots) {
    if (!(x.e > s0 && x.s < e0)) continue;
    const t = levelForPriceN(x.p, ids, lims), xs = Math.max(x.s, s0);
    if (cur === null) { cur = t; since = s0; }
    else if (t !== cur) {
      const up = upAny ? ids.indexOf(t) > ids.indexOf(cur) : t === top;
      const at = up || xs - since >= holdMs ? xs : since + holdMs;
      if (at < Math.min(x.e, e0)) { out.push({ s: since, e: at, niveau: cur }); cur = t; since = at; }
    }
  }
  out.push({ s: since, e: e0, niveau: cur || ids[0] });
  return out;
}
export function levelTimes(s0, e0, slots, mellem, fuld, holdMs) { return levelTimesN(s0, e0, slots, LEVELS, [mellem, fuld], holdMs, false); }
/** May limit i move one step? The limits may not fall from one level to the next (equal is allowed, like the integration). */
export function stepAllowed(i, dir, vals, step) {
  const v = vals[i]; if (v == null) return false;
  const nv = v + dir * step;
  return dir < 0 ? i === 0 || vals[i - 1] == null || nv >= vals[i - 1] - 1e-9 : i === vals.length - 1 || vals[i + 1] == null || nv <= vals[i + 1] + 1e-9;
}
/**
 * The status line of the automatic level: "Nu: Mellem (7,82 kr) · Næste: Fuld kl. 17.00–19.30".
 * bands: [{ s, e, niveau }] (ms) of the periods that run; nowLevel: the level in use now or null (off); price: now.
 */
export function autoStatus(bands, now, nowLevel, price, names = {}) {
  const t = now.getTime(), cur = bands.find((b) => b.s <= t && t < b.e), nm = names.now || ((x) => x), nn = names.next || ((x) => x);
  const p = price != null ? ` (${kr(price)} kr)` : "";
  const head = nowLevel ? `Nu: ${nm(nowLevel)}${p}` : `Nu: ingen sparetilstand${p}`;
  const ref = nowLevel || (cur ? cur.niveau : null);
  const nx = bands.find((b) => b.s > t && (!cur || b.s >= cur.e) && b.niveau !== ref);
  const when = (b) => { const s = new Date(b.s), e = new Date(b.e); return `${sameDay(now, s) ? "" : dayWord(now, s) + " "}kl. ${clock(s)}–${clock(e)}`; };
  const runEnd = cur ? bands.filter((b) => b.s >= cur.s).reduce((a, b) => (b.s === a.e ? b : a), cur).e : null; // end of this period
  if (nx && cur && nx.s < runEnd) return `${head} · Næste: ${nn(nx.niveau)} ${when(nx)}`;
  if (cur && nowLevel) return `${head} · Slutter kl. ${clock(new Date(runEnd))}`;
  return nx ? `${head} · Næste: ${nn(nx.niveau)} ${when(nx)}` : `${head} · Ingen dyre perioder planlagt`;
}

class HAPowerSaveCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._cellPend = new Map(); this._sig = new Map(); this._pend = new Map(); this._num = new Map(); this._ed = null; this._lpPend = new Map(); this._saved = null;
    this.shadowRoot.addEventListener("input", (e) => this._input(e));
    this.shadowRoot.addEventListener("click", (e) => this._click(e));
    this.shadowRoot.addEventListener("change", (e) => {
      const el = e.target;
      if (Drift.change(this, el)) return; // b26 (drift.js)
      if (el?.id === "lbDev") { this._lbDev = el.value || ""; this._lbN = LOG_STEP; this._lbRows = null; this._lbKey = null; this._logbook(); return; }
      if (el?.dataset?.dmk) { this._kCall("set_kategori", { del: el.dataset.dmk, kategori: el.value || null }); return; }
      if (el?.dataset?.dmv) { this._cellPend.set(`${el.dataset.dmv}|${VAEK}`, { v: el.value, t: Date.now() }); this._call("sparetilstand", "set_vaek", { del: el.dataset.dmv, handling: el.value }); this._remx(); return; }
      if (el?.dataset?.vkd != null) { this._call("sparetilstand", "vaek_forsinkelse", { minutter: Number(el.value) }); return; }
      if (!el?.dataset?.dm) return;
      const r = el.dataset.dm, lv = el.dataset.lv, v = el.value;
      this._cellPend.set(`${r}|${lv}`, { v, t: Date.now() });
      this._call("sparetilstand", "set_del_niveau", { del: r, niveau: lv, handling: v });
      this._remx();
    });
    this.shadowRoot.addEventListener("keydown", (e) => {
      const kid = e.target?.id;
      if ((kid === "kNew" || kid === "kRen") && e.key === "Enter") { e.preventDefault(); this.shadowRoot.querySelector(kid === "kNew" ? '[data-act="dm-knew-save"]' : '[data-act="dm-kren-save"]')?.click(); return; }
      if ((kid === "kNew" || kid === "kRen") && e.key === "Escape") { this._kEdit = null; this._remx(); return; }
      if (e.target?.id !== "renIn") return;
      if (e.key === "Enter") { e.preventDefault(); this._renSave(); } else if (e.key === "Escape") { this._ren = null; this._autoCache = null; this._update(); }
    });
    // Hold time −/+ (1 min): a long press repeats (Claude AI, 2026-12-03). The buttons are redrawn while it runs, so the repeat
    // keeps the entity and direction, not the element, and stops on any release.
    this.shadowRoot.addEventListener("pointerdown", (e) => {
      const el = e.target.closest?.('[data-act="hstep"]'); if (!el || el.disabled) return;
      const id = el.dataset.entity, dir = Number(el.dataset.dir); this._rpStop();
      const rp = { n: 0 }; this._rp = rp;
      rp.t = setTimeout(() => { rp.i = setInterval(() => { if (++rp.n > 200 || this._rp !== rp) { clearInterval(rp.i); return; } this._step(id, dir, 1); }, 110); }, 450);
    });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) this.shadowRoot.addEventListener(ev, () => this._rpStop(true), true);
  }
  _rpStop(keep) { if (!this._rp) return; clearTimeout(this._rp.t); clearInterval(this._rp.i); if (!keep || !this._rp.n) this._rp = null; else this._rp.done = Date.now(); }
  static getStubConfig() { return { entity: "input_boolean.power_save", level: "input_select.power_save_level", parts: "sensor.power_save_parts", plan: "sensor.power_save_plan" }; }
  setConfig(c) {
    if (!c?.entity) throw new Error("ha-power-save-card: entity (hovedkontakten) mangler");
    this._cfg = { title: "Sparetilstand", label_name: "Sparetilstand sluk", settings: [], ...c };
    this._built = false; this._priceCard = null;
    if (this.isConnected) this._mount();
  }
  set hass(h) {
    this._hass = h;
    if (!this._built) this._mount();
    if (this._priceCard) this._priceCard.hass = h;
    this._update();
  }
  get hass() { return this._hass; }
  connectedCallback() {
    if (!this._built) this._mount();
    this._tick = this._tick || setInterval(() => this._update(), 60e3);
  }
  disconnectedCallback() { this._rpStop(); clearInterval(this._tick); this._tick = null; clearTimeout(this._numTimer); clearTimeout(this._savedT); clearTimeout(this._busyT); }
  getCardSize() { return 14; }
  getGridOptions() { return { columns: "full" }; }

  // --- state helpers -------------------------------------------------------------------------------------------
  _s(id) { return id ? this._hass?.states?.[id] : undefined; }
  /** Level names in order (the integration's `niveauer`, 1–5 of them) and their colours. */
  _names() {
    const c = this._cfg, pc = this._pend.get("count");
    if (pc && (Date.now() - pc.t > 8000 || num(this._pa().niveau_antal) === pc.v)) this._pend.delete("count");
    if (this._pend.has("count")) return ALL_LEVELS.slice(0, this._pend.get("count").v);
    return levelNames(this._pa().niveauer, this._s(c.plan)?.attributes?.niveauer);
  }
  _pa() { return this._s(this._cfg.parts)?.attributes || {}; }
  /** b10: the integration has 1–5 levels with their own names, colours and limits (niveau_liste) and set_niveauer. */
  _b10() { return Array.isArray(this._pa().niveau_liste) && !!this._hass?.services?.sparetilstand?.set_niveauer; }
  _col(n) { return this._pa().niveau_farver?.[n] || (this._pa().niveau_liste || []).find((x) => x?.id === n)?.farve || levelColors(this._names())[n] || null; }
  /** A level's name as shown: the integration's own name (b10), else Let / Mellem / Høj. */
  _nm(n) { const a = this._pa(); return a.niveau_navne?.[n] || (a.niveau_liste || []).find((x) => x?.id === n)?.navn || LN(n); }
  _nmLow(n) { return String(this._nm(n) || "").toLowerCase(); }
  /** State with a pending tap shown at once (until HA confirms it, at most 8 s). */
  _v(id) {
    const st = this._s(id)?.state, p = this._pend.get(id);
    if (p && (st === p.v || Date.now() - p.t > 8000)) this._pend.delete(id);
    return this._pend.has(id) ? this._pend.get(id).v : st;
  }
  _matrix() {
    const a = this._s(this._cfg.parts)?.attributes?.niveau_dele;
    const p = this._pend.get("matrix");
    if (p && (Date.now() - p.t > 8000 || JSON.stringify(a) === JSON.stringify(p.v))) this._pend.delete("matrix");
    return this._pend.has("matrix") ? this._pend.get("matrix").v : a && typeof a === "object" ? a : null;
  }
  _call(domain, service, data) { return this._hass?.callService(domain, service, data); }
  _set(id, v) {
    if (!id) return;
    this._pend.set(id, { v, t: Date.now() });
    const d = id.split(".")[0];
    if (d === "input_boolean" || d === "switch") this._call(d, v === "on" ? "turn_on" : "turn_off", { entity_id: id });
    else if (d === "input_select" || d === "select") this._call(d, "select_option", { entity_id: id, option: v });
    this._update();
  }

  // --- layout --------------------------------------------------------------------------------------------------
  _mount() {
    if (!this._cfg || !this.shadowRoot) return;
    const c = this._cfg;
    this.shadowRoot.innerHTML = `<style>${CSS}${OV_CSS}${DRIFT_CSS}</style><ha-card lang="da">
      <div id="hero"></div><div id="qs" hidden></div><div id="errs"></div>
      <div class="cols">
        <div class="col">
          <section class="panel" id="ovP" hidden><div id="ov"></div></section>
          <section class="panel"><h3>Valg</h3><div id="choose"></div></section>
          <section class="panel ap" id="autoP" hidden><div id="auto"></div></section>
          <section class="panel" id="ideasP" hidden><div id="ideas"></div></section>
          <section class="panel"><div id="partsHead"></div><div id="parts"></div></section>
        </div>
        <div class="col">
          <section class="panel"><h3>Plan</h3>${c.price_card ? `<div id="price" class="price"></div>` : ""}<div id="plan"></div></section>
          <details class="panel" id="mx" ${c.parts_setup ? "" : "hidden"}><summary><h3>Tilpas niveauer</h3><span>Hvad hvert niveau slukker</span><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div id="matrix"></div></details>
          ${(c.settings || []).length ? `<details class="panel" id="st"><summary><h3>Indstillinger</h3><span>Grænser og tider</span><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div id="settings"></div></details>` : ""}
          <details class="panel" id="sg" hidden><summary><h3>Forslag</h3><span id="sgSub">Flere enheder og bedre grænser</span><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div id="sgb"></div></details>
          <details class="panel" id="hc" hidden><summary><h3>Sundhedstjek</h3><span id="hcSub">Virker alt?</span><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div id="hcb"></div></details>
          <details class="panel" id="tr" hidden><summary><h3>Prøv i morgen</h3><span>Se hvad der sker – uden at røre noget</span><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div id="trb"></div></details>
          <details class="panel" id="cp" hidden><summary><h3>Kopiér opsætning</h3><span>Gem som fil eller indlæs</span><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div id="cpb"></div></details>
          <details class="panel" id="lp" hidden><summary><h3>Lysprofiler</h3><span id="lpSub">Hvilke lamper tænder svagt</span><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div id="lpb"></div></details>
          <section class="panel" id="hsP" hidden><div id="hs"></div></section>
          <section class="panel" id="moP" hidden><div id="month"></div></section>
          <details class="panel" id="lbP" hidden><summary><h3>Logbog</h3><span id="lbSub">Hvad der er sket de sidste 7 dage</span><ha-icon icon="mdi:chevron-down"></ha-icon></summary><div id="lb"></div></details>
          <section class="panel" id="exP" hidden><div id="extra"></div></section>
          <section class="panel"><div id="about"></div></section>
        </div>
      </div></ha-card>`;
    this._sig.clear(); this._built = true;
    if (c.price_card) this._mountPrice();
  }
  async _mountPrice() {
    const host = this.shadowRoot.getElementById("price");
    try {
      const helpers = await window.loadCardHelpers();
      if (!host?.isConnected) return;
      const card = await helpers.createCardElement(this._cfg.price_card);
      if (this._hass) card.hass = this._hass;
      host.replaceChildren(card); this._priceCard = card;
    } catch (e) { host.textContent = "Prisgrafen kunne ikke vises"; console.warn("ha-power-save-card", e); }
  }
  _patch(id, html, sigOnly = false) {
    const el = this.shadowRoot.getElementById(id);
    if (!el || this._sig.get(id) === html) return;
    this._sig.set(id, html);
    if (sigOnly) return; // the DOM already shows it (a slider being dragged)
    keepScroll(this, () => { el.innerHTML = html; });
  }
  _update() {
    if (!this._built || !this._hass) return;
    const now = new Date(), ch = this._v(this._cfg.level);
    if (this._names().includes(ch) && ch !== this._lastManual) { this._lastManual = ch; try { localStorage.setItem("shc-power-save-last-level", ch); } catch (e) { /* private mode */ } }
    this._patch("hero", this._hero(now));
    const qs = this._questions(now), qEl = this.shadowRoot.getElementById("qs"); if (qEl && qEl.hidden !== !qs) qEl.hidden = !qs; this._patch("qs", qs);
    this._patch("errs", this._errors());
    const ideas = this._ideas(); this.shadowRoot.getElementById("ideasP").hidden = !ideas; this._patch("ideas", ideas);
    this._patch("choose", this._choose());
    const auto = this._autoOpt() ? this._autoHtml(now) : ""; this.shadowRoot.getElementById("autoP").hidden = !auto; if (auto && !(this._ren && this._sig.has("auto"))) this._patch("auto", auto); // not while a name is typed
    const [head, rows] = this._parts();
    this._patch("partsHead", head); this._patch("parts", rows);
    this._patch("plan", this._plan(now));
    const mxOn = !!(this._cfg.parts_setup || this._b10()), mxEl = this.shadowRoot.getElementById("mx"); if (mxEl.hidden === mxOn) mxEl.hidden = !mxOn;
    if (mxOn && !((this._add || this._adv || this._kEdit || this._help) && this._sig.has("matrix"))) this._patch("matrix", this._matrixHtml()); // held still while a device is being added or "Sluk med bekræft" is open
    if ((this._cfg.settings || []).length) this._patch("settings", this._settings());
    const sg = this._sugHtml(), sgEl = this.shadowRoot.getElementById("sg"); if (sgEl && sgEl.hidden !== !sg) sgEl.hidden = !sg; if (sg) { this._patch("sgb", sg); this._patch("sgSub", this._sugSub()); }
    Drift.render(this, this._s(this._cfg.parts)); // b26: Sundhedstjek, Prøv i morgen, Kopiér opsætning (drift.js)
    this._lightProfiles(); this._month(); this._logbook(); this._extras(); this._overview(now);
    this._patch("about", this._about());
  }

  // --- sections ------------------------------------------------------------------------------------------------
  _levels() {
    const c = this._cfg, chosen = this._v(c.level), active = this._v(c.active_level) || this._s(c.parts)?.attributes?.aktivt_niveau;
    const names = this._names(), shown = names.includes(chosen) ? chosen : names.includes(active) ? active : names[0];
    return { chosen, active, shown, auto: !!chosen && !names.includes(chosen) };
  }
  /** Optional top-level attribute (besparelse, forslag, fejl) of the parts sensor, else of the plan sensor. */
  _extra(key) { const c = this._cfg; return this._s(c.parts)?.attributes?.[key] ?? this._s(c.plan)?.attributes?.[key]; }
  /** b20: what did not follow after Sparetilstand's read-back, and the end report with errors – with «Prøv igen». */
  _checks() {
    const t = this._extra("tjek"); if (!t || typeof t !== "object") return "";
    const now = (Array.isArray(t.fejl) ? t.fejl : []).filter((x) => x && x.navn);
    const slut = t.slut && t.slut.status === "fejl" ? (Array.isArray(t.slut.fejl) ? t.slut.fejl : []).filter((x) => x && x.navn) : [];
    const seen = new Set(), list = [...now, ...slut].filter((x) => { const k = `${x.navn}|${x.tekst}`; if (seen.has(k)) return false; seen.add(k); return true; });
    if (!list.length) return "";
    const head = slut.length && !now.length ? `Perioden er slut, men ikke alt kom tilbage${t.slut.tid ? ` (${esc(t.slut.tid)})` : ""}:` : "Sparetilstand prøvede tre gange, men disse fulgte ikke med:";
    return `<div class="warn" role="alert"><ha-icon icon="mdi:alert-circle-outline"></ha-icon><div><p><b>${head}</b></p><ul class="wlist">${list.map((x) => `<li>${esc(x.navn)} ${esc(x.tekst || "")}</li>`).join("")}</ul><div class="le-b"><button class="btn" data-act="chk-retry"><ha-icon icon="mdi:refresh"></ha-icon>Prøv igen</button></div>${this._chkMsg ? `<p>${esc(this._chkMsg)}</p>` : ""}</div></div>`;
  }
  /** b20: one quiet line under "Ekstra" about the last end report (all OK = no message on the phone). */
  _checkInfo() {
    const s = this._extra("tjek")?.slut; if (!s || typeof s !== "object") return "";
    if (s.status === "venter") return `<p class="lead">Perioden er slut – tjekker, at alt er sat tilbage …</p>`;
    if (s.status !== "ok") return "";
    const wait = (Array.isArray(s.venter) ? s.venter : []).filter((x) => x && x.navn).map((x) => `${x.navn} ${x.tekst || ""}`).join("; ");
    return `<p class="lead"><ha-icon class="okc" icon="mdi:check-circle-outline"></ha-icon> Seneste tjek${s.tid ? ` ${esc(s.tid)}` : ""}: alt kom tilbage${s.ok ? ` (${esc(s.ok)} ${s.ok === 1 ? "enhed" : "enheder"})` : ""}.${wait ? ` ${esc(wait)}.` : ""}</p>`;
  }
  async _checkRetry() {
    this._chkMsg = "Prøver igen …"; this._update();
    try { await this._call("sparetilstand", "proev_igen", {}); this._chkMsg = "Sendt igen – tjekker om lidt."; }
    catch (err) { this._chkMsg = `Det lykkedes ikke: ${err?.message || err}`; }
    this._update();
  }
  _errors() {
    const f = this._extra("fejl"), nm = noMeterParts(this._s(this._cfg.parts)?.attributes?.dele);
    const l = (Array.isArray(f) ? f : []).map((x) => String(x ?? "").trim()).filter(Boolean);
    const items = l.map((x) => {
      if (!/uden måler/.test(x) || !nm) return `<p>${esc(x)}</p>`;
      if (!nm.length) return ""; // only parts that use no power themselves (e.g. Adaptive Lighting switches)
      const open = !!this._nmOpen, txt = nm.length === 1 ? "1 del uden måler – ingen besparelse vises for den" : `${nm.length} dele uden måler – ingen besparelse vises for dem`;
      return `<p><button class="wl" data-act="nm-open" aria-expanded="${open}">${esc(txt)}<ha-icon icon="mdi:chevron-${open ? "up" : "down"}"></ha-icon></button></p>${open ? `<ul class="wlist">${nm.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}`;
    }).filter(Boolean);
    return healthWarn(this._extra("sundhed")) + this._checks() + (items.length ? `<div class="warn" role="alert"><ha-icon icon="mdi:alert-outline"></ha-icon><div>${items.join("")}</div></div>` : "");
  }
  _ideas() {
    const f = this._extra("forslag");
    const l = (Array.isArray(f) ? f : []).filter((x) => x && x.tekst);
    if (!l.length) return "";
    return `<h3>Gode tidspunkter</h3><div class="ids">${l.map((x) => `<div class="id"><span class="pi"><ha-icon icon="${esc(x.ikon || "mdi:clock-outline")}"></ha-icon></span><div class="pm"><b>${esc(x.navn || "")}</b><small>${esc(x.tekst)}</small></div></div>`).join("")}</div>`;
  }
  _fnOn(key) {
    const id = FN_SW[key], st = this._s(id) ? this._v(id) : this._pend.get(id)?.v;
    if (st === "on" || st === "off") return st === "on";
    const a = this._s(this._cfg.parts)?.attributes;
    return key === "lysprofiler" && a?.lysprofiler_til != null ? !!a.lysprofiler_til : !!a?.funktioner?.[key];
  }
  _extras() {
    const f = this._extra("funktioner"), host = this.shadowRoot.getElementById("exP");
    const ok = f && typeof f === "object" && !Array.isArray(f);
    host.hidden = !ok; if (!ok) return;
    const keys = Object.keys(FN_NAMES).filter((k) => k in f);
    this._patch("extra", `<h3>Ekstra</h3><div class="sws tight">${keys.map((k) => { const on = this._fnOn(k), info = FN_INFO[k], open = this._fnInfo === k; return `<div class="fnr"><button class="sw ${on ? "on" : ""}" data-act="fn" data-key="${k}" role="switch" aria-checked="${on}"><span><b>${esc(FN_NAMES[k][0])}</b><small>${esc(FN_NAMES[k][1])}</small></span><i></i></button>${info ? `<button class="dmx fni ${open ? "open" : ""}" data-act="fn-info" data-key="${k}" aria-expanded="${open}" aria-label="${esc(`Hvad ${FN_NAMES[k][0]} gør`)}"><ha-icon icon="mdi:information-outline"></ha-icon></button>` : ""}</div>${info && open ? `<p class="lead fnt">${esc(info)}</p>` : ""}`; }).join("")}</div>${this._checkInfo()}`);
  }
  // --- b23: month report and log book --------------------------------------------------------------------------
  /** b25: "Det er slukket lige nu" (with "Tænd igen") and "Besparelse over tid" – see overview.js. */
  _overview(now) {
    const ids = ovIds(this._cfg), rows = offRows(this._hass, ids.off), on = !!this._s(ids.off)?.attributes?.aktiv;
    const ovEl = this.shadowRoot.getElementById("ovP"), showOv = !!rows && (on || rows.length > 0);
    if (ovEl && ovEl.hidden === showOv) ovEl.hidden = !showOv;
    if (showOv) {
      for (const [id, t] of this._ovPend || []) if (Date.now() - t > 20000 || !rows.some((r) => r.id === id && r.kan_taendes)) this._ovPend.delete(id);
      const cnt = offCount(rows);
      this._patch("ov", `<div class="hrow"><h3>Slukket lige nu</h3>${this._infoBtn("ov", "Hvad betyder listen?")}</div>${this._infoText("ov", OFF_INFO)}${cnt ? `<p class="ov-sum">${esc(cnt)}</p>` : ""}${offListHtml(rows, { pend: new Set((this._ovPend || new Map()).keys()) })}`);
    }
    const ha = this._s(ids.hist)?.attributes, hsEl = this.shadowRoot.getElementById("hsP"), showHs = !!(ha && Array.isArray(ha.dage));
    if (hsEl && hsEl.hidden === showHs) hsEl.hidden = !showHs;
    if (showHs) this._patch("hs", `<div class="hrow"><h3>Besparelse over tid</h3>${this._infoBtn("hs", "Hvordan regnes det?")}</div>${this._infoText("hs", HIST_INFO)}${histHtml(ha, this._hs || {}, now)}`);
  }
  _moId() { return this._cfg.month || "sensor.sparetilstand_maanedsrapport"; }
  _lbId() { return this._cfg.logbook || "sensor.sparetilstand_logbog"; }
  /** "Sparet denne måned": the month so far (or a finished month picked in the chips), top devices, not counted. */
  _month() {
    const host = this.shadowRoot.getElementById("moP"), a = this._s(this._moId())?.attributes;
    const cur = a?.denne_maaned, ok = !!(cur && typeof cur === "object");
    if (host && host.hidden === ok) host.hidden = !ok; if (!ok) return;
    const past = (Array.isArray(a.tidligere) ? a.tidligere : []).filter((m) => m && m.maaned);
    const list = [cur, ...past.filter((m) => m.maaned !== cur.maaned)].slice(0, 13);
    const sel = list.find((m) => m.maaned === this._moPick) || cur;
    const chips = list.length > 1 ? `<div class="pc mo-c">${list.map((m, i) => `<button class="chip ${m === sel ? "ok" : ""}" data-act="mo-pick" data-m="${esc(m.maaned)}" aria-pressed="${m === sel}">${esc(i === 0 ? "Denne måned" : up(m.navn))}</button>`).join("")}</div>` : "";
    const top = (Array.isArray(sel.enheder) ? sel.enheder : []).filter((x) => x && Number(x.kr) > 0).slice(0, 5);
    const max = Math.max(...top.map((x) => Number(x.kr)), 0.01);
    const bars = top.length ? `<ul class="mo-t">${top.map((x) => `<li><span class="mo-n">${esc(x.navn)}${x.beregnet ? ` <small>(regnet ud)</small>` : ""}</span><span class="mo-b"><i style="width:${Math.max(4, Math.round((Number(x.kr) / max) * 100))}%"></i></span><b>${esc(fmtKr(x.kr))}</b></li>`).join("")}</ul>` : "";
    const lines = (Array.isArray(sel.linjer) ? sel.linjer : []).filter((l, i) => i !== 1 || !top.length); // the "Mest sparet" line is shown as bars
    const title = sel === cur ? "Sparet denne måned" : `Sparet i ${sel.navn}`;
    this._patch("month", `<div class="hrow"><h3>${esc(title)}</h3>${this._infoBtn("month", "Hvordan regnes månedsrapporten?")}</div>${this._infoText("month", MONTH_INFO)}
      <p class="mo-big"><b>${esc(fmtKr(sel.kr || 0))}</b><span>${esc(fmtKwh(sel.kwh || 0))}</span></p>${chips}${bars}
      ${lines.map((l) => `<p class="lead">${esc(l)}</p>`).join("")}`);
  }
  /** Every entry of one device for the filter: the service `logbog` (all 7 days), fetched again when the sensor changes. */
  async _lbFetch(dev) {
    const key = `${dev}|${this._s(this._lbId())?.last_updated || ""}`;
    if (this._lbKey === key || !this._hass?.callWS) return; this._lbKey = key;
    try {
      const r = await this._hass.callWS({ type: "call_service", domain: "sparetilstand", service: "logbog", service_data: { entity_id: dev }, return_response: true });
      if (this._lbDev !== dev) return;
      this._lbRows = Array.isArray(r?.response?.poster) ? r.response.poster : [];
    } catch (err) { console.warn("ha-power-save-card", err); this._lbRows = null; this._lbKey = null; }
    this._logbook();
  }
  /** b23 log book: what was switched off/on/put back/asked/answered, when, by whom and why – newest first, grouped per day. */
  _logbook() {
    const host = this.shadowRoot.getElementById("lbP"), st = this._s(this._lbId()), a = st?.attributes;
    const ok = !!(a && Array.isArray(a.poster));
    if (host && host.hidden === ok) host.hidden = !ok; if (!ok) return;
    const devs = (Array.isArray(a.enheder) ? a.enheder : []).filter((d) => d && d.id);
    const dev = devs.some((d) => d.id === this._lbDev) ? this._lbDev : "";
    let rows = a.poster;
    if (dev) {
      if (this._svc("logbog")) { this._lbFetch(dev); rows = this._lbRows || a.poster.filter((e) => (e.enheder || []).includes(dev)); }
      else rows = a.poster.filter((e) => (e.enheder || []).includes(dev));
    }
    const n = this._lbN || LOG_STEP, shown = rows.slice(0, n), now = new Date();
    const sub = this.shadowRoot.getElementById("lbSub"); if (sub) sub.textContent = st.state && st.state !== "0" ? `${st.state} ${st.state === "1" ? "hændelse" : "hændelser"} det seneste døgn` : "Hvad der er sket de sidste 7 dage";
    let day = "", body = "";
    for (const e of shown) {
      if (e.dato !== day) { if (day) body += "</ul>"; day = e.dato; body += `<p class="lb-d">${esc(logDay(day, now))}</p><ul class="lb">`; }
      body += `<li class="lb-${esc(e.af || "")}"><span class="lb-t">${esc(e.klokken || "")}</span><ha-icon icon="${esc(LOG_ICON[e.type] || "mdi:circle-small")}"></ha-icon><span class="lb-x"><b>${esc(e.tekst || e.slags || "")}</b><small>${esc(logSub(e))}</small></span></li>`;
    }
    if (day) body += "</ul>";
    const sel = devs.length ? `<label class="lb-f"><span>Enhed</span><select id="lbDev"><option value="">Alle enheder</option>${devs.map((d) => `<option value="${esc(d.id)}" ${d.id === dev ? "selected" : ""}>${esc(d.navn || d.id)}</option>`).join("")}</select></label>` : "";
    const empty = shown.length ? "" : `<p class="lead">${dev ? "Intet for denne enhed de sidste 7 dage." : "Der er ikke sket noget endnu."}</p>`;
    const more = rows.length > n ? `<button class="btn" data-act="lb-more">Vis flere (${rows.length - n} mere)</button>` : "";
    this._patch("lb", `<div class="hrow">${sel}${this._infoBtn("log", "Hvad viser logbogen?")}</div>${this._infoText("log", LOG_INFO)}${empty}${body}${more}`);
  }
  /** Rooms with the optimistic (just saved) profile applied until HA confirms it. */
  _rooms() {
    const l = this._extra("lysprofiler");
    if (!Array.isArray(l)) return null;
    return l.filter((r) => r && r.rum).map((r) => {
      const p = this._lpPend.get(r.rum);
      if (p && (Date.now() - p.t > 8000 || JSON.stringify(p.v) === JSON.stringify(r.profil ?? null))) this._lpPend.delete(r.rum);
      return this._lpPend.has(r.rum) ? { ...r, profil: this._lpPend.get(r.rum).v } : r;
    });
  }
  _lightProfiles(sigOnly = false) {
    const rooms = this._rooms(), host = this.shadowRoot.getElementById("lp");
    host.hidden = !rooms; if (!rooms) return;
    const sw = this._fnOn("lysprofiler");
    const rows = rooms.map((r) => {
      if (this._ed?.rum === r.rum) return this._editor(r);
      const active = r.aktiv ? `<em class="pill sm"><i></i>i brug nu</em>` : "";
      const saved = this._saved?.rum === r.rum && Date.now() - this._saved.t < 4000 ? `<em class="chip ok sv2">${esc(this._saved.msg || "Gemt")}</em>` : "";
      return `<div class="lw"><button class="lr ${r.profil ? "has" : ""}" data-act="lp-open" data-rum="${esc(r.rum)}" aria-label="${esc(`Redigér lysprofil for ${r.navn || r.rum}`)}"><span class="lri"><ha-icon icon="${r.profil ? "mdi:lightbulb-on-outline" : "mdi:lightbulb-outline"}"></ha-icon></span><span class="pm"><b>${esc(r.navn || r.rum)}</b><small>${esc(profilResume(r.profil))}</small></span>${saved}${active}<ha-icon icon="mdi:chevron-right"></ha-icon></button><button class="lsv" data-act="lp-now" data-rum="${esc(r.rum)}"><ha-icon icon="mdi:content-save-outline"></ha-icon>Gem det lys der er tændt nu</button></div>`;
    }).join("");
    const sub = this.shadowRoot.getElementById("lpSub"), subTxt = `${rooms.filter((r) => r.profil).length} af ${rooms.length} rum har en profil`;
    if (sub.textContent !== subTxt) sub.textContent = subTxt;
    this._patch("lpb", `<button class="sw ${sw ? "on" : ""}" data-act="fn" data-key="lysprofiler" role="switch" aria-checked="${sw}"><span><b>Brug lysprofiler</b><small>${sw ? "Rummene herunder tænder, som du har valgt" : "Slået fra – lyset dæmpes som normalt"}</small></span><i></i></button>
      <p class="lead">Mellem: kun de valgte lamper tænder, svagt. Høj: kun rum med "altid svagt". Let: som normalt.</p>
      ${rooms.length ? `<div class="lrs">${rows}</div>` : `<p class="lead">Ingen rum fundet.</p>`}`, sigOnly);
  }
  _edSummary() { const e = this._ed; return e ? profilResume({ lys: [...e.lys], pct: e.pct, mork: e.mork, altid: e.altid }) : ""; }
  _editor(r) {
    const e = this._ed, lamps = Array.isArray(r.lamper) ? r.lamper.filter((l) => l && l.id) : [], names = lampNames(lamps);
    const chips = lamps.map((l, i) => {
      const on = e.lys.has(l.id);
      return `<button class="lamp ${on ? "on" : ""}" data-act="lp-lamp" data-id="${esc(l.id)}" role="checkbox" aria-checked="${on}" title="${esc(l.id)}${l.gruppe ? " (gruppe)" : ""}"><ha-icon icon="${l.gruppe ? "mdi:lightbulb-group" + (on ? "" : "-outline") : on ? "mdi:lightbulb-on" : "mdi:lightbulb-outline"}"></ha-icon><span>${esc(names[i])}</span>${on ? `<ha-icon class="ck" icon="mdi:check"></ha-icon>` : ""}</button>`;
    }).join("");
    const preset = (v) => `<button class="pre ${e.pct === v ? "on" : ""}" data-act="lp-pct" data-v="${v}" aria-pressed="${e.pct === v}">${v} %</button>`;
    return `<div class="le" role="group" aria-label="${esc(`Lysprofil for ${r.navn || r.rum}`)}"><div class="le-h"><b>${esc(r.navn || r.rum)}</b><small id="lpSum">${esc(this._edSummary())}</small></div>
      <div class="lbl lbl2"><span>Lamper der tænder</span>${lamps.length > 2 ? `<span class="lnks"><button class="lnk" data-act="lp-all">Alle</button><button class="lnk" data-act="lp-none">Ingen</button></span>` : ""}</div>
      <div class="lamps">${lamps.length ? chips : `<p class="lead">Ingen lamper i rummet.</p>`}</div>
      <div class="lbl">Lysstyrke</div>
      <div class="rng"><input type="range" min="1" max="100" step="1" value="${e.pct}" data-lp="pct" style="--p:${e.pct}%" aria-label="Lysstyrke i procent"><output id="lpPct">${e.pct} %</output></div>
      <div class="pres">${[10, 25, 50, 75].map(preset).join("")}</div>
      <div class="le-sw"><button class="sw ${e.mork ? "on" : ""}" data-act="lp-flag" data-flag="mork" role="switch" aria-checked="${!!e.mork}"><span><b>Kun når mørkt</b><small>Ikke midt på dagen</small></span><i></i></button>
      <button class="sw ${e.altid ? "on" : ""}" data-act="lp-flag" data-flag="altid" role="switch" aria-checked="${!!e.altid}"><span><b>Altid svagt</b><small>Også på Høj</small></span><i></i></button></div>
      <div class="le-b"><button class="btn pri" data-act="lp-save"><ha-icon icon="mdi:check"></ha-icon>Gem</button><button class="btn" data-act="lp-cancel">Annullér</button>${r.profil ? `<button class="btn bad" data-act="lp-del"><ha-icon icon="mdi:trash-can-outline"></ha-icon>Slet</button>` : ""}</div></div>`;
  }
  _lpOpen(rum) {
    const r = (this._rooms() || []).find((x) => x.rum === rum); if (!r) return;
    const p = r.profil || {};
    this._ed = { rum, lys: new Set(Array.isArray(p.lys) ? p.lys : []), pct: Math.min(100, Math.max(1, Math.round(num(p.pct) ?? 25))), mork: p.mork ?? true, altid: !!p.altid };
    this._lightProfiles();
  }
  _lpSave() {
    const e = this._ed; if (!e) return;
    const data = { area_id: e.rum, lys: [...e.lys], pct: e.pct, mork: !!e.mork, altid: !!e.altid };
    this._call("sparetilstand", "set_lysprofil", data);
    const old = (this._rooms() || []).find((x) => x.rum === e.rum)?.profil || {};
    this._lpPend.set(e.rum, { v: { ...old, lys: data.lys, pct: data.pct, mork: data.mork, altid: data.altid }, t: Date.now() });
    this._saved = { rum: e.rum, t: Date.now() }; this._ed = null;
    this._lightProfiles();
    clearTimeout(this._savedT); this._savedT = setTimeout(() => this._update(), 4100);
  }
  /** Saves the lamps that are on right now as the room's profile (integration service, else the script). */
  async _lpNow(rum) {
    const h = this._hass, data = { area_id: rum }; if (!h) return;
    let msg = "Gemt";
    try {
      if (h.services?.sparetilstand?.gem_rum_preset) {
        let res = null;
        try { res = (await h.callWS({ type: "call_service", domain: "sparetilstand", service: "gem_rum_preset", service_data: data, return_response: true }))?.response; }
        catch (err) { await this._call("sparetilstand", "gem_rum_preset", data); }
        const n = Array.isArray(res?.lamper) ? res.lamper.length : Number(res?.lamper ?? res?.antal ?? res?.gemt);
        if (Number.isFinite(n)) msg = n === 0 ? "Ingen lamper tændt i rummet" : n === 1 ? "Gemt: 1 lampe" : `Gemt: ${n} lamper`;
      } else await this._call("script", "sparetilstand_gem_rum_preset", data);
    } catch (err) { msg = "Kunne ikke gemme"; }
    this._saved = { rum, t: Date.now(), msg };
    this._lightProfiles();
    clearTimeout(this._savedT); this._savedT = setTimeout(() => this._update(), 4100);
  }
  _lpDelete() {
    const e = this._ed; if (!e) return;
    this._call("sparetilstand", "slet_lysprofil", { area_id: e.rum });
    this._lpPend.set(e.rum, { v: null, t: Date.now() });
    this._ed = null; this._lightProfiles();
  }
  _input(e) {
    const el = e.target;
    if (Drift.input(this, el)) return; // b26 (drift.js)
    if ((el?.id === "kNew" || el?.id === "kRen") && this._kEdit) { this._kEdit.v = el.value; return; }
    if (el?.id === "dmQ" && this._add) { this._add.q = el.value; const box = this.shadowRoot.getElementById("dmRes"); if (box) box.innerHTML = this._addResults(this._pa().del_matrix, el.value); return; }
    if (el?.dataset?.lp === "pct" && this._ed) {
      this._ed.pct = Math.min(100, Math.max(1, Math.round(Number(el.value) || 1)));
      const o = this.shadowRoot.getElementById("lpPct"); if (o) o.textContent = `${this._ed.pct} %`;
      el.style.setProperty("--p", `${this._ed.pct}%`);
      const sm = this.shadowRoot.getElementById("lpSum"); if (sm) sm.textContent = this._edSummary();
      this.shadowRoot.querySelectorAll(".pre").forEach((b) => { const on = Number(b.dataset.v) === this._ed.pct; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
      this._lightProfiles(true);
    }
  }
  _icon() {
    const c = this._cfg; // icon_url (an image, e.g. the integration's logo) or icon (mdi) replace the leaf
    return c.icon_url ? `<img src="${esc(c.icon_url)}" alt="" draggable="false">` : `<ha-icon icon="${esc(c.icon || "mdi:leaf")}"></ha-icon>`;
  }
  /** psNow with the optimistic on/off of the main switch (a tap shows at once). */
  _ps(now) {
    const c = this._cfg, main = this._s(c.entity), states = Object.create(this._hass.states || {});
    if (main) states[c.entity] = { ...main, state: this._v(c.entity) };
    return psNow({ states }, { entity: c.entity, level: c.active_level, plan: c.plan, plan_active: c.plan_active, saved_today: c.saved_today, parts: c.parts }, now);
  }
  _stat(label, value, sub = "", extra = "") {
    return `<div class="h-stat"><small>${esc(label)}</small><b ${extra}>${esc(value)}</b>${sub}</div>`;
  }
  /** Recorder statistics of saved_total: kr per day for the last 7 days, cached for 15 minutes across cards. */
  _loadHistory() {
    const id = this._cfg.saved_total, h = this._hass;
    if (!id || this._cfg.history === false || !h?.callWS || !this._s(id)) return null;
    const hit = HIST.get(id);
    if (hit && (hit.p || Date.now() - hit.t < 15 * 60e3)) return hit.bars;
    const now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    const entry = { t: Date.now(), bars: hit?.bars || null, p: null };
    entry.p = h.callWS({ type: "recorder/statistics_during_period", start_time: start.toISOString(), end_time: now.toISOString(), statistic_ids: [id], period: "day", types: ["change"] })
      .then((r) => { entry.bars = weekBars(r?.[id], new Date()); })
      .catch(() => { entry.bars = entry.bars || null; })
      .finally(() => { entry.p = null; entry.t = Date.now(); if (this.isConnected) this._update(); });
    HIST.set(id, entry);
    return entry.bars;
  }
  _spark(bars) {
    if (!bars?.length) return "";
    const sum = bars.reduce((a, x) => a + x.kr, 0);
    if (sum < 0.01) return "";
    const max = Math.max(...bars.map((x) => x.kr)), W = 7 * 12 - 3, H = 26;
    const rects = bars.map((x, i) => {
      const hgt = x.kr > 0 ? Math.max(3, (x.kr / max) * H) : 1.5;
      const day = x.d.toLocaleDateString("da-DK", { weekday: "short", day: "numeric", month: "short" });
      return `<rect x="${i * 12}" y="${(H - hgt).toFixed(1)}" width="9" height="${hgt.toFixed(1)}" rx="${x.kr > 0 ? 2.5 : 0.75}" class="${x.kr > 0 ? "" : "z"}${i === 6 ? " td" : ""}"><title>${esc(day)}: ${esc(money(x.kr))}</title></rect>`;
    }).join("");
    return `<div class="h-stat spark"><small>Sidste 7 dage</small><b>ca. ${esc(moneyRound(sum))}</b><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(`Sparet de sidste 7 dage: ${bars.map((x) => money(x.kr)).join(", ")}`)}">${rects}</svg></div>`;
  }
  _progress(period, now, level) {
    const x = Math.round(Math.min(1, Math.max(0, (now - period.s) / (period.e - period.s))) * 1000) / 10;
    const tot = period.e - period.s;
    const segs = period.niveauer?.length ? period.niveauer.filter((n) => n.e > n.s).map((n) => `<i style="flex:${((Math.min(n.e, period.e) - Math.max(n.s, period.s)) / tot).toFixed(4)};background:${this._col(n.niveau) || "var(--rok)"}"></i>`).join("")
      : `<i style="flex:1;background:${this._col(level) || "var(--rok)"}"></i>`;
    return `<div class="pg"><div class="pg-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(x)}" aria-label="${esc(`Perioden er ${Math.round(x)} procent igennem`)}"><div class="pg-tr">${segs}</div><div class="pg-done" style="clip-path:inset(0 ${(100 - x).toFixed(1)}% 0 0)">${segs}</div><i class="pg-now" style="left:${x}%"></i></div>
      <div class="pg-l"><span>${clock(period.s)}</span><span>${esc(left(period.e - now))} tilbage</span><span>${clock(period.e)}</span></div></div>`;
  }
  _hero(now) {
    const c = this._cfg, L = this._levels(), main = this._s(c.entity);
    if (!main || ["unavailable", "unknown"].includes(main.state)) {
      return `<div class="hero err"><div class="h-top"><div class="h-txt"><div class="h-eye"><span class="leaf">${this._icon()}</span><span>${esc(c.title)}</span></div>
        <div class="h-big">Svarer ikke</div><div class="h-sub">Sparetilstand kan ikke nås lige nu. Den prøver igen af sig selv. Sker det tit, så genstart Home Assistant.</div></div>
        <button class="pw" disabled aria-label="Sparetilstand svarer ikke"><ha-icon icon="mdi:power"></ha-icon><b>Venter</b></button></div></div>`;
    }
    const on = this._v(c.entity) === "on", P = this._ps(now);
    const periods = planPeriods(this._s(c.plan), now);
    const cur = on ? periods.find((p) => p.runs && p.s <= now && now < p.e) : null;
    const period = cur ? { s: cur.s, e: P.end && Math.abs(P.end - cur.e) > 6e4 ? P.end : cur.e, niveauer: cur.niveauer } : null;
    const next = periods.find((p) => p.runs && p.s > now);
    const level = L.active || L.shown, lvc = this._col(level) || "var(--rok)";
    const dry = P.dry ? `<em class="pill dry"><i></i>Prøvekørsel – intet slukkes rigtigt</em>` : "";
    const pz = on ? null : this._pause(now), resume = pz && this._svc("genoptag");
    const pw = resume ? `<button class="pw" data-act="ps-resume" aria-label="Stop pausen og fortsæt sparetilstanden nu"${this._held("pause", this._pauseSig()) ? " disabled" : ""}><ha-icon icon="mdi:play"></ha-icon><b>Fortsæt nu</b></button>`
      : `<button class="pw ${on ? "on" : ""}" data-act="power" aria-pressed="${on}" aria-label="${on ? "Slå sparetilstand fra" : "Slå sparetilstand til"}"><ha-icon icon="mdi:power"></ha-icon><b>${on ? "Slå fra" : "Slå til"}</b></button>`;
    const eye = (chip) => `<div class="h-eye"><span class="leaf">${this._icon()}</span><span>${esc(c.title)}</span>${chip}${dry}</div>`;
    const pa = this._s(c.parts)?.attributes || {};
    const powerSt = this._s(c.saved_power);
    if (on) {
      const end = period?.e || P.end;
      const cheapOn = !!(main?.attributes?.til_billig || pa.til_billig);
      const sub = end ? `Til ${sameDay(now, end) ? "" : dayWord(now, end) + " "}kl. ${clock(end)}` : cheapOn ? "Kører til strømmen er billig – slår selv fra, når prisen er under grænsen" : "Slået til i hånden – kører, til du slår den fra";
      const chip = `<em class="lvchip"><i></i>${esc(L.auto ? `Automatisk ${this._nmLow(level)}` : this._nm(level))}</em>`;
      const price = num(pa.pris_nu), limit = num(this._s(c.price_limit)?.state);
      const stats = [];
      if (price != null) stats.push(this._stat("Pris nu", `${kr(price)} kr`, limit != null ? `<em class="${price >= limit ? "up" : "dn"}">${price >= limit ? "over" : "under"} grænsen ${kr(limit)} kr</em>` : ""));
      if (c.saved_today) {
        // Only the measured value (integration b18): no "kr per hour since the last update" estimate on top.
        stats.push(this._stat("Sparet indtil nu", P.saved == null ? "–" : `ca. ${money(P.saved)}`, P.best ? `<em>mest på ${esc(definite(P.best.name))}</em>` : ""));
      }
      if (c.saved_power) { const w = num(powerSt?.state); stats.push(this._stat("Sparer lige nu", w == null ? "–" : `${Math.round(w)} W`, num(powerSt?.attributes?.kr_pr_time) > 0 ? `<em>ca. ${esc(money(powerSt.attributes.kr_pr_time))} i timen</em>` : "")); }
      return `<div class="hero on" style="--lvc:${lvc}"><div class="h-top"><div class="h-txt">${eye(chip)}
        <div class="h-big">Kører nu</div><div class="h-sub">${esc(sub)}</div></div>${pw}</div>
        ${period ? this._progress(period, now, level) : ""}${this._pauseBar()}
        ${stats.length ? `<div class="h-stats n${stats.length}">${stats.join("")}</div>` : ""}</div>`;
    }
    const tone = pz ? "pause" : next ? "plan" : "off", big = pz ? "Pause" : next ? "Planlagt" : "Fra";
    let sub;
    if (pz) {
      const w = pauseWhen(now, pz.til), manual = pz.by === "manuel";
      sub = pz.rest || w === "resten af dagen" ? (manual ? "Resten af dagen – sparetilstanden tænder igen i nat kl. 00.00" : "Resten af dagen – planen fortsætter i morgen")
        : `${up(w)} – ${manual ? "så tænder sparetilstanden igen af sig selv" : "så fortsætter planen af sig selv"}`;
    } else if (next) sub = `Næste: ${dayWord(now, next.s)} ${span(next.s, next.e)}${next.maks != null ? ` (op til ${kr(next.maks)} kr)` : ""}`;
    else {
      const p = periods[0];
      sub = p ? `Dyrt ${dayWord(now, p.s)} ${span(p.s, p.e)}${p.maks != null ? ` (op til ${kr(p.maks)} kr)` : ""} · ${p.skip ? "springes over" : p.kor ? "planen er ikke slået til" : "ikke nødvendig"}` : this._s(c.plan) && !["unavailable", "unknown"].includes(this._s(c.plan).state) ? "Ingen dyre timer i dag eller i morgen" : "Planen kan ikke hentes lige nu";
    }
    const chip = `<em class="pill"><i></i>${esc(L.auto ? `Automatisk ${this._nmLow(L.shown)}` : this._nm(L.shown))}</em>`;
    const bs = this._extra("besparelse"), tot = totalSaving(bs, now);
    const day = P.saved >= 0.5 ? `<div class="h-day"><ha-icon icon="mdi:piggy-bank-outline"></ha-icon><div><b>Sparede ca. ${esc(moneyRound(P.saved))} i dag</b>${P.best ? `<small>Mest på ${esc(definite(P.best.name))}</small>` : ""}</div></div>` : "";
    const fc = tot && !/^Sparet/.test(tot) ? `<div class="h-save"><ha-icon icon="mdi:piggy-bank-outline"></ha-icon><span>${esc(tot)}</span></div>` : "";
    const total = num(this._s(c.saved_total)?.state);
    const stats = [
      c.saved_today ? this._stat("Sparet i dag", P.saved == null ? "–" : `ca. ${money(P.saved)}`) : "",
      c.saved_total ? this._stat("Sparet i alt", total == null ? "–" : `ca. ${money(total)}`) : "",
      this._spark(this._loadHistory()),
    ].filter(Boolean);
    return `<div class="hero ${tone}"><div class="h-top"><div class="h-txt">${eye(chip)}
      <div class="h-big">${big}</div><div class="h-sub">${esc(sub)}${pz ? this._infoBtn("pause", "Hvad gør pause?") : ""}</div>${pz ? this._infoText("pause", PAUSE_INFO) : ""}${day}${fc}${fc && bs?.metode ? `<div class="h-how">${esc(bs.metode)}</div>` : ""}</div>${pw}</div>
      ${!pz && next && sameDay(now, next.s) ? this._pauseBar() : ""}
      ${!pz && this._svc("start_til_billig") ? `<div class="pz"><button class="pzb cheap" data-act="ps-cheap" aria-label="Start sparetilstand nu, til strømmen er billig"><ha-icon icon="mdi:clock-fast"></ha-icon>Start nu – til strømmen er billig</button></div>` : ""}
      ${stats.length ? `<div class="h-stats n${stats.length}">${stats.join("")}</div>` : ""}</div>`;
  }
  _svc(name) { return !!this._hass?.services?.sparetilstand?.[name]; }
  /** State with a pending tap shown at once, by key (until HA confirms it, at most 8 s). */
  _pv(key, actual) {
    const p = this._pend.get(key);
    if (p && (p.v === actual || Date.now() - p.t > 8000)) this._pend.delete(key);
    return this._pend.has(key) ? this._pend.get(key).v : actual;
  }
  /** Buttons held disabled after a tap until the data behind them changes (sig), at most 20 s. */
  _held(k, sig) {
    const b = this._busy?.get(k); if (!b) return false;
    if (b.sig !== sig || Date.now() - b.t > 20000) { this._busy.delete(k); return false; }
    return true;
  }
  _send(k, sig, service, data) {
    (this._busy ??= new Map()).set(k, { sig, t: Date.now() });
    clearTimeout(this._busyT); this._busyT = setTimeout(() => this._update(), 20500);
    this._update();
    Promise.resolve(this._call("sparetilstand", service, data)).catch((err) => { console.warn("ha-power-save-card", err); this._busy.delete(k); this._update(); });
  }
  _infoBtn(k, label) {
    const on = this._info === k;
    return `<button class="ib ${on ? "open" : ""}" data-act="ps-info" data-k="${esc(k)}" aria-expanded="${on}" aria-label="${esc(label)}" title="${esc(label)}"><ha-icon icon="mdi:information-outline"></ha-icon></button>`;
  }
  _infoText(k, txt) { return this._info === k ? `<p class="it">${esc(txt)}</p>` : ""; }
  /** b21 pause: { til, rest, by } from the parts sensor's `pause`, else pause_til on the main switch / status sensor. */
  _pause(now) {
    if (this._v(this._cfg.entity) === "on") return null;
    const d = this._pa().pause;
    if (d && typeof d === "object") {
      const til = new Date(d.til);
      if (til > now) return { til, rest: !!d.resten_af_dagen, by: d.genoptager === "manuel" ? "manuel" : "plan" };
    }
    const P = this._ps(now);
    return P.pause ? { til: P.pause, rest: false, by: "plan" } : null;
  }
  _pauseSig() { const m = this._s(this._cfg.entity); return JSON.stringify([this._pa().pause ?? null, m?.attributes?.pause_til ?? null, m?.state]); }
  /** "Pause: 1 t · 2 t · 3 t · 4 t · Resten af dagen" (only when the integration has the pause service). */
  _pauseBar() {
    if (!this._svc("pause")) return "";
    const dis = this._held("pause", this._pauseSig()) ? " disabled" : "";
    const b = (attr, txt, label) => `<button class="pzb" data-act="ps-pause" ${attr} aria-label="${esc(label)}"${dis}>${esc(txt)}</button>`;
    return `<div class="pz"><span class="pz-l">Pause</span><div class="pz-b">${[1, 2, 3, 4].map((h) => b(`data-h="${h}"`, `${h} t`, `Pause i ${h} ${h === 1 ? "time" : "timer"}`)).join("")}${b(`data-rest="1"`, "Resten af dagen", "Pause resten af dagen")}</div>${this._infoBtn("pause", "Hvad gør pause?")}</div>${this._infoText("pause", PAUSE_INFO)}`;
  }
  /** b21 questions ("Sluk med bekræft") answered on the card – the kiosk / wall tablet. Hidden when there are none. */
  _questions(now) {
    const Q = (Array.isArray(this._pa().spoergsmaal) ? this._pa().spoergsmaal : []).filter((q) => q && q.del && Array.isArray(q.knapper) && q.knapper.some((k) => k?.svar));
    if (!Q.length) return "";
    return `<div class="qs" role="region" aria-label="Spørgsmål fra sparetilstanden">${Q.map((q) => {
      const dis = this._held(`q:${q.del}`, JSON.stringify(q)) ? " disabled" : "";
      const later = q.udsat_til ? new Date(q.udsat_til) : null, asked = q.spurgt ? new Date(q.spurgt) : null;
      const when = later > now ? `Spørger igen kl. ${clock(later)}` : asked && Number.isFinite(asked.getTime()) ? `Spurgt kl. ${clock(asked)}` : "";
      return `<div class="qb"><div class="qh"><ha-icon icon="mdi:bell-ring-outline"></ha-icon><div class="qt"><b>${esc(q.titel || q.navn || "Skal den slukkes?")}</b>${q.besked ? `<p>${esc(q.besked)}</p>` : ""}${when ? `<small>${esc(when)}</small>` : ""}</div></div>
        <div class="qk">${q.knapper.filter((k) => k?.svar).map((k, i) => `<button class="btn ${i === 0 ? "pri" : ""}" data-act="ps-svar" data-del="${esc(q.del)}" data-svar="${esc(k.svar)}"${dis}>${esc(k.titel || k.svar)}</button>`).join("")}</div></div>`;
    }).join("")}</div>`;
  }
  _seg(entity, options, current, label, sub = () => "", cls = "") {
    if (!options?.length) return "";
    return `<div class="seg ${cls}" role="radiogroup" aria-label="${esc(label)}" style="--n:${options.length}">${options.map((o) => {
      const t = typeof o === "string" ? o : o.v, txt = typeof o === "string" ? o : o.label, s = sub(t);
      return `<button class="sg ${t === current ? "on" : ""}" role="radio" aria-checked="${t === current}" data-act="select" data-entity="${esc(entity)}" data-option="${esc(t)}"><b>${esc(txt)}</b>${s ? `<small>${esc(s)}</small>` : ""}</button>`;
    }).join("")}</div>`;
  }
  _choose() {
    const c = this._cfg, L = this._levels(), mx = this._matrix();
    const names = this._names(), opts = this._s(c.level)?.attributes?.options || names;
    const levelSeg = this._seg(c.level, opts.map((o) => ({ v: o, label: names.includes(o) ? this._nm(o) : "Automatisk" })), L.chosen, "Niveau",
      (o) => (names.includes(o) ? levelBlurb(mx, o, names, (y) => this._nm(y)) : "Efter prisen"), opts.length > 4 ? "many" : opts.length > 3 ? "four" : "");
    const autoLine = L.auto ? `<p class="lead">Niveauet følger prisen – se <b>Automatik</b>.</p>` : "";
    const light = this._v(c.light), when = this._v(c.when);
    const lightOpts = this._s(c.light)?.attributes?.options || LIGHTS;
    const whenOpts = this._s(c.when)?.attributes?.options || [];
    return `<div class="ch"><div class="lbl">Niveau</div>${levelSeg}${autoLine}</div>
      ${c.light ? `<div class="ch"><div class="lbl">Lys</div>${this._seg(c.light, lightOpts, light, "Lys")}<p class="lead">${esc(LIGHT_INFO[light] || "")} Niveauet vælger lyset, men det kan ændres her.</p></div>` : ""}
      ${c.when ? `<div class="ch"><div class="lbl">Hvornår</div>${this._seg(c.when, whenOpts.map((o) => ({ v: o, label: WHEN_SHORT[o] || o })), when, "Hvornår")}${WHEN_INFO[when] ? `<p class="lead">${esc(WHEN_INFO[when])}</p>` : ""}</div>` : ""}`;
  }
  // --- Automatik: the level by the price ----------------------------------------------------------------------
  /** The level select's automatic option (e.g. "Automatisk efter pris"), or null. */
  _autoOpt() { const n = this._names(); return (this._s(this._cfg.level)?.attributes?.options || []).find((o) => !n.includes(o)) || null; }
  _autoIds() {
    const c = this._cfg, base = /_auto_mellem$/.test(c.auto_medium || "") ? c.auto_medium.replace(/_auto_mellem$/, "") : null;
    const hold = c.auto_hold || (base && this._s(`${base}_auto_hold_min`) ? `${base}_auto_hold_min` : null);
    return { let: c.price_limit, mellem: c.auto_medium, fuld: c.auto_full, hold };
  }
  /** The price ladder, lowest level first: [{ id, entity, v }] – b10 from niveau_liste, else the three configured numbers. */
  _ladder() {
    const ids = this._names(), I = this._autoIds(), list = this._pa().niveau_liste;
    const ent = (id) => (Array.isArray(list) ? list.find((x) => x?.id === id)?.graense_entity : null) || { Let: I.let, Mellem: I.mellem, Fuld: I.fuld }[id] || null;
    return ids.map((id) => {
      const e = ent(id), fra = Array.isArray(list) ? num(list.find((x) => x?.id === id)?.fra_kr) : null;
      return { id, entity: e && this._s(e) ? e : null, v: e && this._s(e) ? this._numVal(e) : fra };
    });
  }
  /** Price entities: `prices` (one or a list), else the price card's Strømligning entities. */
  _priceIds() {
    const c = this._cfg, l = c.prices ? [].concat(c.prices) : [c.price_card?.classic?.stromligning_current, c.price_card?.classic?.stromligning_tomorrow];
    return l.filter((x) => typeof x === "string" && x.includes("."));
  }
  /** Price slots today and tomorrow (cached per state object, so HA's frequent pushes cost nothing). */
  _slots() {
    const ids = this._priceIds(), sts = ids.map((id) => this._s(id));
    const res = this._cfg.resolution, resSt = res && res.includes(".") ? this._s(res)?.state : res;
    const hour = ["hour", "time", "60"].includes(String(resSt || ""));
    if (this._slotCache && this._slotCache.hour === hour && sts.length === this._slotCache.sts.length && sts.every((s, i) => s === this._slotCache.sts[i])) return this._slotCache.v;
    const lists = [];
    sts.forEach((st, i) => {
      if (!st) return;
      const tomorrow = i > 0, a = st.attributes || {};
      if (tomorrow && ids[i].startsWith("binary_sensor.") && st.state !== "on") return;
      for (const k of ["prices", "raw_today", "today_prices", "forecast"]) if (k in a && !(tomorrow && k === "raw_today" && ids[i] === ids[0])) lists.push(parsePrices(a[k]));
      if (a.tomorrow_valid !== false) for (const k of ["raw_tomorrow", "tomorrow_prices"]) if (k in a) lists.push(parsePrices(a[k]));
    });
    const m = mergeSlots(...lists), v = hour ? toHours(m) : m;
    this._slotCache = { sts, hour, v };
    return v;
  }
  _autoNums() {
    const I = this._autoIds(), lad = this._ladder();
    return { ids: lad.map((x) => x.id), lims: lad.map((x) => x.v), ents: lad.map((x) => x.entity), hold: I.hold ? this._numVal(I.hold) : null };
  }
  /** Bands [{ s, e, niveau, runs }] for the plan's periods: the integration's own while it runs automatic and nothing is being changed, else worked out here. */
  _autoBands(now, T, slots) {
    const c = this._cfg, L = this._levels(), periods = planPeriods(this._s(c.plan), new Date(now.getTime() - 36 * 36e5));
    const I = this._autoIds(), pending = [...T.ents, I.hold].some((id) => id && this._num.has(id)) || this._pend.has("count");
    const own = L.auto && !pending && this._s(c.level)?.state === L.chosen, upAny = this._pa().niveau_antal != null;
    const known = T.lims.slice(1).every((v) => v != null);
    const out = [];
    for (const p of periods) {
      if (!p.runs && !p.kor) continue;
      const list = own && p.niveauer.length ? p.niveauer.map((x) => ({ s: x.s.getTime(), e: x.e.getTime(), niveau: x.niveau }))
        : known && slots.length ? levelTimesN(p.s.getTime(), p.e.getTime(), slots, T.ids, T.lims.slice(1), (T.hold ?? 0) * 6e4, upAny) : [];
      for (const b of list) if (b.e > b.s) out.push({ ...b, runs: p.runs });
    }
    return out.sort((a, b) => a.s - b.s);
  }
  _autoChart(now, T, slots, bands) {
    const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const vis = slots.filter((x) => x.e > t0);
    if (!vis.length) return `<p class="lead">Priserne kan ikke hentes lige nu, så grafen mangler. Grænserne kan stadig ændres.</p>`;
    const t1 = Math.max(vis[vis.length - 1].e, t0 + 864e5), span = t1 - t0, X = (t) => ((Math.min(t1, Math.max(t0, t)) - t0) / span) * 100;
    const hi = Math.max(...T.lims.filter((v) => v != null), 0);
    const maxP = Math.max(...vis.map((x) => x.p), hi + 0.5, 1), top = Math.ceil(maxP * 1.08), Y = (v) => 100 - (Math.max(0, v) / top) * 100;
    const nowT = now.getTime(), upper = T.lims.slice(1).map((v) => v ?? Infinity);
    const fill = (p) => (T.lims[0] != null && p < T.lims[0] ? "" : ` style="fill:color-mix(in srgb,${this._col(levelForPriceN(p, T.ids, upper)) || "var(--m)"} 75%,transparent)"`);
    const bars = vis.map((x) => `<rect${fill(x.p)}${x.e <= nowT ? ' class="past"' : ""} x="${X(x.s).toFixed(3)}" width="${Math.max(0.05, X(x.e) - X(x.s) - 0.08).toFixed(3)}" y="${Y(x.p).toFixed(2)}" height="${(100 - Y(x.p)).toFixed(2)}"/>`).join("");
    const line = (v, i) => (v == null || v > top ? "" : `<i class="ac-th${i % 2 ? " l" : ""}" style="top:${Y(v).toFixed(2)}%;--tc:${this._col(T.ids[i]) || "var(--m)"}"><span>${esc(this._nm(T.ids[i]))} ${kr(v)}</span></i>`);
    const ticks = []; for (let t = t0; t < t1 - 2 * 36e5; t += 6 * 36e5) { const d = new Date(t); ticks.push(`<span style="left:${X(t).toFixed(2)}%">${t === t0 + 864e5 ? "i morgen" : p2(d.getHours())}</span>`); }
    const mid = t0 + 864e5 < t1 ? `<i class="ac-mid" style="left:${X(t0 + 864e5).toFixed(2)}%"></i>` : "";
    const strip = bands.filter((b) => b.e > t0 && b.s < t1).map((b) => `<i class="${b.runs ? "" : "nr"}" style="left:${X(b.s).toFixed(3)}%;width:${(X(b.e) - X(b.s)).toFixed(3)}%;background:${this._col(b.niveau) || "var(--m)"}"></i>`).join("");
    const label = `Elpris i dag${t1 - t0 > 864e5 ? " og i morgen" : ""}. ${bands.map((b) => `${clock(new Date(b.s))}–${clock(new Date(b.e))} ${this._nm(b.niveau)}`).join(", ") || "Ingen planlagte niveauer"}`;
    return `<div class="ac" role="img" aria-label="${esc(label)}"><div class="ac-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>
      ${T.lims.map(line).join("")}${mid}${nowT > t0 && nowT < t1 ? `<i class="ac-now" style="left:${X(nowT).toFixed(2)}%"></i>` : ""}</div>
      <div class="ac-strip" aria-hidden="true">${strip}</div><div class="ac-x" aria-hidden="true">${ticks.join("")}</div></div>
      <div class="ac-leg">${T.ids.map((n) => `<span><i style="background:${this._col(n)}"></i>${esc(this._nm(n))}</span>`).join("")}<span class="ac-lt">Søjler = prisen · bånd = niveauet i de dyre perioder</span></div>`;
  }
  _autoHtml(now) {
    const c = this._cfg, L = this._levels(), I = this._autoIds(), T = this._autoNums(), on = !!L.auto;
    const minute = Math.floor(now.getTime() / 6e4);
    const key = JSON.stringify([on, L.chosen, this._autoOpen, T, T.ids.map((x) => [this._nm(x), this._col(x)]), this._b10(), this._matrix(), this._v(c.entity), L.active, this._s(c.plan)?.last_updated, this._s(c.follow_plan) && this._v(c.follow_plan), this._s(c.parts)?.attributes?.pris_nu, this._priceIds().map((id) => this._s(id)?.last_updated), minute]);
    if (this._autoCache?.key === key) return this._autoCache.html;
    const slots = this._slots(), bands = this._autoBands(now, T, slots);
    const runBands = bands.filter((b) => b.runs);
    const slotNow = slots.find((x) => x.s <= now.getTime() && now.getTime() < x.e)?.p;
    const price = slotNow ?? num(this._s(c.parts)?.attributes?.pris_nu);
    const running = this._v(c.entity) === "on";
    let status;
    const names = { now: (x) => `Automatisk ${this._nmLow(x)}`, next: (x) => this._nm(x) }, low = (x) => this._nmLow(x);
    if (on) status = autoStatus(runBands, now, running ? L.active || L.shown : null, price, names);
    else {
      const cur = runBands.find((b) => b.s <= now.getTime() && now.getTime() < b.e);
      status = `Med automatik: ${autoStatus(runBands, now, cur ? cur.niveau : null, price, { now: low, next: low }).replace(/^Nu: /, "nu ")}`;
    }
    const list = T.ids.map(low), which = list.length > 1 ? `${list.slice(0, -1).join(", ")} eller ${list[list.length - 1]}` : list[0] || "";
    const sw = `<button class="sw asw ${on ? "on" : ""}" data-act="auto-sw" role="switch" aria-checked="${on}"><span><b>Skift niveau efter pris</b><small>${on ? `${esc(which.replace(/^./, (x) => x.toUpperCase()))} – efter hvad strømmen koster` : `Slået fra – kører fast på ${esc(this._nm(L.shown))}`}</small></span><i></i></button>`;
    const stat = `<div class="as ${on ? "on" : ""}"><ha-icon icon="mdi:clock-fast"></ha-icon><span>${esc(status)}</span></div>`;
    const open = on || this._autoOpen;
    let body = "";
    if (open) {
      const mx = this._matrix(), canRename = this._b10();
      const row = (x, i) => {
        const st = x.entity ? this._s(x.entity) : null, step = num(st?.attributes?.step) || 0.25, v = x.v, nm = this._nm(x.id);
        const dn = !st || v == null || v - step < (num(st.attributes?.min) ?? -Infinity) - 1e-9 || !stepAllowed(i, -1, T.lims, step);
        const up = !st || v == null || v + step > (num(st.attributes?.max) ?? Infinity) + 1e-9 || !stepAllowed(i, 1, T.lims, step);
        const info = (i === 0 ? "Første trin" : "") + (mx ? `${i === 0 ? ": " : ""}${levelBlurb(mx, x.id, T.ids, (y) => this._nm(y))}` : "");
        const title = this._ren?.id === x.id
          ? `<span class="ren"><input id="renIn" maxlength="40" value="${esc(this._ren.v)}" aria-label="Nyt navn til ${esc(nm)}"><button class="lnk" data-act="ren-save">Gem</button><button class="lnk" data-act="ren-cancel">Annullér</button></span>`
          : canRename ? `<button class="ld-nb" data-act="ren" data-id="${esc(x.id)}" title="Tryk for at give niveauet et andet navn">Automatisk ${esc(nm.toLowerCase())} fra<ha-icon icon="mdi:pencil-outline"></ha-icon></button>` : `<b>Automatisk ${esc(nm.toLowerCase())} fra</b>`;
        return `<div class="ld-r" style="--lc:${this._col(x.id) || "var(--ra)"}"><i class="ld-d"></i><div class="ld-n">${title}<small>${esc(info)}</small></div>
          <div class="st-c"><button class="stp" data-act="astep" data-i="${i}" data-entity="${esc(x.entity || "")}" data-dir="-1" aria-label="${esc(nm)} ned" ${dn ? "disabled" : ""}><ha-icon icon="mdi:minus"></ha-icon></button>
          <span class="st-v ld-v">${v == null ? "–" : esc(kr(v))}<em>kr</em></span>
          <button class="stp" data-act="astep" data-i="${i}" data-entity="${esc(x.entity || "")}" data-dir="1" aria-label="${esc(nm)} op" ${up ? "disabled" : ""}><ha-icon icon="mdi:plus"></ha-icon></button></div></div>`;
      };
      const lad = T.ids.map((id, i) => ({ id, entity: T.ents[i], v: T.lims[i] }));
      const bi = T.lims.findIndex((v, i) => i < T.lims.length - 1 && v != null && T.lims[i + 1] != null && v >= T.lims[i + 1]);
      const bad = bi >= 0 ? `${this._nm(T.ids[bi])} bruges ikke nu – ${low(T.ids[bi + 1])} starter allerede ved ${kr(T.lims[bi + 1])} kr. Sæt ${low(T.ids[bi])} lavere eller ${low(T.ids[bi + 1])} højere.` : "";
      const upTxt = this._pa().niveau_antal != null ? "Et højere niveau kommer altid med det samme." : `${this._nm(T.ids[T.ids.length - 1])} kommer altid med det samme.`;
      const hs = I.hold ? this._s(I.hold) : null, hstep = 1, hv = T.hold;
      const hold = hs ? `<div class="ld-r hold"><ha-icon icon="mdi:timer-lock-outline"></ha-icon><div class="ld-n"><b>Hold et niveau mindst</b><small>Så det ikke skifter frem og tilbage. ${esc(upTxt)} Hold knappen inde for at gå hurtigere.</small></div>
        <div class="st-c"><button class="stp" data-act="hstep" data-entity="${esc(I.hold)}" data-dir="-1" aria-label="Hold kortere (hold inde for hurtigere)" ${hv == null || hv - hstep < (num(hs.attributes?.min) ?? 0) ? "disabled" : ""}><ha-icon icon="mdi:minus"></ha-icon></button>
        <span class="st-v ld-v">${hv == null ? "–" : esc(Number.isInteger(hv) ? String(hv) : hv.toLocaleString("da-DK", { maximumFractionDigits: 1 }))}<em>min</em></span>
        <button class="stp" data-act="hstep" data-entity="${esc(I.hold)}" data-dir="1" aria-label="Hold længere (hold inde for hurtigere)" ${hv == null || hv + hstep > (num(hs.attributes?.max) ?? Infinity) ? "disabled" : ""}><ha-icon icon="mdi:plus"></ha-icon></button></div></div>` : "";
      const fp = c.follow_plan && this._s(c.follow_plan) && this._v(c.follow_plan) !== "on" ? `<p class="lead ah"><ha-icon icon="mdi:information-outline"></ha-icon><span>Sparetilstanden starter ikke selv i de dyre perioder. Slå <b>Følg planen efter pris</b> til under Plan.</span></p>` : "";
      body = `${on ? "" : `<p class="lead">Sådan ville automatikken køre. Slå den til ovenfor for at bruge den.</p>`}
        <div class="lbl ld-l">Prisgrænser</div>
        <div class="ld" style="--grad:linear-gradient(180deg,${T.ids.map((x) => this._col(x) || "var(--m)").join(",")}${T.ids.length === 1 ? `,${this._col(T.ids[0]) || "var(--m)"}` : ""})">${lad.map(row).join("")}</div>
        ${T.lims[0] != null ? `<p class="lead ld-u"><b>Under ${esc(kr(T.lims[0]))} kr: ingen sparing.</b> Grænsen bruges også til planen (hvornår strømmen er dyr).</p>` : ""}
        ${bad ? `<p class="lead ah"><ha-icon icon="mdi:alert-outline"></ha-icon><span>${esc(bad)}</span></p>` : ""}
        ${this._b10() ? `<p class="lead">Antal niveauer og hvad hvert niveau slukker ændres under <b>Tilpas niveauer</b>.</p>` : ""}
        ${hold}${fp}
        <div class="lbl ld-l">Sådan bliver det</div>${this._autoChart(now, T, slots, bands)}`;
    }
    const more = on ? "" : `<button class="lnk amore" data-act="auto-open" aria-expanded="${open}">${open ? "Skjul grænser og graf" : "Vis grænser og hvad den ville gøre"}<ha-icon icon="mdi:chevron-${open ? "up" : "down"}"></ha-icon></button>`;
    const html = `<div class="ah-h"><h3>Automatik</h3>${on ? `<em class="pill sm" style="--rt:${this._col(L.shown) || "var(--ra)"}"><i></i>${esc(`Automatisk ${this._nmLow(L.shown)}`)} nu</em>` : ""}</div>${sw}${stat}${more}${body}`;
    this._autoCache = { key, html };
    return html;
  }
  _autoToggle() {
    const c = this._cfg, L = this._levels(), opt = this._autoOpt(); if (!opt) return;
    if (!L.auto) this._set(c.level, opt);
    else {
      let back = this._lastManual;
      const names = this._names();
      if (!names.includes(back)) { try { back = localStorage.getItem("shc-power-save-last-level"); } catch (e) { back = null; } }
      this._set(c.level, names.includes(back) ? back : names.includes(L.active) ? L.active : names[Math.floor(names.length / 2)]);
    }
  }
  _sortMode() {
    if (this._sortPick) return this._sortPick;
    try { const v = localStorage.getItem("shc-power-save-sort"); if (v === "impact" || v === "order") return v; } catch (e) { /* private mode */ }
    return this._cfg.sort === "impact" ? "impact" : "order";
  }
  _parts() {
    const c = this._cfg, L = this._levels(), mx = this._matrix(), on = this._v(c.entity) === "on";
    const pst = this._s(c.parts), parts = pst?.attributes?.dele;
    const live = on && L.shown === L.active;
    const mode = this._sortMode();
    const sortBtn = Array.isArray(parts) && parts.length > 2 ? `<button class="srt" data-act="sort" aria-pressed="${mode === "impact"}" title="Sortér efter besparelse"><ha-icon icon="mdi:sort-descending"></ha-icon><span>Mest først</span></button>` : "";
    const head = `<div class="ph"><h3>Det slukker</h3><div class="ph-r">${sortBtn}<span class="pill sm" style="--rt:${this._col(L.shown) || "var(--ra)"}"><i></i>${esc(L.auto ? `Automatisk ${this._nmLow(L.shown)}` : this._nm(L.shown))}</span></div></div>
      <p class="lead">${on ? (live ? "Hvad hvert punkt gør lige nu, og hvad det har sparet." : "Sparetilstanden kører på et andet niveau lige nu.") : `Det her sker, når sparetilstanden kører på ${esc(this._nm(L.shown))}.`}</p>`;
    if (!Array.isArray(parts)) return [head, `<p class="lead">${!pst || ["unavailable", "unknown"].includes(pst.state) ? "Listen over dele kan ikke hentes lige nu. Den kommer, når sparetilstanden svarer igen." : "Der er ingen dele at vise."}</p>`];
    const light = L.shown === L.active || !L.active ? this._v(c.light) : null;
    const rows = sortRows(parts.filter((p) => p && typeof p === "object").map((p) => {
      const r = partOnLevel(p, L.shown, mx, p.del === "l" ? light : null), amt = rowAmount(p);
      return { p, r, on: r.on, amt: r.on || amt?.kind === "sparet" ? amt : null };
    }), mode);
    let fk = 0, sk = 0, fw = 0, sw = 0;
    const html = rows.map(({ p, r, amt }) => {
      if (r.on) { fk += num(p.forventet_kr) ?? 0; fw += num(p.forventet_kwh) ?? 0; }
      sk += num(p.sparet_kr) ?? 0; sw += num(p.sparet_kwh) ?? 0;
      const st = live && r.on && p.status ? p.status : "";
      const tone = st ? (p.tone === "ok" ? "ok" : p.tone === "wait" ? "wait" : "info") : "";
      const main = amt ? (num(amt.kr) >= 0.005 ? money(amt.kr) : fmtKwh(amt.kwh)) : "";
      const sub = amt ? `${amt.kind}${num(amt.kr) >= 0.005 && num(amt.kwh) >= 0.05 ? ` · ${fmtKwh(amt.kwh)}` : ""}` : "";
      return `<div class="pr ${r.on ? "" : "off"}"><span class="pi"><ha-icon icon="${esc(p.ikon || "mdi:power-plug-outline")}"></ha-icon></span>
        <div class="pm"><b>${esc(p.navn ?? p.id ?? "")}</b>${r.on && r.info ? `<small>${esc(r.info)}</small>` : ""}
        <div class="pc"><span class="chip ${r.on ? "do" : "no"}">${esc(r.text)}</span>${st ? `<span class="chip ${tone}">${esc(st)}</span>` : ""}</div></div>
        ${amt ? `<div class="amt ${amt.kind}"><b>${esc(main)}</b><small>${esc(sub)}</small></div>` : ""}</div>`;
    }).join("");
    // Totals: the integration's own numbers when it has them, else the sum of the rows.
    const bs = this._extra("besparelse") || {};
    const tf = num(bs.forventet_kr) ?? fk, tfw = num(bs.forventet_kwh) ?? fw, ts = num(bs.sparet_kr) ?? sk, tsw = num(bs.sparet_kwh) ?? sw;
    const cell = (label, k, w, cls) => (k >= 0.005 || w >= 0.05 ? `<div class="pt ${cls}"><small>${label}</small><b>${esc(k >= 0.005 ? `ca. ${money(k)}` : fmtKwh(w))}</b>${k >= 0.005 && w >= 0.05 ? `<small>${esc(fmtKwh(w))}</small>` : ""}</div>` : "");
    const tot = [cell(on ? "Forventet i perioden" : "Forventet næste gang", tf, tfw, "forventet"), cell("Sparet i dag", ts, tsw, "sparet")].filter(Boolean).join("");
    // Sparetilstand 0.1.0b18 (Claude AI): what is measured, what is not counted, what was subtracted, the house meter.
    const notes = Array.isArray(bs.linjer) ? bs.linjer.filter((x) => typeof x === "string" && x.trim()) : [];
    const nl = notes.length ? `<ul class="pnote">${notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
    return [head, `<div class="prs">${html}</div>${tot ? `<div class="ptot">${tot}</div>` : ""}${nl}`];
  }
  _timeline(p) {
    const tot = p.e - p.s; if (!(tot > 0) || !p.niveauer.length) return "";
    const segs = p.niveauer.filter((x) => x.e > x.s);
    return `<div class="tl" role="img" aria-label="${esc(segs.map((x) => `${clock(x.s)}–${clock(x.e)} ${this._nm(x.niveau)}`).join(", "))}">${segs.map((x) => `<i style="flex:${(x.e - x.s) / tot};background:${this._col(x.niveau) || "var(--m)"}"></i>`).join("")}</div>
      <div class="tlx">${segs.map((x) => `<span><i style="background:${this._col(x.niveau) || "var(--m)"}"></i>${clock(x.s)}–${clock(x.e)} ${esc(this._nm(x.niveau))}</span>`).join("")}</div>`;
  }
  _plan(now) {
    const c = this._cfg, periods = planPeriods(this._s(c.plan), now), L = this._levels();
    const limit = num(this._s(c.price_limit)?.state), when = this._v(c.when);
    const lead = `<p class="lead">${limit != null ? `Grænse ${kr(limit)} kr · ` : ""}${esc((when || "").toLowerCase())}</p>`;
    const pst = this._s(c.plan), tm = this._tomorrow(now);
    // b21: with the "I morgen" block, tomorrow's periods are shown there only
    const list = tm.day ? periods.filter((p) => isoDay(p.s) !== tm.day) : periods, canSkip = this._svc("spring_periode");
    const rows = c.plan && (!pst || ["unavailable", "unknown"].includes(pst.state)) ? `<p class="lead">Planen kan ikke hentes lige nu. Den kommer, når sparetilstanden svarer igen.</p>` : list.length ? list.map((p) => {
      const skip = p.id ? this._pv(`skip:${p.id}`, p.skip) : p.skip;
      const [txt, tone] = skip ? ["Springes over", "no"] : p.runs ? ["Kører", "ok"] : p.kor ? ["Kører ikke – planen er ikke slået til", "wait"] : ["Ikke nødvendig", "no"];
      const multi = p.niveauer.length > 1 || L.auto;
      const btn = canSkip && p.id && (p.kor || p.skip) ? this._skipBtn(p.id, skip) : "";
      return `<div class="pl ${skip ? "sk" : ""}"><div class="pl-h"><div><b>${esc(up(dayWord(now, p.s)))} ${esc(span(p.s, p.e))}</b>${p.maks != null ? `<small>op til ${kr(p.maks)} kr</small>` : ""}</div><div class="pl-r"><span class="chip ${tone}">${esc(txt)}</span>${btn}</div></div>${multi && !skip ? this._timeline(p) : ""}</div>`;
    }).join("") : `<p class="lead">${tm.day ? "Ingen flere dyre timer i dag." : "Ingen dyre timer i dag eller i morgen."}</p>`;
    const sw = (id, title, sub) => {
      if (!id) return "";
      const on = this._v(id) === "on";
      return `<button class="sw ${on ? "on" : ""}" data-act="switch" data-entity="${esc(id)}" role="switch" aria-checked="${on}"><span><b>${esc(title)}</b><small>${esc(sub)}</small></span><i></i></button>`;
    };
    return `${lead}<div class="pls">${rows}</div>${tm.html}<div class="sws">${sw(c.follow_plan, "Følg planen efter pris", "Tænder og slukker selv i de dyre perioder")}${sw(c.notify, "Besked dagen før", "En besked, når morgendagens priser kommer")}</div>`;
  }
  _skipBtn(id, skip) {
    return `<button class="btn sm" data-act="ps-skip" data-id="${esc(id)}" data-v="${skip ? 0 : 1}"><ha-icon icon="${skip ? "mdi:play" : "mdi:skip-next"}"></ha-icon>${skip ? "Kør alligevel" : "Spring over"}</button>`;
  }
  /** b21 "I morgen": { day, html } from the plan sensor's `i_morgen` ({ day: null, html: "" } when it is missing). */
  _tomorrow(now) {
    const T = this._s(this._cfg.plan)?.attributes?.i_morgen, none = { day: null, html: "" };
    if (!T || typeof T !== "object") return none;
    const per = (Array.isArray(T.perioder) ? T.perioder : []).map((p) => {
      const s = new Date(p?.start), e = new Date(p?.slut), id = typeof p?.id === "string" && p.id ? p.id : null;
      const niveauer = (Array.isArray(p?.niveauer) ? p.niveauer : []).map((x) => ({ s: new Date(x?.start), e: new Date(x?.slut), id: x?.niveau, navn: x?.navn || this._nm(x?.niveau), col: x?.farve || this._col(x?.niveau) || "var(--ra)" }))
        .filter((x) => x.e > x.s);
      return { s, e, id, kor: !!p?.kor, korer: p?.korer, skip: id ? this._pv(`skip:${id}`, !!p?.sprunget_over) : !!p?.sprunget_over, maks: num(p?.maks), kr: num(p?.forventet_kr), niveauer };
    }).filter((p) => Number.isFinite(p.s.getTime()) && p.e > p.s).sort((a, b) => a.s - b.s);
    const wait = T.priser_klar === false;
    if (!per.length && !wait) return none;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(T.dag || "");
    const d0 = m ? new Date(+m[1], +m[2] - 1, +m[3]) : per[0] ? new Date(per[0].s.getFullYear(), per[0].s.getMonth(), per[0].s.getDate()) : null;
    if (!d0) return none;
    const d1 = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + 1), day = isoDay(d0), len = d1 - d0;
    const pct = (t) => Math.min(100, Math.max(0, ((t - d0) / len) * 100));
    const segs = (p) => (p.niveauer.length ? p.niveauer : [{ s: p.s, e: p.e, col: "var(--ra)" }]).map((x) => `<i style="flex:${((Math.min(x.e, p.e) - Math.max(x.s, p.s)) / (p.e - p.s)).toFixed(4)};background:${esc(x.col)}"></i>`).join("");
    const state = (p) => (p.skip ? "sk" : !p.kor ? "no" : "");
    const bar = per.length ? `<div class="db" role="img" aria-label="${esc(per.map((p) => `${clock(p.s)}–${clock(p.e)}${p.skip ? " springes over" : ""}`).join(", "))}"><div class="db-t">${per.map((p) => `<span class="db-p ${state(p)}" style="left:${pct(p.s).toFixed(2)}%;width:${Math.max(0.6, pct(p.e) - pct(p.s)).toFixed(2)}%">${segs(p)}</span>`).join("")}</div><div class="db-x"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></div>` : "";
    const canSkip = this._svc("spring_periode");
    const rows = per.map((p) => {
      const [txt, tone] = p.skip ? ["Springes over", "no"] : !p.kor ? ["Ikke nødvendig", "no"] : p.korer === false ? ["Kører ikke – planen er ikke slået til", "wait"] : ["Kører", "ok"];
      const lv = []; for (const x of p.niveauer) if (!lv.some((y) => y.id === x.id)) lv.push(x);
      const sub = [p.maks != null ? `op til ${kr(p.maks)} kr` : "", p.kr >= 0.5 && !p.skip ? `sparer ca. ${moneyRound(p.kr)}` : ""].filter(Boolean).join(" · ");
      return `<div class="pl ${p.skip ? "sk" : ""}"><div class="pl-h"><div><b>${esc(up(span(p.s, p.e)))}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div><div class="pl-r"><span class="chip ${tone}">${esc(txt)}</span>${canSkip && p.id && (p.kor || p.skip) ? this._skipBtn(p.id, p.skip) : ""}</div></div>
        ${lv.length ? `<div class="lvs">${lv.map((x) => `<span class="lvk"><i style="background:${esc(x.col)}"></i>${esc(x.navn)}</span>`).join("")}</div>` : ""}</div>`;
    }).join("");
    // What each level used tomorrow switches off (from niveau_enheder)
    const NE = T.niveau_enheder && typeof T.niveau_enheder === "object" ? T.niveau_enheder : {}, used = [];
    for (const p of per) if (!p.skip && p.kor) for (const x of p.niveauer) if (!used.some((y) => y.id === x.id)) used.push(x);
    const order = this._names();
    used.sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
    const units = used.map((x) => [x, unitList(NE[x.id])]).filter(([, t]) => t);
    const unitHtml = units.length ? `<ul class="tmu">${units.map(([x, t]) => `<li><i style="background:${esc(x.col)}"></i><span><b>${esc(x.navn)}:</b> ${esc(t)}</span></li>`).join("")}</ul>` : "";
    // Level lock for the day
    let lock = "";
    const K = (Array.isArray(T.kan_laase) ? T.kan_laase : []).filter((x) => x && x.id);
    if (K.length && this._svc("laas_niveau")) {
      const cur = this._pv(`lock:${day}`, T.laast_niveau || "");
      const opts = [{ v: "", label: "Som valgt" }, ...K.map((x) => ({ v: x.id, label: x.navn || this._nm(x.id), col: x.farve || this._col(x.id) }))];
      const pick = opts.find((o) => o.v && o.v === cur);
      lock = `<div class="lbl tml">Niveau i morgen</div><div class="seg ${opts.length > 4 ? "many" : opts.length > 3 ? "four" : ""}" role="radiogroup" aria-label="Niveau i morgen" style="--n:${opts.length}">${opts.map((o) =>
        `<button class="sg ${o.v === cur ? "on" : ""}" role="radio" aria-checked="${o.v === cur}" data-act="ps-lock" data-dag="${esc(day)}" data-v="${esc(o.v)}"><b>${o.col ? `<i class="dot" style="background:${esc(o.col)}"></i>` : ""}${esc(o.label)}</b></button>`).join("")}</div>
        <p class="lead">${pick ? `I morgen bruges ${esc(pick.label)} i alle perioder.` : "I morgen bruges det niveau, du har valgt ovenfor."}</p>`;
    }
    const total = num(T.forventet_kr) >= 0.5 ? `<div class="h-save tmt"><ha-icon icon="mdi:piggy-bank-outline"></ha-icon><span>Forventet besparelse i morgen: ca. ${esc(moneyRound(T.forventet_kr))}</span></div>` : "";
    const html = `<div class="tm"><div class="tm-h"><h4>I morgen${T.dato ? ` · ${esc(T.dato)}` : ""}</h4>${this._infoBtn("tomorrow", "Hvad betyder planen for i morgen?")}</div>${this._infoText("tomorrow", TOMORROW_INFO)}
      ${wait ? `<p class="lead">Morgendagens priser kommer normalt ved 13-tiden.</p>` : ""}${T.tekst ? `<p class="lead">${esc(T.tekst)}</p>` : ""}
      ${bar}${rows ? `<div class="pls">${rows}</div>` : ""}${unitHtml}${lock}${total}</div>`;
    return { day: per.length ? day : null, html };
  }
  /** The rows of "Tilpas niveauer": one per kind of part (later: one per single part, with more actions per cell). */
  _matrixRows(mx, cols) {
    const parts = this._s(this._cfg.parts)?.attributes?.dele || [];
    const name = (k) => { const l = parts.filter((p) => p.del === k); return l.length === 1 && k !== "k" ? l[0].navn : KEY_NAMES[k]; };
    return KEYS.filter((k) => cols.some((L) => mx[L] && k in mx[L])).map((k) => ({ key: k, name: name(k), type: k === "l" ? "light" : "onoff" }));
  }
  _matrixHtml() {
    const mx = this._matrix(), b10 = this._b10();
    const cols = b10 ? this._names() : LEVELS;
    const count = b10 ? `<div class="lbl">Antal niveauer</div><div class="seg cnt" role="radiogroup" aria-label="Antal niveauer" style="--n:5">${[1, 2, 3, 4, 5].map((n) => `<button class="sg ${n === cols.length ? "on" : ""}" role="radio" aria-checked="${n === cols.length}" data-act="lvcount" data-n="${n}"><b>${n}</b></button>`).join("")}</div>
      <p class="lead">${esc(cols.map((x) => this._nm(x)).join(" · "))}. Navnene ændres ved at trykke på dem under Automatik.</p>` : "";
    const dm = this._pa().del_matrix;
    if (b10 && dm && Array.isArray(dm.raekker)) return count + this._dmHtml(dm);
    if (!mx) return `${count}<p class="lead">Opsætningen mangler.</p>`;
    const rows = this._matrixRows(mx, cols);
    const cell = (r, L) => {
      const v = mx[L]?.[r.key], lab = `${r.name} på ${this._nm(L)}`;
      if (r.type === "light") return `<button class="mx-c lt ${v && v !== "Normalt" ? "y" : ""}" data-act="mx" data-level="${esc(L)}" data-key="${r.key}" aria-label="${esc(`${lab}: ${v || "Normalt"}`)}">${esc(v || "Normalt")}</button>`;
      const y = Number(v) === 1;
      return `<button class="mx-c ${y ? "y" : ""}" data-act="mx" data-level="${esc(L)}" data-key="${r.key}" role="switch" aria-checked="${y}" aria-label="${esc(lab)}"><ha-icon icon="${y ? "mdi:check-bold" : "mdi:minus"}"></ha-icon></button>`;
    };
    return `${count}<p class="lead">Tryk for at slå et punkt til eller fra på et niveau. Lyset skifter mellem normalt, svagt og slukket.</p>
      <div class="mx" role="table" style="--n:${cols.length}"><div class="mx-r mx-h" role="row"><span role="columnheader"></span>${cols.map((L) => `<span role="columnheader"><i style="background:${this._col(L) || "var(--m)"}"></i>${esc(this._nm(L))}</span>`).join("")}</div>
      ${rows.map((r) => `<div class="mx-r" role="row"><span class="mx-n" role="rowheader">${esc(r.name)}</span>${cols.map((L) => cell(r, L)).join("")}</div>`).join("")}</div>`;
  }
  // --- b10: one row per device (del_matrix), a choice per level, own cells marked, add and remove devices ----------
  _dmCell(r, lv) {
    const k = `${r.id}|${lv}`, p = this._cellPend.get(k), cur = r.celler?.[lv];
    if (p && (Date.now() - p.t > 8000 || (p.v === "standard" ? !(r.egne || []).includes(lv) : cur === p.v))) this._cellPend.delete(k);
    const pv = this._cellPend.get(k)?.v;
    return { v: pv && pv !== "standard" ? pv : cur, own: pv ? pv !== "standard" : (r.egne || []).includes(lv) };
  }
  /** b22 (forslag 9): the row's own choice "Når ingen er hjemme" (the column "Væk"); "Som niveauet" = none. */
  _dmVaek(r, an) {
    const k = `${r.id}|${VAEK}`, p = this._cellPend.get(k), cur = r.vaek ?? null;
    if (p && (Date.now() - p.t > 8000 || (p.v === "standard" ? cur == null : cur === p.v))) this._cellPend.delete(k);
    const pv = this._cellPend.get(k)?.v, v = pv ? (pv === "standard" ? null : pv) : cur;
    const acts = Array.isArray(r.handlinger) ? r.handlinger : [];
    const tone = v == null ? "no" : ["ror_ikke", "normalt"].includes(v) ? "no" : v === "taend" ? "on" : ["svagt", "trin_ned", "preset", "vaerdi", "bevaegelse"].includes(v) ? "mid" : "do";
    const opts = `<option value="standard" ${v == null ? "selected" : ""}>Som niveauet</option>` + acts.map((x) => `<option value="${esc(x.id)}" ${x.id === v ? "selected" : ""}>${esc(x.navn || an[x.id] || x.id)}</option>`).join("");
    return `<label class="dmc ${tone}${v != null ? " own" : ""}" style="--lvc:var(--m)"><select data-dmv="${esc(r.id)}" aria-label="${esc(`${r.navn || r.id}, når ingen er hjemme`)}">${opts}</select>${v != null ? `<i class="dmo" title="Eget valg"></i>` : ""}</label>`;
  }
  /** b22: what "Væk" means, whether it is in use now, and how long the house must be empty first. */
  _vaekHtml(dm) {
    const V = dm?.vaek; if (!V || typeof V !== "object") return "";
    const d = Number(V.forsinkelse_min ?? 30), opts = [0, 15, 30, 45, 60, 90, 120, 180];
    if (!opts.includes(d)) opts.push(d);
    const o = opts.sort((a, b) => a - b).map((m) => `<option value="${m}" ${m === d ? "selected" : ""}>${m ? (m < 60 ? `${m} min` : `${kr(m / 60, m % 60 ? 1 : 0)} t`) : "Med det samme"}</option>`).join("");
    return `<div class="dmvk ${V.aktiv ? "on" : ""}"><ha-icon icon="mdi:home-export-outline"></ha-icon><div><b>Når ingen er hjemme</b>
      <small>Kolonnen "Væk" bruges i stedet for niveauets valg, når ingen har været hjemme et stykke tid, og sparetilstand kører. Fx kan skærmen slukkes eller ventilationen skrues helt ned. Korte ture tæller ikke.</small>
      <small class="vkst">${esc(V.tekst || "")}</small>
      <label class="vkd"><span>Huset skal være tomt i</span><select class="dmsel" data-vkd="1" aria-label="Hvor længe huset skal være tomt">${o}</select></label></div></div>`;
  }
  /** b22 (forslag 8): "Start når det er billigst" on a machine row – button, settings and the planned start. */
  _machBtn(r) {
    const B = r?.billigst; if (!B || typeof B !== "object") return "";
    const on = this._mach === r.id, J = B.job;
    return `<button class="dmx dmb dmm ${J ? "act" : ""} ${on ? "open" : ""}" data-act="dm-mach" data-id="${esc(r.id)}" aria-expanded="${on}" aria-label="${esc(`Start ${r.navn || r.id} når strømmen er billigst${J ? `: ${J.tekst}` : ""}`)}" title="${esc(J ? J.tekst : "Start når det er billigst")}"><ha-icon icon="${J ? "mdi:timer-sand" : "mdi:clock-start"}"></ha-icon></button>`;
  }
  _machHtml(r) {
    const B = r.billigst || {}, nm = r.navn || r.id, d = Number(B.varighed_min) || 120, msg = this._machMsg?.id === r.id ? this._machMsg.t : "";
    const opts = [30, 45, 60, 90, 120, 150, 180, 240, 300, 360]; if (!opts.includes(d)) opts.push(d);
    const o = opts.sort((a, b) => a - b).map((m) => `<option value="${m}" ${m === d ? "selected" : ""}>${m < 60 ? `${m} min` : `${kr(m / 60, m % 60 ? 1 : 0)} t`}</option>`).join("");
    return `<div class="dmadv"><div class="lbl">Start når det er billigst – ${esc(nm)}</div>
      <p class="lead">Gør maskinen klar, og tryk start på den. Så slukker stikket, og det tændes igen, når strømmen er billigst. Maskinen går selv i gang, når strømmen kommer, og er færdig før det tidspunkt, du vælger.</p>
      <div class="lbl">Programmet tager ca.</div><select class="dmsel mchD" aria-label="Hvor længe programmet tager">${o}</select>
      <div class="lbl">Færdig senest kl.</div><input class="dmsel mchT" type="time" value="${esc(String(B.senest || "07:00").slice(0, 5))}" aria-label="Færdig senest">
      ${msg ? `<p class="lead warnl">${esc(msg)}</p>` : ""}
      <div class="le-b"><button class="btn pri" data-act="dm-mach-go" data-id="${esc(r.id)}"><ha-icon icon="mdi:clock-start"></ha-icon>Start når det er billigst</button><button class="btn" data-act="dm-mach" data-id="${esc(r.id)}">Luk</button></div></div>`;
  }
  _machJob(r) {
    const J = r.billigst?.job; if (!J) return "";
    return `<div class="dmjob"><ha-icon icon="${J.status === "koerer" ? "mdi:play-circle-outline" : "mdi:timer-sand"}"></ha-icon><span>${esc(J.tekst || "")}</span>
      ${J.status === "koerer" ? "" : `<button class="btn" data-act="dm-mach-now" data-id="${esc(r.id)}">Start nu</button>`}<button class="btn" data-act="dm-mach-x" data-id="${esc(r.id)}" title="Stikket forbliver slukket">Annullér</button></div>`;
  }
  _machGo(id) {
    const q = (c) => this.shadowRoot?.querySelector(c), d = Number(q(".mchD")?.value) || 120, t = q(".mchT")?.value || "07:00";
    const p = this._hass?.callService("sparetilstand", "start_billigst", { del: id, varighed_min: d, senest: t });
    Promise.resolve(p).then(() => { this._mach = null; this._machMsg = null; this._remx(); })
      .catch((err) => { this._machMsg = { id, t: err?.message || "Det lykkedes ikke at planlægge starten" }; this._remx(); });
  }
  _dmSelect(r, lv, an) {
    const c = this._dmCell(r, lv), acts = Array.isArray(r.handlinger) ? r.handlinger : [];
    const tone = ["ror_ikke", "normalt"].includes(c.v) ? "no" : ["taend"].includes(c.v) ? "on" : ["svagt", "trin_ned", "preset", "vaerdi", "bevaegelse"].includes(c.v) ? "mid" : "do";
    const opts = acts.map((x) => `<option value="${esc(x.id)}" ${x.id === c.v ? "selected" : ""}>${esc(x.navn || an[x.id] || x.id)}</option>`).join("")
      + (c.own ? `<option value="standard">↺ Standard</option>` : "");
    const tip = r.forklaring?.[c.v] ? ` title="${esc(r.forklaring[c.v])}"` : "";
    return `<label class="dmc ${tone}${c.own ? " own" : ""}" style="--lvc:${this._col(lv) || "var(--ra)"}"${tip}><select data-dm="${esc(r.id)}" data-lv="${esc(lv)}" aria-label="${esc(`${r.navn} på ${this._nm(lv)}`)}${c.own ? " (eget valg)" : ""}">${opts}</select>${c.own ? `<i class="dmo" title="Eget valg"></i>` : ""}</label>`;
  }
  /** Rows grouped for the table. 0.1.0b15 sends categories (kategorier + kategori per row, in the user's order);
   *  older versions group by the kind of part. */
  _dmGroups(dm) {
    const GR = { rum: "Lys i rummene", pynt: "Pynt og udendørslys", skaerm: "Skærm", varme: "Varmepumper", ventilation: "Ventilation", stik: "Standby-stik", udsugning: "Udsugning", udelys: "Udelys", egne: "Egne enheder" };
    const rows = dm.raekker.filter((x) => x && x.id);
    if (Array.isArray(dm.kategorier) && dm.kategorier.length) {
      const groups = dm.kategorier.filter((k) => k && k.id).map((k) => ({ g: String(k.id), name: k.navn || k.id, rows: [] }));
      for (const r of rows) { let G = groups.find((x) => x.g === r.kategori) || groups.find((x) => x.g === "andet"); if (!G) groups.push(G = { g: "andet", name: "Andet", rows: [] }); G.rows.push(r); }
      return { cats: true, groups };
    }
    const groups = []; for (const r of rows) { const g = r.gruppe || "egne"; let G = groups.find((x) => x.g === g); if (!G) groups.push(G = { g, name: GR[g] || g, rows: [] }); G.rows.push(r); }
    return { cats: false, groups };
  }
  _foldSet() {
    if (!this._fold) { this._fold = new Set(); try { const v = JSON.parse(localStorage.getItem("shc-power-save-fold") || "[]"); if (Array.isArray(v)) v.forEach((x) => this._fold.add(String(x))); } catch (e) { /* private mode */ } }
    return this._fold;
  }
  _foldToggle(k) {
    const f = this._foldSet(); f.has(k) ? f.delete(k) : f.add(k);
    try { localStorage.setItem("shc-power-save-fold", JSON.stringify([...f])); } catch (e) { /* private mode */ }
    this._remx();
  }
  _dmGroupHead(G, table) {
    const folded = this._foldSet().has(G.g);
    const btn = `<button class="dmgf" data-act="dm-fold" data-k="${esc(G.g)}" aria-expanded="${!folded}"><ha-icon icon="mdi:chevron-${folded ? "right" : "down"}"></ha-icon><span>${esc(G.name)}</span><small>${G.rows.length}</small></button>`;
    return table ? `<div class="dmg" role="row"><span role="rowheader">${btn}</span></div>` : `<div class="dmg">${btn}</div>`;
  }
  _dmHtml(dm) {
    const lvs = (dm.niveauer || []).map((x) => x.id).filter(Boolean), an = dm.handling_navne || {};
    const { cats, groups } = this._dmGroups(dm);
    if (cats && this._arr) return this._arrHtml(dm, groups);
    const shown = groups.filter((G) => G.rows.length), open = (G) => !this._foldSet().has(G.g);
    const vk = !!dm.vaek, nc = lvs.length + (vk ? 1 : 0);
    const extra = (r, wrap) => `${r.billigst?.job ? wrap(this._machJob(r)) : ""}${this._mach === r.id && r.billigst && !r.billigst.job ? wrap(this._machHtml(r)) : ""}`;
    const head = (r) => `<span class="dmn"><ha-icon icon="${esc(r.ikon || "mdi:power-plug-outline")}"></ha-icon><span>${esc(r.navn || r.id)}</span>${this._helpBtn(r)}${this._machBtn(r)}${this._advBell(r)}${r.kan_fjernes ? `<button class="dmx ${this._rm === r.id ? "sure" : ""}" data-act="dm-rm" data-id="${esc(r.id)}" aria-label="${esc(`Fjern ${r.navn || r.id}`)}">${this._rm === r.id ? "Fjern?" : `<ha-icon icon="mdi:close"></ha-icon>`}</button>` : ""}</span>`;
    const cur = vk && this._mxLv === VAEK ? VAEK : lvs.includes(this._mxLv) ? this._mxLv : lvs.includes(this._levels().shown) ? this._levels().shown : lvs[0];
    const table = `<div class="dmt" role="table" style="--n:${nc}"><div class="dmr dmh" role="row"><span role="columnheader">Enhed</span>${lvs.map((lv) => `<span role="columnheader"><i style="background:${this._col(lv) || "var(--m)"}"></i>${esc(this._nm(lv))}</span>`).join("")}${vk ? `<span role="columnheader" title="Når ingen er hjemme"><ha-icon class="vkh" icon="mdi:home-export-outline"></ha-icon>Væk</span>` : ""}</div>
      ${shown.map((G) => `${this._dmGroupHead(G, true)}${open(G) ? G.rows.map((r) => `<div class="dmr" role="row">${head(r)}${lvs.map((lv) => this._dmSelect(r, lv, an)).join("")}${vk ? this._dmVaek(r, an) : ""}</div>${extra(r, (h) => `<div class="dmr" role="row"><div class="dmaw">${h}</div></div>`)}${this._adv === r.id ? `<div class="dmr" role="row"><div class="dmaw">${this._advHtml(r)}</div></div>` : ""}${this._help === r.id ? `<div class="dmr" role="row"><div class="dmaw">${this._helpHtml(r)}</div></div>` : ""}`).join("") : ""}`).join("")}</div>`;
    const perLevel = `<div class="dml"><div class="seg dmlv ${nc > 4 ? "many" : ""}" role="radiogroup" aria-label="Niveau" style="--n:${nc}">${lvs.map((lv) => `<button class="sg ${lv === cur ? "on" : ""}" role="radio" aria-checked="${lv === cur}" data-act="dm-lv" data-lv="${esc(lv)}" style="--ra:${this._col(lv) || "var(--ra)"}"><b>${esc(this._nm(lv))}</b></button>`).join("")}${vk ? `<button class="sg ${cur === VAEK ? "on" : ""}" role="radio" aria-checked="${cur === VAEK}" data-act="dm-lv" data-lv="${VAEK}" title="Når ingen er hjemme"><b>Væk</b></button>` : ""}</div>
      ${shown.map((G) => `${this._dmGroupHead(G, false)}${open(G) ? G.rows.map((r) => `<div class="dmr1">${head(r)}${cur === VAEK ? this._dmVaek(r, an) : this._dmSelect(r, cur, an)}${extra(r, (h) => `<div class="dmaw">${h}</div>`)}${this._adv === r.id ? `<div class="dmaw">${this._advHtml(r)}</div>` : ""}${this._help === r.id ? `<div class="dmaw">${this._helpHtml(r)}</div>` : ""}</div>`).join("") : ""}`).join("")}</div>`;
    return `<p class="lead">Vælg for hver enhed, hvad den gør på hvert niveau. <i class="dmo in"></i> = dit eget valg (vælg "↺ Standard" for at nulstille).</p>
      ${this._howHtml(dm)}
      ${this._vaekHtml(dm)}
      ${cats ? `<div class="dmtb"><button class="btn" data-act="dm-arr"><ha-icon icon="mdi:sort"></ha-icon>Ordne og kategorier</button></div>` : ""}
      <div class="dmw">${table}</div>${perLevel}
      <div id="dmAdd">${this._addHtml(dm)}</div>`;
  }
  /** 0.1.0b15 "Ordne og kategorier": move devices up/down, put them in a category, make/rename/move/delete categories.
   *  Only how the table is shown – the choices stay per device. Buttons (no dragging), big enough for a phone. */
  _arrHtml(dm, groups) {
    const K = this._kEdit || {}, cats = groups.map((G) => ({ id: G.g, n: G.name }));
    const ib = (act, icon, label, data, dis) => `<button class="dmx dmab" data-act="${act}" ${data} ${dis ? "disabled" : ""} aria-label="${esc(label)}" title="${esc(label)}"><ha-icon icon="${icon}"></ha-icon></button>`;
    const sug = (r) => cats.find((c) => c.id === r.kategori_forslag)?.n || "Andet";
    const body = groups.map((G, gi) => {
      const kd = `data-k="${esc(G.g)}"`, ren = K.ren === G.g;
      const tools = ren ? `<input id="kRen" class="dmsel" maxlength="40" value="${esc(K.v ?? G.name)}" aria-label="Nyt navn"><button class="btn pri" data-act="dm-kren-save" ${kd}>Gem</button><button class="btn" data-act="dm-kren-cancel">Annullér</button>`
        : `<b class="dmkn">${esc(G.name)}</b><small>${G.rows.length}</small><span class="dmk-b">${ib("dm-kup", "mdi:arrow-up", `Flyt ${G.name} op`, kd, gi === 0)}${ib("dm-kdn", "mdi:arrow-down", `Flyt ${G.name} ned`, kd, gi === groups.length - 1)}${ib("dm-kren", "mdi:pencil-outline", `Omdøb ${G.name}`, kd)}<button class="dmx dmab ${this._kdel === G.g ? "sure" : ""}" data-act="dm-kdel" ${kd} aria-label="${esc(`Slet ${G.name}`)}" title="${esc(`Slet ${G.name}`)}">${this._kdel === G.g ? "Slet?" : `<ha-icon icon="mdi:trash-can-outline"></ha-icon>`}</button></span>`;
      const rows = G.rows.map((r, i) => `<div class="dmar"><span class="dmn"><ha-icon icon="${esc(r.ikon || "mdi:power-plug-outline")}"></ha-icon><span>${esc(r.navn || r.id)}</span></span>
        <select class="dmsel dmks" data-dmk="${esc(r.id)}" aria-label="${esc(`Kategori for ${r.navn || r.id}`)}">${cats.map((c) => `<option value="${esc(c.id)}" ${c.id === r.kategori ? "selected" : ""}>${esc(c.n)}</option>`).join("")}${r.kategori_egen ? `<option value="">↺ Foreslået: ${esc(sug(r))}</option>` : ""}</select>
        <span class="dmk-b">${ib("dm-up", "mdi:arrow-up", `Flyt ${r.navn || r.id} op`, `data-id="${esc(r.id)}"`, i === 0)}${ib("dm-dn", "mdi:arrow-down", `Flyt ${r.navn || r.id} ned`, `data-id="${esc(r.id)}"`, i === G.rows.length - 1)}</span></div>`).join("");
      return `<div class="dmk"><div class="dmkh">${tools}</div>${rows || `<p class="lead">Ingen enheder endnu – vælg kategorien på en enhed.</p>`}</div>`;
    }).join("");
    const add = K.add ? `<div class="dmkadd"><input id="kNew" class="dmsel" maxlength="40" placeholder="Fx Hvidevarer" value="${esc(K.v || "")}" aria-label="Navn på den nye kategori"><button class="btn pri" data-act="dm-knew-save"><ha-icon icon="mdi:check"></ha-icon>Opret</button><button class="btn" data-act="dm-knew-cancel">Annullér</button></div>`
      : `<button class="btn" data-act="dm-knew"><ha-icon icon="mdi:folder-plus-outline"></ha-icon>Ny kategori</button>`;
    return `<p class="lead">Ordne enhederne: flyt dem op og ned, læg dem i en kategori, og lav dine egne kategorier. Det ændrer kun, hvordan tabellen vises – valgene på niveauerne står stadig på hver enhed.</p>
      <div class="dmtb"><button class="btn pri" data-act="dm-arr"><ha-icon icon="mdi:check"></ha-icon>Færdig</button></div>
      ${this._kMsg ? `<p class="lead warnl">${esc(this._kMsg)}</p>` : ""}
      <div class="dmkl">${body}</div><div class="le-b">${add}</div>`;
  }
  async _kCall(service, data) {
    this._kMsg = null;
    try { await this._call("sparetilstand", service, data); }
    catch (err) { this._kMsg = `Det lykkedes ikke: ${err?.message || err}`; }
    this._remx();
  }
  /** 0.1.0b15: (i) on every row the integration explains (forklaring per choice). */
  _helpBtn(r) {
    if (!r?.forklaring || typeof r.forklaring !== "object" || !Object.keys(r.forklaring).length) return "";
    const on = this._help === r.id;
    return `<button class="dmx dmi ${on ? "open" : ""}" data-act="dm-help" data-id="${esc(r.id)}" aria-expanded="${on}" aria-label="${esc(`Hvad valgene gør for ${r.navn || r.id}`)}" title="Hvad valgene gør"><ha-icon icon="mdi:information-outline"></ha-icon></button>`;
  }
  _powerSensors(first) {
    const out = Object.entries(this._hass?.states || {}).filter(([id, x]) => id.startsWith("sensor.") && (x?.attributes?.device_class === "power" || /^W$|^kW$/.test(String(x?.attributes?.unit_of_measurement || ""))))
      .map(([id, x]) => ({ id, n: x?.attributes?.friendly_name || id }));
    const key = String(first || "").split(".")[1]?.split("_").slice(0, 2).join("_") || "";
    return out.sort((a, b) => (key && b.id.includes(key)) - (key && a.id.includes(key)) || a.n.localeCompare(b.n, "da"));
  }
  _meterSelect(id, cur, ent, auto) {
    const list = this._powerSensors(ent); if (cur && !list.some((x) => x.id === cur)) list.unshift({ id: cur, n: cur });
    return `<select id="${id}" class="dmsel" aria-label="Måler">${auto ? `<option value="*" ${cur === "*" ? "selected" : ""}>Find selv</option>` : ""}<option value="" ${cur === "" ? "selected" : ""}>Ingen måler</option>${list.map((x) => `<option value="${esc(x.id)}" ${x.id === cur ? "selected" : ""}>${esc(x.n)}</option>`).join("")}</select>`;
  }
  _helpHtml(r) {
    const an = this._pa().del_matrix?.handling_navne || {}, acts = Array.isArray(r.handlinger) ? r.handlinger : [];
    const list = acts.filter((a) => r.forklaring?.[a.id]).map((a) => `<dt>${esc(a.navn || an[a.id] || a.id)}</dt><dd>${esc(r.forklaring[a.id])}</dd>`).join("");
    const V = r.vagt, msg = this._helpMsg?.id === r.id ? this._helpMsg.t : "";
    const num = (id, v, lab, ph) => `<label class="dmf"><span>${esc(lab)}</span><input id="${id}" type="number" inputmode="decimal" min="0" step="any" value="${v ?? ""}" placeholder="${esc(ph || "")}"></label>`;
    const edit = V ? `<div class="lbl">Måler og grænser</div>
      <p class="lead">Med en måler slukkes den først, når den ikke bruges. «Højst slukket» er til køleskab og fryser: så tændes den et stykke tid og slukkes igen. «Ingen grænse» betyder, at den er slukket hele perioden og først tændes, når prisen er under grænsen igen.</p>
      ${this._meterSelect("hvM", V.maaler || "", r.entity_id, false)}
      <div class="dmfs">${num("hvW", V.under_watt, "Under (W)", "5")}${num("hvR", V.hvile_min, "Stille i (min)", "1")}${this._maxOffSelect(V.max_slukket_min)}${num("hvO", V.taendt_min, "Tændt i (min)", "30")}</div>${"temp_maaler" in V ? this._tempEdit(V) : ""}
      <div class="le-b"><button class="btn pri" data-act="dm-help-save" data-id="${esc(r.id)}"><ha-icon icon="mdi:check"></ha-icon>Gem</button></div>` : "";
    return `<div class="dmadv dmhelp"><div class="lbl">Hvad valgene gør – ${esc(r.navn || r.id)}</div><dl class="dml2">${list}</dl>
      ${r.info ? `<p class="lead">${esc(r.info)}</p>` : ""}${edit}${this._prepEdit(r)}${msg ? `<p class="lead">${esc(msg)}</p>` : ""}
      <div class="le-b"><button class="btn" data-act="dm-help" data-id="${esc(r.id)}">Luk</button></div></div>`;
  }
  /** b27: "Forbered før perioden" – minutes before the start (Fra = off), what, and how much. */
  _prepEdit(r) {
    const F = r?.forbered; if (!F || !Array.isArray(F.valg) || !F.valg.length) return "";
    const mins = [0, ...(F.minutter || [15, 30, 45, 60, 90, 120])]; if (F.min && !mins.includes(F.min)) mins.push(F.min);
    const lab = (m) => (m ? (m < 60 ? `${m} min før` : `${String(m / 60).replace(".", ",")} t før`) : "Fra");
    const step = F.enhed === "trin", deg = F.enhed === "°C", needV = step || deg;
    const v = F.vaerdi ?? (step ? 3 : 1);
    return `<div class="lbl">Forbered før perioden</div>
      <p class="lead">Giv den et forspring i de billige minutter lige før en dyr periode, så den kan være slukket længere. ${deg ? "Et køleskab eller en fryser køles lidt ekstra, en varmepumpe varmer lidt mere." : step ? "Ventilationen kører et trin højere." : "Den holdes tændt lige før."} Det sker kun, når prisen er lav lige før, og når den faktisk bliver slukket i perioden. Bagefter sættes den tilbage, som den var før. Ændrer nogen den selv imens, får den lov at blive.</p>
      ${F.nu ? `<p class="lead"><b>${esc(F.nu)}</b></p>` : ""}
      <div class="dmfs"><label class="dmf"><span>Hvornår</span><select id="pfM" class="dmsel" aria-label="Hvor længe før perioden">${mins.sort((a, b) => a - b).map((m) => `<option value="${m}" ${m === (F.min || 0) ? "selected" : ""}>${lab(m)}</option>`).join("")}</select></label>
      ${F.valg.length > 1 ? `<label class="dmf"><span>Hvad</span><select id="pfA" class="dmsel" aria-label="Hvad">${F.valg.map((x) => `<option value="${esc(x.id)}" ${x.id === F.maal ? "selected" : ""}>${esc(x.navn)}</option>`).join("")}</select></label>` : `<input id="pfA" type="hidden" value="${esc(F.valg[0].id)}">`}
      ${needV ? `<label class="dmf"><span>${step ? "Trin" : "Grader"}</span><input id="pfV" type="number" inputmode="decimal" min="${step ? 1 : 0.5}" max="${step ? 10 : 5}" step="${step ? 1 : 0.5}" value="${esc(String(v))}"></label>` : ""}</div>
      <div class="le-b"><button class="btn pri" data-act="dm-prep-save" data-id="${esc(r.id)}"><ha-icon icon="mdi:check"></ha-icon>Gem</button></div>`;
  }
  async _prepSave(id) {
    const g = (k) => this.shadowRoot.getElementById(k)?.value ?? "";
    const data = { del: id, minutter: Number(g("pfM")) || 0 };
    if (data.minutter) { data.maal = g("pfA"); const v = String(g("pfV")).trim().replace(",", "."); if (v !== "") data.vaerdi = Number(v); }
    if (data.vaerdi !== undefined && !Number.isFinite(data.vaerdi)) { this._helpMsg = { id, t: "Skriv et tal." }; this._remx(); return; }
    try { await this._call("sparetilstand", "set_forbered", data); this._helpMsg = { id, t: data.minutter ? "Gemt." : "Slået fra." }; }
    catch (err) { this._helpMsg = { id, t: `Det lykkedes ikke: ${err?.message || err}` }; }
    this._remx();
  }
  /** b21: "Højst slukket" as a clear choice – "Ingen grænse" (0, the default) or 0,5–12 hours in half-hour steps (sent as minutes). */
  _maxOffSelect(cur) {
    const m = Number(cur) > 0 ? Number(cur) : 0, opts = [0]; for (let x = 30; x <= 720; x += 30) opts.push(x); if (m && !opts.includes(m)) opts.push(m);
    const lab = (x) => (x ? `${String(x / 60).replace(".", ",")} t` : "Ingen grænse");
    return `<label class="dmf"><span>Højst slukket</span><select id="hvX" class="dmsel" aria-label="Højst slukket">${opts.sort((a, b) => a - b).map((x) => `<option value="${x}" ${x === m ? "selected" : ""}>${lab(x)}</option>`).join("")}</select></label>`;
  }
  /** b20 (forslag 4): fridge/freezer by temperature – a sensor inside it and the limit. */
  _tempEdit(V) {
    const list = Object.entries(this._hass?.states || {}).filter(([id, x]) => id.startsWith("sensor.") && (x?.attributes?.device_class === "temperature" || /°C/.test(String(x?.attributes?.unit_of_measurement || ""))))
      .map(([id, x]) => ({ id, n: x?.attributes?.friendly_name || id })).sort((a, b) => a.n.localeCompare(b.n, "da"));
    const cur = V.temp_maaler || ""; if (cur && !list.some((x) => x.id === cur)) list.unshift({ id: cur, n: cur });
    const std = String(V.temp_standard ?? 8).replace(".", ","), nowT = V.temp_nu != null ? ` Den viser ${String(V.temp_nu).replace(".", ",")} °C nu.` : "";
    return `<div class="lbl">Køleskab eller fryser: temperatur</div>
      <p class="lead">Vælg en føler inde i den. Bliver den varmere end grænsen, tændes den med det samme og holdes tændt, til den er ${esc(String(V.temp_margen ?? 2).replace(".", ","))} grader koldere igen. Kan føleren ikke læses, tændes den også.${esc(nowT)}</p>
      <select id="hvT" class="dmsel" aria-label="Temperaturmåler"><option value="" ${cur === "" ? "selected" : ""}>Ingen temperaturmåler</option>${list.map((x) => `<option value="${esc(x.id)}" ${x.id === cur ? "selected" : ""}>${esc(x.n)}</option>`).join("")}</select>
      <div class="dmfs"><label class="dmf"><span>Grænse (°C)</span><input id="hvG" type="number" inputmode="decimal" step="0.5" value="${V.temp_graense ?? ""}" placeholder="${esc(std)}"></label></div>`;
  }
  async _helpSave(id) {
    const g = (k) => this.shadowRoot.getElementById(k)?.value ?? "", n = (k) => { const v = String(g(k)).trim().replace(",", "."); return v === "" ? "" : Number(v); };
    const data = { del: id, maaler: g("hvM"), under_watt: n("hvW"), hvile_min: n("hvR"), max_slukket_min: Number(g("hvX")) || 0, taendt_min: n("hvO") };
    if (this.shadowRoot.getElementById("hvT")) { data.temp_maaler = g("hvT"); data.temp_graense = data.temp_maaler ? n("hvG") : ""; }
    if (Object.values(data).some((v) => typeof v === "number" && !Number.isFinite(v))) { this._helpMsg = { id, t: "Skriv tal i felterne." }; this._remx(); return; }
    try { await this._call("sparetilstand", "ret_enhed", data); this._helpMsg = { id, t: "Gemt." }; }
    catch (err) { this._helpMsg = { id, t: `Det lykkedes ikke: ${err?.message || err}` }; }
    this._remx();
  }
  /** 0.1.0b15 "Sådan virker det": the common rules, written by the integration. */
  _howHtml(dm) {
    const H = Array.isArray(dm?.hjaelp) ? dm.hjaelp.filter((h) => h && h.titel) : [];
    if (!H.length) return "";
    const on = !!this._howOpen; // kept in the card (a <details> would close each time the table is drawn again)
    return `<div class="dmhow"><button class="dmhs" data-act="dm-how" aria-expanded="${on}"><ha-icon icon="mdi:help-circle-outline"></ha-icon><span>Sådan virker det</span><ha-icon class="chev" icon="mdi:chevron-${on ? "up" : "down"}"></ha-icon></button>${on ? `<dl class="dml2">${H.map((h) => `<dt>${esc(h.titel)}</dt><dd>${esc(h.tekst || "")}</dd>`).join("")}</dl>` : ""}</div>`;
  }
  /** b11 "Sluk med bekræft": a bell on rows that can ask first (only when the integration sends `advarsel`). Shown when
   *  a level uses it or a speaker is set; tinted while a question is open. */
  _advBell(r) {
    const A = r?.advarsel; if (!A || typeof A !== "object") return "";
    const used = Object.values(r.celler || {}).includes("sluk_bekraeft") || [...this._cellPend.entries()].some(([k, p]) => k.startsWith(`${r.id}|`) && p.v === "sluk_bekraeft");
    if (!used && !A.hoejttaler && this._adv !== r.id) return "";
    const st = advStatus(A), on = this._adv === r.id;
    return `<button class="dmx dmb ${A.status ? "act" : ""} ${on ? "open" : ""}" data-act="dm-adv" data-id="${esc(r.id)}" aria-expanded="${on}" aria-label="${esc(`Sluk med bekræft for ${r.navn || r.id}${st ? `: ${st}` : ""}`)}" title="${esc(st || "Sluk med bekræft")}"><ha-icon icon="${A.status === "spurgt" ? "mdi:bell-ring" : "mdi:bell-outline"}"></ha-icon></button>`;
  }
  _advHtml(r) {
    const A = r.advarsel || {}, q = this._pa().del_matrix?.advarsel_stille || { fra: 21, til: 7 }, nm = r.navn || r.id;
    const used = Object.values(r.celler || {}).includes("sluk_bekraeft");
    const spk = Object.entries(this._hass?.states || {}).filter(([id]) => id.startsWith("media_player."))
      .map(([id, x]) => ({ id, n: x?.attributes?.friendly_name || id })).sort((x, y) => x.n.localeCompare(y.n, "da"));
    if (A.hoejttaler && !spk.some((x) => x.id === A.hoejttaler)) spk.unshift({ id: A.hoejttaler, n: A.hoejttaler });
    const st = advStatus(A), msg = this._advMsg?.id === r.id ? this._advMsg.t : "";
    return `<div class="dmadv"><div class="lbl">Sluk med bekræft – ${esc(nm)}</div>
      <p class="lead">Er den i gang, når der skal spares, spørger telefonen og skærmen på væggen, om den skal slukkes (Sluk nu / 30 min mere / Lad den køre). "30 min mere" spørger igen om en halv time. "Lad den køre" spørger ikke igen, før den har været slukket og tændt igen. Står den bare tændt, slukkes den med det samme.</p>
      ${used ? "" : `<p class="lead warnl">Vælg "Sluk med bekræft" i tabellen på de niveauer, hvor den skal spørge først.</p>`}
      ${st ? `<p class="lead"><b>Nu:</b> ${esc(st)}</p>` : ""}
      <div class="lbl">Højttaler i rummet (valgfri)</div>
      <select class="dmsel advS" aria-label="Højttaler"><option value="">Ingen højttaler</option>${spk.map((x) => `<option value="${esc(x.id)}" ${x.id === A.hoejttaler ? "selected" : ""}>${esc(x.n)}</option>`).join("")}</select>
      <div class="lbl">Det siges i højttaleren</div>
      <input class="advT" maxlength="200" value="${esc(A.tekst || "")}" placeholder="${esc(`Strømmen er dyr lige nu. Sluk gerne ${nm}, når du er færdig.`)}" aria-label="Tekst i højttaleren (tom = standard)">
      <p class="lead">Stille tid ${esc(String(q.fra))}–${esc(String(q.til))}: intet i højttaleren, kun besked på telefonen.</p>
      <div class="le-b"><button class="btn pri" data-act="dm-adv-save" data-id="${esc(r.id)}"><ha-icon icon="mdi:check"></ha-icon>Gem</button><button class="btn" data-act="dm-adv-test" data-id="${esc(r.id)}"><ha-icon icon="mdi:bullhorn-outline"></ha-icon>Prøv beskeden</button><button class="btn" data-act="dm-adv" data-id="${esc(r.id)}">Luk</button></div>
      ${msg ? `<p class="lead">${esc(msg)}</p>` : ""}</div>`;
  }
  async _advAct(el, test) {
    const id = el.dataset.id, box = el.closest(".dmadv");
    const data = { del: id, hoejttaler: box?.querySelector(".advS")?.value || "", tekst: String(box?.querySelector(".advT")?.value || "").trim() };
    try {
      await this._call("sparetilstand", "set_advarsel", data);
      if (test) await this._call("sparetilstand", "proev_advarsel", { del: id });
      this._advMsg = { id, t: test ? (data.hoejttaler ? "Prøven er sendt til telefonen og højttaleren." : "Prøven er sendt til telefonen.") : "Gemt." };
    } catch (err) { this._advMsg = { id, t: `Det lykkedes ikke: ${err?.message || err}` }; }
    this._remx();
  }
  /** "+ Tilføj enhed": a small search over the entities the integration accepts (kan_tilfoejes), then a value when needed. */
  _addHtml(dm) {
    const A = this._add;
    if (!A) return `<button class="btn dmadd" data-act="dm-add"><ha-icon icon="mdi:plus"></ha-icon>Tilføj enhed</button>`;
    if (!A.id) return `<div class="dma"><div class="lbl">Tilføj enhed</div><input id="dmQ" type="search" placeholder="Søg efter navn eller id" value="${esc(A.q || "")}" aria-label="Søg efter en enhed" autocomplete="off">
      <div id="dmRes" class="dmres">${this._addResults(dm, A.q || "")}</div><div class="le-b"><button class="btn" data-act="dm-add-cancel">Annullér</button></div></div>`;
    const st = this._s(A.id), d = A.id.split(".")[0], fn = st?.attributes?.friendly_name || A.id;
    let val = "";
    if (["select", "input_select"].includes(d)) val = `<div class="lbl">Mens der spares</div><select id="dmV" class="dmsel">${(st?.attributes?.options || []).map((o) => `<option ${o === A.v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
    else if (["number", "input_number"].includes(d)) val = `<div class="lbl">Mens der spares</div><input id="dmV" type="number" step="${esc(st?.attributes?.step ?? "any")}" min="${esc(st?.attributes?.min ?? "")}" max="${esc(st?.attributes?.max ?? "")}" value="${esc(A.v ?? st?.state ?? "")}" aria-label="Værdi mens der spares">`;
    else if (d === "climate") val = `<div class="lbl">Mens der spares</div><input id="dmV" type="number" step="0.5" placeholder="Tom = slukket" value="${esc(A.v ?? "")}" aria-label="Temperatur mens der spares (tom = slukket)"><p class="lead">Skriv en temperatur, eller lad feltet stå tomt for at slukke den.</p>`;
    const guard = ["switch", "input_boolean", "light", "fan"].includes(d) && Array.isArray(dm?.kategorier) ? `<div class="lbl">Måler (valgfri)</div>${this._meterSelect("dmM", A.m ?? "*", A.id, true)}
      <p class="lead">Med en måler slukkes den først, når den ikke bruges (fx en opvaskemaskine midt i et program). «Find selv» bruger målingen på samme enhed, hvis der er en.</p>
      <div class="dmfs"><label class="dmf"><span>Under (W)</span><input id="dmW" type="number" inputmode="decimal" min="0" step="any" placeholder="Standby-grænsen"></label><label class="dmf"><span>Højst slukket (min)</span><input id="dmX" type="number" inputmode="decimal" min="0" step="any" placeholder="Ingen grænse"></label></div>` : "";
    return `<div class="dma"><div class="lbl">Tilføj enhed</div><div class="dmpick"><b>${esc(fn)}</b><small>${esc(A.id)}</small></div>
      <div class="lbl">Navn</div><input id="dmN" maxlength="40" value="${esc(A.n ?? fn)}" aria-label="Navn">${val}${guard}
      <p class="lead">Den spares på alle niveauer – det kan ændres i tabellen bagefter.</p>
      <div class="le-b"><button class="btn pri" data-act="dm-add-save"><ha-icon icon="mdi:check"></ha-icon>Tilføj</button><button class="btn" data-act="dm-add-cancel">Annullér</button></div>${A.err ? `<p class="lead warnl">${esc(A.err)}</p>` : ""}</div>`;
  }
  _addResults(dm, q) {
    const ok = dm?.kan_tilfoejes || {}, doms = Array.isArray(ok.domains) ? ok.domains : [], bad = Array.isArray(ok.forbudte) ? ok.forbudte : [];
    const have = new Set((dm?.raekker || []).flatMap((r) => [r.entity_id, r.dele_id, String(r.id).split(":")[1]]).filter(Boolean));
    const t = q.trim().toLowerCase(); if (t.length < 2) return `<p class="lead">Skriv mindst to bogstaver.</p>`;
    const hits = Object.values(this._hass?.states || {}).filter((st) => {
      const id = st.entity_id, d = id.split(".")[0];
      return (!doms.length || doms.includes(d)) && !bad.includes(d) && !bad.includes(id) && !have.has(id) && !/^(sensor|binary_sensor)\.sparetilstand|^(switch|select|number|text)\.sparetilstand/.test(id)
        && (id.toLowerCase().includes(t) || String(st.attributes?.friendly_name || "").toLowerCase().includes(t));
    }).sort((x, y) => (doms.indexOf(x.entity_id.split(".")[0]) - doms.indexOf(y.entity_id.split(".")[0])) || x.entity_id.localeCompare(y.entity_id)).slice(0, 8);
    return hits.length ? hits.map((st) => `<button class="dmhit" data-act="dm-pick" data-id="${esc(st.entity_id)}"><b>${esc(st.attributes?.friendly_name || st.entity_id)}</b><small>${esc(st.entity_id)}</small></button>`).join("") : `<p class="lead">Ingen enheder der kan tilføjes.</p>`;
  }
  async _addSave() {
    const A = this._add; if (!A?.id) return;
    const n = String(this.shadowRoot.getElementById("dmN")?.value || "").trim(), vEl = this.shadowRoot.getElementById("dmV");
    const d = A.id.split(".")[0], data = { entity_id: A.id };
    if (n) data.navn = n.slice(0, 40);
    if (vEl) {
      const raw = String(vEl.value ?? "").trim();
      if (["number", "input_number", "climate"].includes(d)) { if (raw !== "") { const x = Number(raw.replace(",", ".")); if (!Number.isFinite(x)) { A.err = "Skriv et tal."; this._remx(); return; } data.vaerdi = x; } else if (d !== "climate") { A.err = "Skriv den værdi, den skal have."; this._remx(); return; } }
      else if (raw) data.vaerdi = raw;
    }
    const mEl = this.shadowRoot.getElementById("dmM");
    if (mEl && mEl.value !== "*") data.maaler = mEl.value;
    for (const [k, f] of [["dmW", "under_watt"], ["dmX", "max_slukket_min"]]) { const raw = String(this.shadowRoot.getElementById(k)?.value ?? "").trim().replace(",", "."); if (raw !== "") { const x = Number(raw); if (!Number.isFinite(x) || x < 0) { A.err = "Skriv tal i felterne."; this._remx(); return; } data[f] = x; } }
    try { await this._call("sparetilstand", "tilfoej_enhed", data); this._add = null; }
    catch (err) { A.err = `Kunne ikke tilføjes: ${err?.message || err}`; }
    this._remx();
  }
  /** Draws "Tilpas niveauer" again now (it is held still while something is typed in it). */
  _remx() { this._sig.delete("matrix"); this._update(); }
  _renSave() {
    const r = this._ren; if (!r) return;
    const v = String(this.shadowRoot.getElementById("renIn")?.value ?? r.v).trim().slice(0, 40);
    if (v && v !== this._nm(r.id)) this._call("sparetilstand", "set_niveauer", { navne: { [r.id]: v } });
    this._ren = null; this._autoCache = null; this._update();
  }
  _numVal(id) {
    const p = this._num.get(id), st = num(this._s(id)?.state);
    if (p != null && (st === p.v && !p.sending || Date.now() - p.t > 10000)) this._num.delete(id);
    return this._num.has(id) ? this._num.get(id).v : st;
  }
  _settings() {
    const auto = !!this._autoOpt(), inAuto = new Set(auto ? [...this._ladder().slice(1).map((x) => x.entity), this._autoIds().hold].filter(Boolean) : []); // shown under Automatik
    return `<div class="sts">${(this._cfg.settings || []).map((x) => {
      const id = typeof x === "string" ? x : x.entity, s = this._s(id); if (!s || inAuto.has(id)) return "";
      const a = s.attributes || {}, v = this._numVal(id), step = num(a.step) || 1, dec = step < 1 ? (String(step).split(".")[1] || "").length : 0;
      const name = (typeof x === "object" && x.name) || a.friendly_name || id;
      return `<div class="st-r"><div class="st-n"><b>${esc(name)}</b>${typeof x === "object" && x.info ? `<small>${esc(x.info)}</small>` : ""}</div>
        <div class="st-c"><button class="stp" data-act="step" data-entity="${esc(id)}" data-dir="-1" aria-label="${esc(name)} ned" ${v != null && v <= num(a.min) ? "disabled" : ""}><ha-icon icon="mdi:minus"></ha-icon></button>
        <span class="st-v">${v == null ? "–" : esc(v.toLocaleString("da-DK", { minimumFractionDigits: dec, maximumFractionDigits: dec }))}<em>${esc(a.unit_of_measurement || "")}</em></span>
        <button class="stp" data-act="step" data-entity="${esc(id)}" data-dir="1" aria-label="${esc(name)} op" ${v != null && v >= num(a.max) ? "disabled" : ""}><ha-icon icon="mdi:plus"></ha-icon></button></div></div>`;
    }).join("")}</div>`;
  }
  // --- b24: suggestions (new devices, own section for high standby, level limits) --------------------------------
  _sug() { const f = this._extra("forslag_nye"); return f && typeof f === "object" && !Array.isArray(f) ? f : null; }
  _sugSub() {
    const f = this._sug(); if (!f) return "";
    const n = (f.enheder || []).length + (f.standby || []).length;
    return n ? `${n} ${n === 1 ? "forslag" : "forslag"} til flere enheder` : "Flere enheder og bedre grænser";
  }
  _sugRow(x) {
    const id = esc(x.entity_id), busy = this._sgBusy === x.entity_id;
    const safe = x.forsigtig ? `<small class="sg-s"><ha-icon icon="mdi:shield-check-outline"></ha-icon>Slukkes aldrig, mens den bruges</small>` : "";
    return `<div class="sg-r"><div class="pm"><b>${esc(x.navn || x.entity_id)}</b><small>${esc(x.tekst || "")}</small>
      <small class="sg-m"><span class="chip info">${esc(x.kategori_navn || "Andet")}</span>Anbefaling: <b>${esc(x.handling_tekst || "")}</b></small>${safe}</div>
      <div class="sg-k"><b>${psKr0(x.kr_aar)} kr</b><small>om året</small></div>
      <div class="le-b sg-b"><button class="btn sm pri" data-act="sg-add" data-id="${id}" ${busy ? "disabled" : ""}><ha-icon icon="mdi:plus"></ha-icon>Tilføj</button><button class="btn sm" data-act="sg-no" data-id="${id}" ${busy ? "disabled" : ""}>Afvis</button></div></div>`;
  }
  _sugHtml() {
    const f = this._sug(); if (!f) return "";
    const dev = Array.isArray(f.enheder) ? f.enheder.filter((x) => x && x.entity_id) : [];
    const sb = Array.isArray(f.standby) ? f.standby.filter((x) => x && x.entity_id) : [];
    const when = f.tid ? psDate(f.tid) : "";
    const head = `<p class="lead">${when ? `Sidst gennemgået ${esc(when)}. ` : "Gennemgås én gang om ugen. "}${this._infoBtn("sg", "Sådan virker forslagene")}</p>${this._infoText("sg", SG_HELP)}`;
    const msg = this._sgMsg ? `<p class="it">${esc(this._sgMsg)}</p>` : "";
    const run = `<div class="le-b"><button class="btn sm" data-act="sg-run" ${this._sgRun ? "disabled" : ""}><ha-icon icon="mdi:magnify"></ha-icon>${this._sgRun ? "Ser efter …" : "Se efter nu"}</button>${f.afviste ? `<button class="btn sm" data-act="sg-undo">Vis ${f.afviste} afviste igen</button>` : ""}</div>`;
    let body = "";
    if (f.status === "fejl") body += `<p class="lead">Målerne kunne ikke læses denne gang. Der prøves igen i morgen.</p>`;
    body += `<h4 class="sg-h">Nye enheder</h4>` + (dev.length ? dev.map((x) => this._sugRow(x)).join("") : `<p class="lead">${f.tid ? "Ingen nye forslag lige nu – det der kan spare noget, er allerede med." : "Der er ikke set efter endnu."}</p>`);
    if (sb.length) body += `<h4 class="sg-h">Bruger strøm hele tiden</h4><p class="lead">Disse står og bruger strøm, også når de ikke bruges.</p>` + sb.map((x) => this._sugRow(x)).join("");
    return head + msg + body + this._sugLimits(f.graenser) + run;
  }
  _sugLimits(g) {
    if (!g || !Array.isArray(g.niveauer) || !g.niveauer.length) return "";
    const same = g.niveauer.every((r) => Math.abs(Number(r.nu) - Number(r.forslag)) < 0.005);
    const rows = g.niveauer.map((r) => `<tr><th>${esc(r.navn)}</th><td>${psKr(r.nu)} kr</td><td><b>${psKr(r.forslag)} kr</b></td><td>de ${esc(String(r.top_pct).replace(".", ","))} % dyreste timer<br><small>ca. ${esc(String(Math.round(r.timer_om_ugen)))} timer om ugen</small></td></tr>`).join("");
    return `<h4 class="sg-h">Forslag til grænser</h4><p class="lead">Ud fra priserne de sidste ${esc(String(g.dage || ""))} dage.</p>
      <div class="sg-t"><table><thead><tr><th>Niveau</th><th>Nu</th><th>Forslag</th><th>Bruges i</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${same ? `<p class="lead">Grænserne passer allerede med forslaget.</p>` : `<div class="le-b"><button class="btn sm pri" data-act="sg-limits" ${this._sgBusy === "limits" ? "disabled" : ""}><ha-icon icon="mdi:check"></ha-icon>Brug forslaget</button></div>`}`;
  }
  async _sugAct(service, data, busyKey, ok) {
    this._sgBusy = busyKey; this._sgMsg = null; if (service === "analyser_forslag") this._sgRun = true; this._update();
    try { await this._call("sparetilstand", service, data); this._sgMsg = ok; }
    catch (err) { this._sgMsg = `Det lykkedes ikke: ${err?.message || err}`; }
    this._sgBusy = null; this._sgRun = false; this._update();
  }

  _about() {
    const c = this._cfg;
    const bx = this._extra("besparelse");
    const how = bx && typeof bx.forklaring === "string" && bx.forklaring.trim() ? esc(bx.forklaring) : bx
      ? "for hver del ser vi, hvad den plejer at bruge i de samme timer (de sidste 14 dage). Forventet = det × prisen i den planlagte periode. Sparet = det den plejer at bruge minus det, der faktisk blev målt, × prisen. For varmepumper trækkes prisen for fjernvarmen fra. Lyset er et skøn."
      : "det målte forbrug på det, der er slukket, gange elprisen. Varme fra fjernvarmen trækkes fra, og lys der ikke blev tændt, tælles ikke med.";
    return `<div class="ab"><p><ha-icon icon="mdi:calculator-variant-outline"></ha-icon><span><b>Sådan regnes besparelsen:</b> ${how}</span></p>
      <p><ha-icon icon="mdi:power-plug-outline"></ha-icon><span><b>Tilføj et stik:</b> giv stikkets kontakt mærket "${esc(c.label_name)}" (Indstillinger → Enheder og tjenester → Entiteter → stikket → tandhjulet → Mærker).</span></p></div>`;
  }

  // --- taps ----------------------------------------------------------------------------------------------------
  _click(e) {
    const el = e.target.closest("[data-act]"); if (!el || el.disabled) return;
    const c = this._cfg, a = el.dataset.act;
    if (Drift.click(this, a, el)) return; // b26 (drift.js)
    if (a === "power") this._set(c.entity, this._v(c.entity) === "on" ? "off" : "on");
    else if (a === "ps-pause") this._send("pause", this._pauseSig(), "pause", el.dataset.rest ? { resten_af_dagen: true } : { timer: Number(el.dataset.h) });
    else if (a === "ps-cheap") { el.disabled = true; this._call("sparetilstand", "start_til_billig", {}); }
    else if (a === "ps-resume") this._send("pause", this._pauseSig(), "genoptag", {});
    else if (a === "ps-svar") {
      const q = (this._pa().spoergsmaal || []).find((x) => x?.del === el.dataset.del);
      this._send(`q:${el.dataset.del}`, JSON.stringify(q), "svar_spoergsmaal", { del: el.dataset.del, svar: el.dataset.svar });
    }
    else if (a === "ps-skip") { const v = el.dataset.v === "1"; this._pend.set(`skip:${el.dataset.id}`, { v, t: Date.now() }); this._call("sparetilstand", "spring_periode", { start: el.dataset.id, spring: v }); this._update(); }
    else if (a === "ps-lock") { const v = el.dataset.v || ""; this._pend.set(`lock:${el.dataset.dag}`, { v, t: Date.now() }); this._call("sparetilstand", "laas_niveau", { dato: el.dataset.dag, niveau: v }); this._update(); }
    else if (a === "lb-more") { this._lbN = (this._lbN || LOG_STEP) + LOG_STEP; this._logbook(); }
    else if (a === "mo-pick") { this._moPick = el.dataset.m || null; this._month(); }
    else if (a === "ov-rel") { (this._ovPend ||= new Map()).set(el.dataset.id, Date.now()); this._call("sparetilstand", "taend_igen", { del: el.dataset.id })?.catch?.((err) => { this._ovPend.delete(el.dataset.id); this._sig.delete("ov"); this._update(); console.warn("ha-power-save-card", err); }); this._sig.delete("ov"); this._update(); }
    else if (a === "hs-mode") { this._hs = { mode: el.dataset.v }; this._update(); }
    else if (a === "hs-m") { if (el.dataset.m) { this._hs = { mode: "maaned", m: el.dataset.m }; this._update(); } }
    else if (a === "hs-open") { e.preventDefault(); this._hs = { mode: "maaned", m: el.dataset.m }; this._update(); }
    else if (a === "hs-pick") { const i = Number(el.dataset.i); this._hs = { ...(this._hs || {}), i: this._hs?.i === i ? undefined : i }; this._update(); }
    else if (a === "sg-add") this._sugAct("tilfoej_forslag", { entity_id: el.dataset.id }, el.dataset.id, "Tilføjet – den står nu i listen under Tilpas niveauer.");
    else if (a === "sg-no") this._sugAct("afvis_forslag", { entity_id: el.dataset.id }, el.dataset.id, "Den bliver ikke foreslået igen.");
    else if (a === "sg-undo") this._sugAct("afvis_forslag", { entity_id: "*", fortryd: true }, "undo", "De afviste kan blive foreslået igen ved næste gennemgang.");
    else if (a === "sg-run") this._sugAct("analyser_forslag", {}, "run", "Færdig – listen er opdateret.");
    else if (a === "sg-limits") this._sugAct("brug_graenseforslag", {}, "limits", "Grænserne er sat til forslaget.");
    else if (a === "ps-info") { this._info = this._info === el.dataset.k ? null : el.dataset.k; this._update(); }
    else if (a === "sort") {
      this._sortPick = this._sortMode() === "impact" ? "order" : "impact";
      try { localStorage.setItem("shc-power-save-sort", this._sortPick); } catch (err) { /* private mode */ }
      this._update();
    }
    else if (a === "switch") this._set(el.dataset.entity, this._v(el.dataset.entity) === "on" ? "off" : "on");
    else if (a === "select") { if (this._v(el.dataset.entity) !== el.dataset.option) this._set(el.dataset.entity, el.dataset.option); }
    else if (a === "fn") { const k = el.dataset.key, id = FN_SW[k]; if (id) this._set(id, this._fnOn(k) ? "off" : "on"); }
    else if (a === "lp-open") this._lpOpen(el.dataset.rum);
    else if (a === "lp-lamp" && this._ed) { const s = this._ed.lys; s.has(el.dataset.id) ? s.delete(el.dataset.id) : s.add(el.dataset.id); this._lightProfiles(); }
    else if (a === "lp-flag" && this._ed) { this._ed[el.dataset.flag] = !this._ed[el.dataset.flag]; this._lightProfiles(); }
    else if (a === "lp-pct" && this._ed) { this._ed.pct = Number(el.dataset.v) || this._ed.pct; this._lightProfiles(); }
    else if ((a === "lp-all" || a === "lp-none") && this._ed) {
      const r = (this._rooms() || []).find((x) => x.rum === this._ed.rum);
      this._ed.lys = new Set(a === "lp-all" ? (r?.lamper || []).filter((l) => l && l.id).map((l) => l.id) : []); this._lightProfiles();
    }
    else if (a === "lp-now") this._lpNow(el.dataset.rum);
    else if (a === "lp-save") this._lpSave();
    else if (a === "lp-cancel") { this._ed = null; this._lightProfiles(); }
    else if (a === "lp-del") this._lpDelete();
    else if (a === "mx") this._toggleMatrix(el.dataset.level, el.dataset.key);
    else if (a === "step") this._step(el.dataset.entity, Number(el.dataset.dir));
    else if (a === "hstep") { const r = this._rp; this._rp = null; if (!(r?.n && r.done && Date.now() - r.done < 600)) this._step(el.dataset.entity, Number(el.dataset.dir), 1); }
    else if (a === "auto-sw") this._autoToggle();
    else if (a === "nm-open") { this._nmOpen = !this._nmOpen; this._update(); }
    else if (a === "chk-retry") this._checkRetry();
    else if (a === "fn-info") { const k = el.dataset.key; this._fnInfo = this._fnInfo === k ? null : k; this._extras(); }
    else if (a === "auto-open") { this._autoOpen = !this._autoOpen; this._update(); }
    else if (a === "astep") {
      const st = num(this._s(el.dataset.entity)?.attributes?.step) || 0.25, dir = Number(el.dataset.dir);
      if (el.dataset.entity && stepAllowed(Number(el.dataset.i), dir, this._autoNums().lims, st)) this._step(el.dataset.entity, dir);
    }
    else if (a === "ren") { this._ren = { id: el.dataset.id, v: this._nm(el.dataset.id) }; this._autoCache = null; this._sig.delete("auto"); this._update(); this.shadowRoot.getElementById("renIn")?.focus(); }
    else if (a === "ren-save") this._renSave();
    else if (a === "dm-lv") { this._mxLv = el.dataset.lv; this._remx(); }
    else if (a === "dm-mach") { this._mach = this._mach === el.dataset.id ? null : el.dataset.id; this._machMsg = null; this._remx(); }
    else if (a === "dm-mach-go") { el.disabled = true; this._machGo(el.dataset.id); }
    else if (a === "dm-mach-x" || a === "dm-mach-now") { el.disabled = true; this._call("sparetilstand", "annuller_billigst", { del: el.dataset.id, start_nu: a === "dm-mach-now" }); }
    else if (a === "dm-fold") this._foldToggle(el.dataset.k);
    else if (a === "dm-help") { this._help = this._help === el.dataset.id ? null : el.dataset.id; this._helpMsg = null; this._remx(); }
    else if (a === "dm-help-save") this._helpSave(el.dataset.id);
    else if (a === "dm-prep-save") this._prepSave(el.dataset.id);
    else if (a === "dm-how") { this._howOpen = !this._howOpen; this._remx(); }
    else if (a === "dm-arr") { this._arr = !this._arr; this._kEdit = null; this._kdel = null; this._kMsg = null; this._remx(); }
    else if (a === "dm-up" || a === "dm-dn") this._kCall("flyt_enhed", { del: el.dataset.id, retning: a === "dm-up" ? "op" : "ned" });
    else if (a === "dm-kup" || a === "dm-kdn") this._kCall("flyt_kategori", { kategori: el.dataset.k, retning: a === "dm-kup" ? "op" : "ned" });
    else if (a === "dm-kren") { this._kEdit = { ren: el.dataset.k }; this._remx(); this.shadowRoot.getElementById("kRen")?.focus(); }
    else if (a === "dm-kren-save") { const v = String(this.shadowRoot.getElementById("kRen")?.value || "").trim(); const k = el.dataset.k; this._kEdit = null; if (v) this._kCall("omdoeb_kategori", { kategori: k, navn: v }); else this._remx(); }
    else if (a === "dm-kren-cancel" || a === "dm-knew-cancel") { this._kEdit = null; this._remx(); }
    else if (a === "dm-knew") { this._kEdit = { add: true }; this._remx(); this.shadowRoot.getElementById("kNew")?.focus(); }
    else if (a === "dm-knew-save") { const v = String(this.shadowRoot.getElementById("kNew")?.value || "").trim(); this._kEdit = null; if (v) this._kCall("opret_kategori", { navn: v }); else this._remx(); }
    else if (a === "dm-kdel") { const k = el.dataset.k; if (this._kdel === k) { this._kdel = null; this._kCall("slet_kategori", { kategori: k }); } else { this._kdel = k; clearTimeout(this._kdelT); this._kdelT = setTimeout(() => { this._kdel = null; this._remx(); }, 4000); this._remx(); } }
    else if (a === "dm-rm") { const id = el.dataset.id; if (this._rm === id) { this._rm = null; this._call("sparetilstand", "fjern_enhed", { del: id }); } else { this._rm = id; clearTimeout(this._rmT); this._rmT = setTimeout(() => { this._rm = null; this._remx(); }, 4000); } this._remx(); }
    else if (a === "dm-adv") { this._adv = this._adv === el.dataset.id ? null : el.dataset.id; this._advMsg = null; this._remx(); }
    else if (a === "dm-adv-save") this._advAct(el, false);
    else if (a === "dm-adv-test") this._advAct(el, true);
    else if (a === "dm-add") { this._add = { q: "" }; this._remx(); this.shadowRoot.getElementById("dmQ")?.focus(); }
    else if (a === "dm-add-cancel") { this._add = null; this._remx(); }
    else if (a === "dm-pick") { this._add = { id: el.dataset.id }; this._remx(); }
    else if (a === "dm-add-save") this._addSave();
    else if (a === "ren-cancel") { this._ren = null; this._autoCache = null; this._update(); }
    else if (a === "lvcount") { const n = Number(el.dataset.n); if (n >= 1 && n <= 5 && n !== this._names().length) { this._pend.set("count", { v: n, t: Date.now() }); this._call("sparetilstand", "set_niveauer", { antal: n }); this._autoCache = null; this._update(); } }
  }
  _toggleMatrix(level, key) {
    const mx = JSON.parse(JSON.stringify(this._matrix() || {})); if (!mx[level]) mx[level] = {};
    if (key === "l") mx[level].l = LIGHTS[(LIGHTS.indexOf(mx[level].l || "Normalt") + 1) % LIGHTS.length];
    else mx[level][key] = Number(mx[level][key]) === 1 ? 0 : 1;
    if (this._b10()) { // b10: one cell through set_niveauer (also level 4 and 5, which the text entity cannot hold)
      this._pend.set("matrix", { v: mx, t: Date.now() });
      this._call("sparetilstand", "set_niveauer", { dele: { [level]: { [key]: mx[level][key] } } });
      this._update(); return;
    }
    if (!this._cfg.parts_setup) return;
    const value = JSON.stringify(mx);
    if (value.length > 255) { console.warn("ha-power-save-card: opsætningen er for lang til input_text"); return; }
    this._pend.set("matrix", { v: mx, t: Date.now() });
    this._call(this._cfg.parts_setup.split(".")[0], "set_value", { entity_id: this._cfg.parts_setup, value }); // input_text or text
    this._update();
  }
  _step(id, dir, stepOv) {
    const a = this._s(id)?.attributes || {}, step = stepOv || num(a.step) || 1;
    const cur = this._numVal(id); if (cur == null) return;
    const v = Math.min(num(a.max) ?? Infinity, Math.max(num(a.min) ?? -Infinity, Math.round((cur + dir * step) / step) * step));
    this._num.set(id, { v: Number(v.toFixed(4)), t: Date.now(), sending: true });
    this._update();
    // Several quick taps become one change.
    clearTimeout(this._numTimer);
    this._numTimer = setTimeout(() => {
      for (const [eid, p] of this._num) if (p.sending) { p.sending = false; p.t = Date.now(); this._call(eid.split(".")[0], "set_value", { entity_id: eid, value: p.v }); /* input_number or number */ }
    }, 700);
  }
}

const SG_HELP = "Én gang om ugen ser Sparetilstand på alle strømmålere i huset og sammenligner med elprisen time for time. Forslagene er kun enheder, der kan tændes og slukkes, som ikke allerede er med, og som ikke står under «Rør aldrig disse». Beløbet er, hvad I cirka sparer om året. Køleskabe, frysere, netværk, alarm og computere slukkes aldrig bare: de får «Sluk med bekræft», så de aldrig slukkes, mens de bruges, og et køleskab højst en time ad gangen. Vaskemaskine, opvaskemaskine og tørretumbler får et forslag om at starte, når strømmen er billigst. Grænserne foreslås ud fra de sidste måneders priser.";
function psDate(t) { const d = new Date(Number(t) * 1000); return Number.isNaN(d.getTime()) ? "" : `${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; }
function psKr0(v) { return Math.round(Number(v) || 0).toLocaleString("da-DK"); }
function psKr(v) { return (Number(v) || 0).toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
const CSS = `
.hrow{display:flex;align-items:center;gap:8px;justify-content:space-between}.hrow h3{margin:0}
.mo-big{display:flex;align-items:baseline;gap:10px;margin:10px 0 4px}.mo-big b{font-size:26px;font-weight:850}.mo-big span{color:var(--m);font-size:14px}
.mo-c{margin:6px 0 4px}.mo-c .chip{cursor:pointer;font:inherit;font-size:12px;color:inherit}
.mo-t{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:7px}.mo-t li{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) auto;align-items:center;gap:8px;font-size:13.5px}
.mo-n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mo-n small{color:var(--m)}.mo-b{height:8px;border-radius:99px;background:var(--in);overflow:hidden}.mo-b i{display:block;height:100%;border-radius:99px;background:var(--rok)}
.lb-f{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--m);min-width:0}.lb-f select{min-width:0;max-width:100%;font:inherit;color:var(--primary-text-color);background:var(--in);border:1px solid var(--l);border-radius:10px;padding:6px 8px}
.lb-d{margin:12px 0 4px;font-size:12.5px;font-weight:800;color:var(--m);text-transform:none}
.lb{list-style:none;margin:0;padding:0;display:grid;gap:2px}.lb li{display:grid;grid-template-columns:42px 22px minmax(0,1fr);align-items:start;gap:6px;padding:6px 0;border-bottom:1px solid var(--l)}
.lb li:last-child{border-bottom:0}.lb-t{font-size:12.5px;color:var(--m);font-variant-numeric:tabular-nums;padding-top:2px}.lb ha-icon{--mdc-icon-size:18px;color:var(--m)}
.lb-person ha-icon{color:var(--rwarn)}.lb-x{display:grid;min-width:0}.lb-x b{font-size:13.5px;font-weight:700;overflow-wrap:anywhere}.lb-x small{font-size:12px;color:var(--m);overflow-wrap:anywhere}
#lbP .btn{margin-top:10px}
:host{display:block;container-type:inline-size;--ra:var(--dashboard-accent,var(--primary-color,#38bdf8));--rok:var(--dashboard-success,var(--success-color,#20e3a2));--rwarn:var(--dashboard-warning,var(--warning-color,#f59e0b));--rbad:var(--dashboard-danger,var(--error-color,#ff5d7a));--l:var(--divider-color,rgba(255,255,255,.12));--s:color-mix(in srgb,var(--primary-text-color) 4%,transparent);--in:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);--m:var(--secondary-text-color);--lv-let:#4ade80;--lv-mellem:#fbbf24;--lv-fuld:#f87171;color:var(--primary-text-color);font-family:var(--primary-font-family,inherit)}
*{box-sizing:border-box}button{font:inherit;color:inherit;margin:0}
ha-card{display:flex;flex-direction:column;gap:16px;padding:16px;background:var(--dashboard-card-bg,var(--ha-card-background,var(--card-background-color)));border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--l));border-radius:var(--ha-card-border-radius,18px);box-shadow:var(--ha-card-box-shadow,none);overflow:hidden}
.hero{--rt:var(--m);display:grid;gap:16px;padding:20px;border-radius:20px;border:1px solid color-mix(in srgb,var(--rt) 30%,var(--l));background:linear-gradient(160deg,color-mix(in srgb,var(--rt) 16%,transparent),color-mix(in srgb,var(--primary-text-color) 4%,transparent) 50%,color-mix(in srgb,var(--rt) 8%,transparent))}
.hero.on{--rt:var(--rok)}.hero.plan{--rt:var(--ra)}
.h-top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:center}.h-txt{min-width:0}
.h-eye{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;font-size:17px;font-weight:850}
.leaf{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;color:var(--rt);background:color-mix(in srgb,var(--rt) 16%,transparent);border:1px solid color-mix(in srgb,var(--rt) 36%,transparent)}.leaf ha-icon{--mdc-icon-size:28px}
.hero.off .leaf{color:var(--rok)}
.pill{display:inline-flex;align-items:center;gap:7px;padding:4px 11px;border-radius:999px;border:1px solid color-mix(in srgb,var(--rt,var(--ra)) 60%,transparent);background:color-mix(in srgb,var(--primary-text-color) 6%,transparent);font-style:normal;font-size:12.5px;font-weight:750;white-space:nowrap}.pill i{width:8px;height:8px;border-radius:50%;background:var(--rt,var(--ra))}.pill.sm{--rt:var(--ra)}
.h-big{margin-top:10px;font-size:clamp(30px,7cqw,46px);line-height:1.05;font-weight:850;letter-spacing:-.02em}
.h-sub{margin-top:6px;font-size:15px;line-height:1.4;color:var(--m)}.hero.on .h-sub,.hero.plan .h-sub{color:var(--primary-text-color)}
.pw{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:112px;height:112px;border-radius:50%;border:2px solid color-mix(in srgb,var(--rok) 55%,transparent);background:color-mix(in srgb,var(--rok) 10%,var(--in));cursor:pointer;transition:transform .12s,background-color .2s}
.pw ha-icon{--mdc-icon-size:36px;color:var(--rok)}.pw b{font-size:14px;font-weight:800}
.pw.on{background:var(--rok);border-color:var(--rok);color:#05291a}.pw.on ha-icon{color:#05291a}.pw:active{transform:scale(.96)}
.h-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
@container(min-width:520px){.h-stats.n3{grid-template-columns:repeat(3,minmax(0,1fr))}}
.h-stat{min-width:0;padding:12px 14px;border-radius:15px;background:var(--in);border:1px solid var(--l)}.h-stat small{display:block;font-size:12px;color:var(--m)}.h-stat b{display:block;margin-top:3px;font-size:18px;font-weight:800;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}.col{display:flex;flex-direction:column;gap:14px;min-width:0}
@container(max-width:860px){.cols{grid-template-columns:minmax(0,1fr)}}
.panel{display:block;min-width:0;padding:18px;border-radius:20px;background:var(--s);border:1px solid var(--l)}
h3{margin:0 0 12px;font-size:17px;font-weight:850}.lead{margin:8px 0 0;font-size:13.5px;line-height:1.45;color:var(--m)}.lead b{color:var(--primary-text-color)}
.ph{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.ph h3{margin:0}
.ch+.ch{margin-top:18px}.lbl{margin-bottom:8px;font-size:12.5px;font-weight:750;letter-spacing:.04em;text-transform:uppercase;color:var(--m)}
.seg{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:6px;padding:5px;border-radius:16px;background:var(--in);border:1px solid var(--l)}
.sg{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;min-height:50px;padding:8px 6px;border:0;border-radius:12px;background:transparent;cursor:pointer;text-align:center;transition:background-color .18s}
.sg b{font-size:14.5px;font-weight:800;line-height:1.2;overflow-wrap:anywhere}.sg small{font-size:11.5px;line-height:1.25;color:var(--m);overflow-wrap:anywhere}
.sg.on{background:color-mix(in srgb,var(--ra) 22%,transparent);box-shadow:inset 0 0 0 1.5px var(--ra)}.sg.on small{color:var(--primary-text-color)}.sg:active{transform:scale(.98)}
@container(max-width:600px){.seg.four{grid-template-columns:repeat(2,minmax(0,1fr))}}.seg.many{grid-template-columns:repeat(3,minmax(0,1fr))}@container(max-width:420px){.seg.many{grid-template-columns:repeat(2,minmax(0,1fr))}}
.prs{display:grid;margin-top:8px}
.pr{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px;align-items:start;padding:12px 0;border-top:1px solid var(--l)}.pr:first-child{border-top:0}
.pi{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:color-mix(in srgb,var(--rok) 14%,transparent);color:var(--rok)}.pi ha-icon{--mdc-icon-size:22px}
.pm{min-width:0}.pm b{display:block;font-size:14.5px;font-weight:750}.pm small{display:block;margin-top:2px;font-size:12.5px;line-height:1.35;color:var(--m)}
.pc{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px;min-width:0}.pc .chip{padding:3px 9px;font-size:12px}
.chip{display:inline-block;max-width:100%;padding:5px 10px;border-radius:999px;font-size:12.5px;font-weight:750;line-height:1.25;text-align:center;border:1px solid var(--l);background:var(--in)}
.chip.do{border-color:color-mix(in srgb,var(--rok) 55%,transparent);background:color-mix(in srgb,var(--rok) 14%,transparent)}
.chip.no{color:var(--m);font-weight:600}.chip.ok{background:var(--rok);border-color:var(--rok);color:#05291a}
.chip.wait{border-color:color-mix(in srgb,var(--rwarn) 70%,transparent);background:color-mix(in srgb,var(--rwarn) 16%,transparent)}.chip.info{color:var(--m)}
.pr.off .pi{background:color-mix(in srgb,var(--primary-text-color) 7%,transparent);color:var(--m)}.pr.off .pm b{color:var(--m);font-weight:600}
.h-save{display:flex;align-items:flex-start;gap:7px;margin-top:10px;font-size:14.5px;font-weight:750;line-height:1.35;color:var(--primary-text-color)}.h-save ha-icon{--mdc-icon-size:18px;flex:none;margin-top:1px;color:var(--rok)}.h-save span{min-width:0;overflow-wrap:anywhere}
.h-how{margin-top:3px;font-size:12px;line-height:1.35;color:var(--m);overflow-wrap:anywhere}
.warn{display:flex;gap:10px;align-items:flex-start;margin:10px 0 0;padding:10px 12px;border-radius:14px;border:1px solid color-mix(in srgb,var(--rwarn) 70%,transparent);background:color-mix(in srgb,var(--rwarn) 14%,transparent);font-size:13px;line-height:1.4}.warn ha-icon{--mdc-icon-size:20px;flex:none;color:var(--rwarn)}.warn div{min-width:0}.warn p{margin:0;overflow-wrap:anywhere}.warn p+p{margin-top:3px}
.pm small.sv{color:color-mix(in srgb,var(--rok) 55%,var(--primary-text-color));font-weight:650;font-variant-numeric:tabular-nums}
.ids{display:grid;gap:2px}.id{display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px;align-items:center;padding:8px 0;border-top:1px solid var(--l)}.id:first-child{border-top:0}.id .pm small{font-size:13px;color:var(--primary-text-color)}
.chip{max-width:100%;overflow-wrap:anywhere}
[hidden]{display:none!important}
.amt{display:flex;flex-direction:column;align-items:flex-end;min-width:0;padding-top:2px;text-align:right;font-variant-numeric:tabular-nums}.amt b{font-size:15px;font-weight:800;white-space:nowrap}.amt small{margin-top:1px;font-size:11.5px;color:var(--m);white-space:nowrap}.amt.sparet b{color:var(--rok)}
.pnote{margin:10px 0 0;padding:0 0 0 18px;display:grid;gap:4px;font-size:13px;line-height:1.4;color:var(--m)}.pnote li{overflow-wrap:anywhere}.ptot{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-top:10px;padding-top:12px;border-top:1px solid var(--l)}.pt{min-width:0;padding:10px 12px;border-radius:14px;background:var(--in);border:1px solid var(--l)}.pt small{display:block;font-size:12px;color:var(--m)}.pt b{display:block;margin-top:2px;font-size:16px;font-weight:850;font-variant-numeric:tabular-nums}.pt.sparet b{color:var(--rok)}
.ph-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.srt{display:inline-flex;align-items:center;gap:5px;min-height:32px;padding:4px 10px;border-radius:999px;border:1px solid var(--l);background:none;font-size:12.5px;font-weight:750;color:var(--m);cursor:pointer}.srt ha-icon{--mdc-icon-size:16px}.srt[aria-pressed="true"]{color:var(--primary-text-color);border-color:var(--ra);background:color-mix(in srgb,var(--ra) 16%,transparent)}
.lvchip{display:inline-flex;align-items:center;gap:7px;padding:4px 12px;border-radius:999px;font-style:normal;font-size:13px;font-weight:800;white-space:nowrap;border:1px solid color-mix(in srgb,var(--lvc) 70%,transparent);background:color-mix(in srgb,var(--lvc) 20%,transparent);transition:background-color .4s,border-color .4s}.lvchip i{width:8px;height:8px;border-radius:50%;background:var(--lvc);box-shadow:0 0 0 3px color-mix(in srgb,var(--lvc) 25%,transparent)}
.pill.dry{--rt:var(--rwarn);font-size:12px}
.leaf img{width:30px;height:30px;object-fit:contain;display:block}
.hero.on .leaf{animation:psBreathe 4s ease-in-out infinite}@keyframes psBreathe{50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--rt) 12%,transparent)}}
.hero.err{--rt:var(--rwarn)}.pw:disabled{opacity:.45;cursor:default;transform:none}
.pg{display:grid;gap:7px}.pg-bar{position:relative;height:12px}.pg-tr,.pg-done{position:absolute;inset:0;display:flex;gap:2px;border-radius:8px;overflow:hidden}.pg-tr{opacity:.22}.pg-tr i,.pg-done i{display:block;min-width:2px}
.pg-now{position:absolute;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:#fff;border:3px solid var(--lvc,var(--rok));box-shadow:0 1px 5px rgba(0,0,0,.4)}
.pg-l{display:flex;justify-content:space-between;gap:8px;font-size:12.5px;font-weight:650;color:var(--m);font-variant-numeric:tabular-nums}.pg-l span:nth-child(2){color:var(--primary-text-color)}
.h-stat em{display:block;margin-top:2px;font-style:normal;font-size:11.5px;line-height:1.3;color:var(--m);overflow-wrap:anywhere}.h-stat em.up{color:var(--rwarn)}.h-stat em.dn{color:var(--rok)}
.spark svg{display:block;max-width:100%;height:26px;margin-top:6px}.spark rect{fill:color-mix(in srgb,var(--rok) 70%,transparent)}.spark rect.td{fill:var(--rok)}.spark rect.z{fill:color-mix(in srgb,var(--primary-text-color) 16%,transparent)}
.h-day{display:flex;align-items:flex-start;gap:10px;margin-top:12px;padding:10px 12px;border-radius:14px;background:color-mix(in srgb,var(--rok) 12%,transparent);border:1px solid color-mix(in srgb,var(--rok) 35%,transparent)}.h-day ha-icon{flex:none;--mdc-icon-size:22px;color:var(--rok)}.h-day b{display:block;font-size:15px;line-height:1.3}.h-day small{display:block;margin-top:1px;font-size:12.5px;color:var(--m)}.h-day div{min-width:0}
.sws.tight{margin-top:10px}.fnr{display:flex;align-items:center;gap:6px}.fni{min-width:40px;height:40px;margin-left:0}.fni.open{background:var(--l)}.fnr .sw{flex:1}.fnt{margin:-4px 0 2px}.okc{--mdc-icon-size:16px;color:var(--rok);vertical-align:-3px}.lrs{display:grid;margin-top:8px}
.lw{border-top:1px solid var(--l);padding-bottom:8px}.lw:first-child{border-top:0}.lw .lr{border-top:0;padding-bottom:6px}.lsv{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 0 44px;padding:5px 12px;border:1px solid var(--l);border-radius:999px;background:var(--s);color:var(--ra);font-size:13px;font-weight:700;cursor:pointer}.lsv ha-icon{--mdc-icon-size:18px}
.lr{display:flex;align-items:center;gap:10px;width:100%;padding:11px 0;border:0;border-top:1px solid var(--l);background:none;text-align:left;cursor:pointer}.lr:first-child{border-top:0}.lr .pm{flex:1}.lr>ha-icon{flex:none;color:var(--m)}.lr .pill,.lr .chip{flex:none}.lr .pm small{overflow-wrap:anywhere}
.le{display:grid;gap:10px;padding:14px;margin:8px 0;border-radius:18px;border:1px solid color-mix(in srgb,var(--ra) 70%,transparent);background:var(--in);box-shadow:0 8px 24px -14px color-mix(in srgb,var(--ra) 60%,transparent)}.le-h b{display:block;font-size:16px;font-weight:850}.le-h small{display:block;margin-top:2px;font-size:12.5px;color:var(--m)}.le .lbl{margin:6px 0 0}
.lbl2{display:flex;align-items:center;justify-content:space-between;gap:8px}.lnks{display:flex;gap:4px;text-transform:none;letter-spacing:0}.lnk{min-height:32px;padding:4px 10px;border:0;border-radius:9px;background:none;color:var(--ra);font-size:13px;font-weight:750;cursor:pointer}
.le-sw{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.le-sw .sw{min-height:56px;padding:9px 12px}
@container(max-width:420px){.le-sw{grid-template-columns:minmax(0,1fr)}.le{padding:12px}}
.lri{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:11px;background:color-mix(in srgb,var(--primary-text-color) 7%,transparent);color:var(--m)}.lri ha-icon{--mdc-icon-size:20px}.lr.has .lri{background:color-mix(in srgb,var(--rwarn) 16%,transparent);color:var(--rwarn)}
.lamps{display:flex;flex-wrap:wrap;gap:7px}.lamp{display:inline-flex;align-items:center;gap:6px;max-width:100%;min-height:40px;padding:6px 12px 6px 9px;border:1px solid var(--l);border-radius:999px;background:var(--s);text-align:left;cursor:pointer;font-size:13.5px;font-weight:650;transition:background-color .15s,border-color .15s}.lamp span{min-width:0;overflow-wrap:anywhere}.lamp ha-icon{flex:none;--mdc-icon-size:19px;color:var(--m)}.lamp.on{border-color:var(--ra);background:color-mix(in srgb,var(--ra) 20%,transparent)}.lamp.on ha-icon{color:var(--rwarn)}.lamp .ck{--mdc-icon-size:16px;color:var(--ra)!important;margin-right:-3px}.lamp:active{transform:scale(.97)}
.rng{display:flex;align-items:center;gap:14px}.rng output{flex:none;min-width:54px;text-align:right;font-size:18px;font-weight:850;font-variant-numeric:tabular-nums}
.rng input{--p:25%;flex:1;min-width:0;height:44px;margin:0;background:none;-webkit-appearance:none;appearance:none;cursor:pointer;touch-action:pan-y}
.rng input::-webkit-slider-runnable-track{height:10px;border-radius:10px;background:linear-gradient(90deg,var(--ra) var(--p),color-mix(in srgb,var(--primary-text-color) 14%,transparent) var(--p))}
.rng input::-moz-range-track{height:10px;border-radius:10px;background:color-mix(in srgb,var(--primary-text-color) 14%,transparent)}.rng input::-moz-range-progress{height:10px;border-radius:10px;background:var(--ra)}
.rng input::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;margin-top:-9px;border-radius:50%;background:#fff;border:3px solid var(--ra);box-shadow:0 2px 6px rgba(0,0,0,.35)}
.rng input::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:#fff;border:3px solid var(--ra);box-shadow:0 2px 6px rgba(0,0,0,.35)}
.pres{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.pre{min-height:36px;border-radius:11px;border:1px solid var(--l);background:var(--s);font-size:13px;font-weight:750;cursor:pointer;font-variant-numeric:tabular-nums}.pre.on{border-color:var(--ra);background:color-mix(in srgb,var(--ra) 20%,transparent)}
.le-b{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:8px 16px;border-radius:13px;border:1px solid var(--l);background:var(--s);font-weight:750;font-size:14px;cursor:pointer}.btn ha-icon{--mdc-icon-size:18px}.btn.pri{flex:1 1 120px;background:var(--ra);border-color:var(--ra);color:#06222f}.btn.bad{color:var(--rbad);border-color:color-mix(in srgb,var(--rbad) 60%,transparent)}.btn:active{transform:scale(.98)}
@container(max-width:520px){.pr{grid-template-columns:36px minmax(0,1fr) auto;gap:10px}.pi{width:36px;height:36px}.amt b{font-size:14px}}
.price{margin:0 -4px 6px;--front-mobile-fill:90px}.price>*{display:block}
.pls{display:grid;gap:10px;margin-top:12px}.pl{padding:12px 14px;border-radius:15px;background:var(--in);border:1px solid var(--l)}
.pl-h{display:flex;align-items:center;justify-content:space-between;gap:8px 12px;flex-wrap:wrap}.pl-h b{display:block;font-size:15px}.pl-h small{display:block;margin-top:2px;font-size:12.5px;color:var(--m)}
.tl{display:flex;gap:2px;height:10px;margin-top:12px;border-radius:6px;overflow:hidden}.tl i{display:block;min-width:2px}
.lv-let{background:var(--lv-let)}.lv-mellem{background:var(--lv-mellem)}.lv-fuld{background:var(--lv-fuld)}
.tlx{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:8px;font-size:12.5px;color:var(--m);font-variant-numeric:tabular-nums}.tlx span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.tlx i{width:9px;height:9px;border-radius:3px}
.sws{display:grid;gap:10px;margin-top:12px}
.sw{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:10px 14px;border-radius:15px;border:1px solid var(--l);background:var(--in);text-align:left;cursor:pointer}.sw>span{flex:1;min-width:0}.sw b{display:block;font-size:14.5px}.sw small{display:block;font-size:12.5px;color:var(--m)}
.sw>i{position:relative;flex:none;width:44px;height:26px;border-radius:26px;background:color-mix(in srgb,var(--primary-text-color) 18%,transparent);transition:background-color .18s}.sw>i::after{content:"";position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .18s}
.sw.on{border-color:color-mix(in srgb,var(--rok) 50%,transparent)}.sw.on>i{background:var(--rok)}.sw.on>i::after{transform:translateX(18px)}
summary{display:flex;align-items:center;gap:12px;list-style:none;cursor:pointer;min-height:28px}summary::-webkit-details-marker{display:none}summary h3{margin:0}summary span{flex:1;min-width:0;font-size:13px;color:var(--m)}summary ha-icon{flex:none;transition:transform .2s}details[open] summary{margin-bottom:6px}details[open] summary ha-icon{transform:rotate(180deg)}
.mx{display:grid;gap:4px;margin-top:12px}.mx-r{display:grid;grid-template-columns:minmax(86px,1.4fr) repeat(var(--n,3),minmax(0,1fr));gap:6px;align-items:center}.mx-h span{display:flex;align-items:center;justify-content:center;gap:5px;min-width:0;overflow-wrap:anywhere}.mx-h i{flex:none;width:8px;height:8px;border-radius:50%}.seg.cnt{margin-bottom:4px}
.mx-h span{font-size:12.5px;font-weight:800;text-align:center;color:var(--m)}.mx-n{font-size:13.5px;font-weight:650;line-height:1.25;overflow-wrap:break-word;hyphens:auto}
.mx-c{display:grid;place-items:center;min-width:0;min-height:42px;padding:4px;border-radius:12px;border:1px solid var(--l);background:var(--in);cursor:pointer;font-size:12.5px;font-weight:750;color:var(--m)}
.mx-c ha-icon{--mdc-icon-size:20px}.mx-c.y{color:var(--primary-text-color);border-color:color-mix(in srgb,var(--rok) 60%,transparent);background:color-mix(in srgb,var(--rok) 16%,transparent)}.mx-c.y ha-icon{color:var(--rok)}
.sts{display:grid;margin-top:6px}.st-r{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--l)}.st-r:first-child{border-top:0}
.st-n{min-width:0}.st-n b{display:block;font-size:14px;font-weight:650}.st-n small{display:block;font-size:12px;color:var(--m)}
.st-c{display:flex;align-items:center;gap:6px;flex:none}.stp{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;border:1px solid var(--l);background:var(--in);cursor:pointer}.stp:disabled{opacity:.4;cursor:default}.stp{touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.stp ha-icon{--mdc-icon-size:20px}
.st-v{display:flex;flex-direction:column;align-items:center;min-width:72px;font-size:15px;font-weight:800;line-height:1.15;font-variant-numeric:tabular-nums}.st-v em{font-style:normal;font-size:11.5px;font-weight:600;color:var(--m)}
.ab{display:grid;gap:10px}.ab p{display:flex;gap:10px;margin:0;font-size:13px;line-height:1.45;color:var(--m)}.ab ha-icon{flex:none;--mdc-icon-size:20px;color:var(--ra)}.ab b{color:var(--primary-text-color)}
.wl{display:inline-flex;align-items:center;gap:4px;min-height:32px;padding:0;border:0;background:none;text-align:left;font-size:13px;line-height:1.4;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}.wl ha-icon{flex:none;--mdc-icon-size:18px}.wlist{margin:2px 0 4px;padding-left:18px;font-size:13px;line-height:1.5}
.ap{border-color:color-mix(in srgb,var(--ra) 28%,var(--l))}
.ah-h{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 10px;margin-bottom:12px}.ah-h h3{margin:0}
.asw.on{background:color-mix(in srgb,var(--rok) 10%,var(--in))}
.as{display:flex;align-items:flex-start;gap:8px;margin-top:10px;padding:10px 12px;border-radius:14px;background:var(--in);border:1px solid var(--l);font-size:14px;font-weight:700;line-height:1.4;font-variant-numeric:tabular-nums}.as ha-icon{flex:none;--mdc-icon-size:19px;margin-top:1px;color:var(--m)}.as.on ha-icon{color:var(--ra)}.as span{min-width:0;overflow-wrap:anywhere}
.amore{display:inline-flex;align-items:center;gap:4px;margin-top:8px;padding:6px 4px;min-height:40px}.amore ha-icon{--mdc-icon-size:18px}
.ld-l{margin-top:18px}.ld{position:relative;display:grid;padding-left:14px}.ld::before{content:"";position:absolute;left:3px;top:14px;bottom:14px;width:4px;border-radius:4px;background:var(--grad,linear-gradient(180deg,var(--lv-let),var(--lv-mellem),var(--lv-fuld)))}
.dmw{overflow-x:auto;margin-top:10px;-webkit-overflow-scrolling:touch}.dmt{display:grid;gap:4px;min-width:min-content}
.dmr{display:grid;grid-template-columns:minmax(170px,1.8fr) repeat(var(--n,3),minmax(88px,1fr));gap:6px;align-items:center}
.dmh span{display:flex;align-items:center;justify-content:center;gap:5px;font-size:12.5px;font-weight:800;color:var(--m);text-align:center}.dmh span:first-child{justify-content:flex-start}.dmh i{flex:none;width:8px;height:8px;border-radius:50%}
.dmg{margin-top:10px;padding-top:8px;border-top:1px solid var(--l);font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--m)}.dmg:first-of-type{border-top:0}
.dmn{display:flex;align-items:center;gap:8px;min-width:0;font-size:13.5px;font-weight:650;line-height:1.25}.dmn>ha-icon{flex:none;--mdc-icon-size:19px;color:var(--m)}.dmn>span{min-width:0;overflow-wrap:break-word;hyphens:auto}
.dmx{flex:none;display:grid;place-items:center;min-width:30px;height:30px;margin-left:auto;padding:0 6px;border-radius:9px;border:1px solid var(--l);background:none;color:var(--m);font-size:12px;font-weight:750;cursor:pointer}.dmx ha-icon{--mdc-icon-size:16px}.dmx.sure{color:#fff;background:var(--rbad);border-color:var(--rbad)}
.dmc{position:relative;display:block;min-width:0}.dmc select{width:100%;min-height:38px;padding:6px 22px 6px 9px;border-radius:11px;border:1px solid var(--l);background:var(--in);color:var(--primary-text-color);font:inherit;font-size:12.5px;font-weight:700;-webkit-appearance:none;appearance:none;cursor:pointer;background-image:linear-gradient(45deg,transparent 50%,var(--m) 50%),linear-gradient(135deg,var(--m) 50%,transparent 50%);background-position:calc(100% - 12px) 50%,calc(100% - 8px) 50%;background-size:4px 4px;background-repeat:no-repeat}
.dmc.do select{border-color:color-mix(in srgb,var(--lvc) 70%,transparent);background-color:color-mix(in srgb,var(--lvc) 16%,var(--in))}.dmc.mid select{border-color:color-mix(in srgb,var(--lvc) 45%,transparent);background-color:color-mix(in srgb,var(--lvc) 8%,var(--in))}.dmc.no select{color:var(--m);font-weight:600}
.dmc.own select{box-shadow:inset 0 0 0 1.5px var(--ra)}.dmo{position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;background:var(--ra);box-shadow:0 0 0 2px var(--card-background-color,#111);pointer-events:none}.dmo.in{position:static;display:inline-block;vertical-align:middle;box-shadow:none}
.dmb{margin-left:auto}.dmb+.dmx{margin-left:4px}.dmb.act{color:var(--ra,#16a34a);border-color:currentColor}.dmb.open{background:var(--l)}
.dmaw{grid-column:1/-1}
.vkh{--mdc-icon-size:14px;vertical-align:-2px;margin-right:3px}
.dmvk{display:grid;grid-template-columns:24px minmax(0,1fr);gap:10px;margin:8px 0;padding:10px 12px;border:1px solid var(--l);border-radius:12px}.dmvk>div{display:grid;gap:4px;min-width:0}.dmvk small{color:var(--m);font-size:12.5px;line-height:1.4}.dmvk.on{border-color:var(--ra,#16a34a)}.dmvk.on .vkst{color:var(--primary-text-color);font-weight:650}
.vkd{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:13px}.vkd .dmsel{width:auto;min-width:130px}
.dmjob{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 6px;padding:8px 10px;border-radius:12px;background:var(--in);border:1px solid var(--l);font-size:13px}.dmjob>span{flex:1 1 180px;min-width:0}.dmjob ha-icon{--mdc-icon-size:18px;color:var(--ra,#16a34a)}.dmadv{margin:2px 0 8px;padding:12px;border:1px solid var(--l);border-radius:12px;display:grid;gap:6px}.dmadv input,.dmadv select{width:100%;box-sizing:border-box}
.dmg .dmgf,.dmg>span>.dmgf{display:flex;align-items:center;gap:6px;width:100%;min-height:36px;padding:0;border:0;background:none;color:inherit;font:inherit;letter-spacing:inherit;text-transform:inherit;cursor:pointer;text-align:left}.dmgf ha-icon{--mdc-icon-size:18px}.dmgf small{margin-left:auto;font-weight:700;opacity:.8}
.dmtb{display:flex;justify-content:flex-end;margin-top:8px}.dmtb .btn ha-icon{--mdc-icon-size:18px}
.dmkl{display:grid;gap:10px;margin-top:10px}.dmk{padding:10px 12px;border:1px solid var(--l);border-radius:14px;background:var(--in)}
.dmkh{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding-bottom:6px;border-bottom:1px solid var(--l)}.dmkh .dmkn{font-size:14px;font-weight:800}.dmkh small{color:var(--m);font-weight:700}.dmkh input{flex:1 1 160px;width:auto}
.dmk-b{display:flex;gap:4px;margin-left:auto}.dmab{min-width:36px;height:36px;margin-left:0}.dmab:disabled{opacity:.35;cursor:default}
.dmar{display:grid;grid-template-columns:minmax(0,1fr) minmax(110px,38%) auto;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid color-mix(in srgb,var(--l) 60%,transparent)}.dmar:last-child{border-bottom:0}
.dmks{min-height:36px;padding:6px 9px;font-size:13px}
.dmkadd{display:flex;flex-wrap:wrap;gap:8px;width:100%}.dmkadd input{flex:1 1 180px;width:auto}
@container(max-width:430px){.dmar{grid-template-columns:minmax(0,1fr) auto}.dmar .dmks{grid-column:1/-1;grid-row:2}}
.dmi{margin-left:auto}.dmi~.dmx{margin-left:4px}.dmi.open{background:var(--l)}
.dml2{margin:4px 0 0;display:grid;gap:2px}.dml2 dt{font-weight:800;font-size:13px;margin-top:6px}.dml2 dd{margin:0;font-size:13px;line-height:1.45;color:var(--primary-text-color)}
.dmhow{margin-top:10px;padding:10px 12px;border:1px solid var(--l);border-radius:14px;background:var(--in)}.dmhs{display:flex;align-items:center;gap:8px;width:100%;min-height:36px;padding:0;border:0;background:none;color:inherit;cursor:pointer;font:inherit;font-weight:800;font-size:14px;text-align:left}.dmhs ha-icon{--mdc-icon-size:19px;color:var(--ra)}.dmhs .chev{margin-left:auto;color:var(--m)}
.dmfs{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.dmf{display:grid;gap:4px;font-size:12.5px;font-weight:700;color:var(--m)}.dmf input{width:100%;box-sizing:border-box;min-height:40px;padding:8px 11px;border-radius:11px;border:1px solid var(--l);background:var(--s);color:var(--primary-text-color);font:inherit;font-size:14px}
.dml{display:none;margin-top:10px}.dmr1{display:grid;grid-template-columns:minmax(0,1fr) minmax(110px,44%);gap:10px;align-items:center;padding:6px 0}
@container(max-width:640px){.dmw{display:none}.dml{display:block}}
.dmlv .sg{min-height:40px}.dmlv .sg.on{background:color-mix(in srgb,var(--ra) 26%,transparent)}
.dmadd{margin-top:14px}.dma{display:grid;gap:8px;margin-top:14px;padding:14px;border-radius:16px;border:1px solid color-mix(in srgb,var(--ra) 60%,transparent);background:var(--in)}.dma .lbl{margin:2px 0 0}
.dma input,.dmadv input,.dmsel{width:100%;min-height:40px;padding:8px 11px;border-radius:11px;border:1px solid var(--l);background:var(--s);color:var(--primary-text-color);font:inherit;font-size:14px}
.dmres{display:grid;gap:4px}.dmhit{display:grid;gap:1px;width:100%;padding:8px 11px;border-radius:11px;border:1px solid var(--l);background:var(--s);text-align:left;cursor:pointer}.dmhit b{font-size:13.5px}.dmhit small,.dmpick small{font-size:12px;color:var(--m);overflow-wrap:anywhere}.dmpick{display:grid}
.ld-nb{display:inline-flex;align-items:center;gap:6px;padding:0;border:0;background:none;font-size:14.5px;font-weight:750;text-align:left;cursor:pointer}.ld-nb ha-icon{--mdc-icon-size:15px;color:var(--m)}
.ren{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.ren input{flex:1 1 140px;min-width:0;min-height:36px;padding:6px 10px;border-radius:10px;border:1px solid var(--ra);background:var(--in);color:var(--primary-text-color);font:inherit;font-size:14.5px}
.ld-r{position:relative;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--l)}.ld .ld-r:first-child{border-top:0}
.ld-d{position:absolute;left:-15px;top:50%;width:12px;height:12px;margin-top:-6px;border-radius:50%;background:var(--lc);box-shadow:0 0 0 3px color-mix(in srgb,var(--lc) 25%,transparent)}
.ld-n{min-width:0}.ld-n b{display:block;font-size:14.5px;font-weight:750}.ld-n small{display:block;font-size:12px;line-height:1.35;color:var(--m)}.ld-v{min-width:76px;font-size:16px}
.ld-u{margin-top:4px}.ld-r.hold{margin-top:10px;border-top:1px solid var(--l);padding-top:12px;justify-content:flex-start}.ld-r.hold>ha-icon{flex:none;--mdc-icon-size:22px;color:var(--m)}.ld-r.hold .ld-n{flex:1}
.lead.ah{display:flex;gap:8px;align-items:flex-start}.lead.ah ha-icon{flex:none;--mdc-icon-size:18px;color:var(--rwarn)}.warnl{color:var(--rwarn)}
@container(max-width:470px){.ld-r{flex-wrap:wrap;gap:6px 10px}.ld-n,.ld-r.hold .ld-n{flex:1 1 100%}.ld-r .st-c{margin-left:auto}.ld-r.hold>ha-icon{display:none}.ac-plot{height:130px}}
.ac{display:grid;gap:4px}.ac-plot{position:relative;height:150px;border-radius:12px;background:var(--in);border:1px solid var(--l);overflow:hidden}
.ac-plot svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.ac-plot rect{fill:color-mix(in srgb,var(--primary-text-color) 22%,transparent)}.ac-plot rect.z1{fill:color-mix(in srgb,var(--lv-let) 70%,transparent)}.ac-plot rect.z2{fill:color-mix(in srgb,var(--lv-mellem) 75%,transparent)}.ac-plot rect.z3{fill:color-mix(in srgb,var(--lv-fuld) 80%,transparent)}.ac-plot rect.past{opacity:.38}
.ac-th{position:absolute;left:0;right:0;height:0;border-top:1.5px dashed var(--tc);pointer-events:none}.ac-th span{position:absolute;right:4px;bottom:2px;padding:1px 6px;border-radius:6px;background:color-mix(in srgb,var(--card-background-color,#111) 78%,transparent);color:var(--primary-text-color);font-size:11px;font-weight:800;font-style:normal;white-space:nowrap;font-variant-numeric:tabular-nums;border:1px solid color-mix(in srgb,var(--tc) 60%,transparent)}
.ac-th.t1{--tc:var(--lv-let)}.ac-th.t2{--tc:var(--lv-mellem)}.ac-th.l span{right:auto;left:4px}.ac-th.t3{--tc:var(--lv-fuld)}
.ac-now{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--primary-text-color);opacity:.85;pointer-events:none}.ac-now::before{content:"";position:absolute;top:2px;left:-3px;width:8px;height:8px;border-radius:50%;background:var(--primary-text-color)}
.ac-mid{position:absolute;top:0;bottom:0;width:0;border-left:1px dashed color-mix(in srgb,var(--primary-text-color) 30%,transparent);pointer-events:none}
.ac-strip{position:relative;height:12px;border-radius:6px;background:color-mix(in srgb,var(--primary-text-color) 7%,transparent);overflow:hidden}.ac-strip i{position:absolute;top:0;bottom:0;min-width:2px}.ac-strip i.nr{opacity:.35}
.ac-x{position:relative;height:16px;font-size:11.5px;color:var(--m);font-variant-numeric:tabular-nums}.ac-x span{position:absolute;top:0;transform:translateX(-50%);white-space:nowrap}.ac-x span:first-child{transform:none}
.ac-leg{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:8px;font-size:12.5px;color:var(--m)}.ac-leg span{display:inline-flex;align-items:center;gap:6px}.ac-leg i{width:10px;height:10px;border-radius:3px}.ac-lt{flex-basis:100%}
button:focus-visible,summary:focus-visible{outline:2px solid var(--ra);outline-offset:2px}
@container(max-width:470px){ha-card{padding:12px;gap:12px}.panel{padding:14px}.hero{padding:16px}.h-top{grid-template-columns:minmax(0,1fr) auto}.pw{width:92px;height:92px}.pw ha-icon{--mdc-icon-size:30px}.h-stats{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.h-stat{padding:9px 10px}.h-stat b{font-size:15px}.sg{padding:7px 4px}.sg b{font-size:13.5px}.st-v{min-width:66px}.mx-n{font-size:13px}.mx-c{font-size:11.5px;padding:4px 2px}.mx-r{grid-template-columns:minmax(84px,1.3fr) repeat(var(--n,3),minmax(0,1fr));gap:4px}.stp{width:38px;height:38px}}
@container(max-width:360px){.h-top{grid-template-columns:minmax(0,1fr)}.pw{width:100%;height:56px;flex-direction:row;border-radius:16px}.h-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.h-stats.n3>:last-child{grid-column:1/-1}}
@media (prefers-reduced-motion:reduce){.pw,.sg,.sw>i,.sw>i::after,summary ha-icon,.lvchip,.lamp{transition:none}.hero.on .leaf{animation:none}}
/* b21: pause, questions, plan for tomorrow (Claude AI 2026-12-03) */
.hero.pause{--rt:var(--ra)}
.ib{display:inline-grid;place-items:center;width:30px;height:30px;margin-left:6px;padding:0;vertical-align:middle;border-radius:9px;border:1px solid var(--l);background:none;color:var(--m);cursor:pointer}.ib ha-icon{--mdc-icon-size:17px}.ib.open{background:var(--l);color:var(--primary-text-color)}
.it{margin:8px 0 0;padding:10px 12px;border-radius:12px;background:var(--in);border:1px solid var(--l);font-size:13.5px;line-height:1.45;color:var(--primary-text-color)}
.pz{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.pz-l{font-size:13px;font-weight:800;color:var(--m)}.pz-b{display:flex;flex-wrap:wrap;gap:6px;flex:1 1 auto;min-width:0}.pz .ib{margin-left:0}
.pzb{min-height:40px;padding:6px 14px;border-radius:999px;border:1px solid var(--l);background:var(--in);font:inherit;font-size:13.5px;font-weight:750;color:inherit;cursor:pointer;font-variant-numeric:tabular-nums}.pzb:active{transform:scale(.97)}
.pzb.cheap{display:inline-flex;align-items:center;gap:6px}.pzb.cheap ha-icon{--mdc-icon-size:18px}
.pzb:disabled,.btn:disabled{opacity:.5;cursor:default;transform:none}
.qs{display:grid;gap:10px}
.qb{display:grid;gap:12px;padding:14px;border-radius:18px;border:1px solid color-mix(in srgb,var(--rwarn) 65%,transparent);background:color-mix(in srgb,var(--rwarn) 12%,transparent)}
.qh{display:flex;gap:10px;align-items:flex-start}.qh>ha-icon{flex:none;--mdc-icon-size:24px;margin-top:1px;color:var(--rwarn)}.qt{min-width:0}.qt b{display:block;font-size:16px;font-weight:800}.qt p{margin:3px 0 0;font-size:14px;line-height:1.4;overflow-wrap:anywhere}.qt small{display:block;margin-top:4px;font-size:12.5px;color:var(--m)}
.sg-r{display:grid;grid-template-columns:1fr auto;gap:6px 12px;padding:10px 0;border-top:1px solid var(--l)}.sg-r .pm small{display:block}.sg-m{display:flex!important;flex-wrap:wrap;align-items:center;gap:6px;margin-top:4px}.sg-s{display:flex!important;align-items:center;gap:4px;margin-top:2px}.sg-s ha-icon{--mdc-icon-size:15px}.sg-k{text-align:right;white-space:nowrap}.sg-k small{display:block;opacity:.7}.sg-b{grid-column:1/-1;margin-top:0}.sg-h{margin:14px 0 4px;font-size:14px}.sg-t{overflow-x:auto}.sg-t table{width:100%;border-collapse:collapse;font-size:13px}.sg-t th,.sg-t td{text-align:left;padding:6px 6px;border-top:1px solid var(--l);vertical-align:top}.sg-t thead th{opacity:.7;font-weight:600}
.qk{display:flex;flex-wrap:wrap;gap:8px}.qk .btn{flex:1 1 130px;min-height:48px}
.pl-r{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.btn.sm{min-height:36px;padding:5px 12px;border-radius:11px;font-size:13px}.btn.sm ha-icon{--mdc-icon-size:16px}
.pl.sk{opacity:.75}.pl.sk .pl-h b{text-decoration:line-through;text-decoration-color:var(--m)}
.tm{margin-top:16px;padding-top:14px;border-top:1px solid var(--l)}.tm-h{display:flex;align-items:center;gap:6px}.tm-h h4{margin:0;font-size:15.5px;font-weight:850}
.db{margin-top:12px}.db-t{position:relative;height:16px;border-radius:8px;overflow:hidden;border:1px solid var(--l);background:var(--in) repeating-linear-gradient(90deg,transparent 0 calc(25% - 1px),var(--l) calc(25% - 1px) 25%)}
.db-p{position:absolute;top:0;bottom:0;display:flex;overflow:hidden;border-radius:3px}.db-p i{display:block;min-width:1px}.db-p.no{opacity:.35}
.db-p.sk i{background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--primary-text-color) 30%,transparent) 0 4px,transparent 4px 8px)!important}
.db-x{display:flex;justify-content:space-between;margin-top:4px;font-size:11.5px;color:var(--m);font-variant-numeric:tabular-nums}
.lvs{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}.lvk{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;border:1px solid var(--l);background:var(--s);font-size:12.5px;font-weight:700}
.lvk i,.tmu i,.sg .dot{flex:none;display:inline-block;width:9px;height:9px;border-radius:3px}.sg .dot{margin-right:6px;vertical-align:1px}
.tmu{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:6px;font-size:13px;line-height:1.4;color:var(--m)}.tmu li{display:flex;gap:8px;align-items:baseline}.tmu b{color:var(--primary-text-color)}.tmu span{min-width:0;overflow-wrap:anywhere}
.tml{margin-top:14px}.tmt{margin-top:12px}
@container(max-width:470px){.pzb{padding:6px 11px}.qk .btn{flex-basis:100%}.pl-r{justify-content:flex-start}}
`;

if (!customElements.get("ha-power-save-card")) customElements.define("ha-power-save-card", HAPowerSaveCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-power-save-card", name: "HA Power Save Card", description: "Sparetilstand: niveau, hvad der slukkes, plan efter pris og besparelse", preview: false });
