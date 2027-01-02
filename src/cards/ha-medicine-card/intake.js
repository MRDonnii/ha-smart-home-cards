// Pure logic for ticking off which medicines were taken. The intake sensor holds
// { "YYYY-MM-DD": { "HH:MM": "id:qty,id:qty" } }, the list sensor [{ id, name, dose, slots: ["morgen","aften"], max }].
// A medicine without slots is taken as needed. The time of a registration decides its slot.
const TIME = /^\d{2}:\d{2}$/;
const pad = (n) => String(n).padStart(2, "0");

export const SLOTS = [
  { key: "morgen", label: "Morgen", from: "00:00", to: "14:00", fallback: "07:00" },
  { key: "aften", label: "Aften", from: "14:00", to: "24:00", fallback: "19:00" },
];
const inRange = (t, slot) => t >= slot.from && t < slot.to;
export const slotByKey = (key) => SLOTS.find((s) => s.key === key);

/** Entities that belong to a log sensor, by name: sensor.x_log → sensor.x_indtag, sensor.x_liste, script.x_registrer. */
export function related(entity, config = {}) {
  const base = String(entity || "").replace(/_log$/, "");
  return {
    intake: config.intake_entity || `${base}_indtag`,
    list: config.list_entity || `${base}_liste`,
    script: config.script || `script.${base.split(".")[1] || ""}_registrer`,
  };
}

export function cleanMedicines(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && m.name && m.id !== undefined && /^[\w-]+$/.test(String(m.id)))
    .map((m) => ({
      id: String(m.id), name: String(m.name), dose: m.dose ? String(m.dose) : "",
      slots: SLOTS.map((s) => s.key).filter((k) => Array.isArray(m.slots) && m.slots.includes(k)),
      max: Number(m.max) > 0 ? Number(m.max) : 0,
    }));
}

/** Medicines that get a counter: taken as needed, or allowed more often than their fixed times. */
export const countable = (medicines) => medicines.filter((m) => !m.slots.length || m.max > m.slots.length);

export function parsePick(s) {
  return String(s || "").split(",").map((p) => p.split(":")).filter((p) => p.length === 2 && p[0] && Number(p[1]) > 0).map(([id, q]) => [id, Number(q)]);
}

export const formatPick = (picks) => [...picks].map(([id, q]) => `${id}:${q}`).join(",");

/** One day as { "HH:MM": "id:qty,…" } with only well formed, non-empty entries, oldest first. */
export function cleanDay(raw) {
  const out = {};
  for (const t of Object.keys(raw || {}).filter((k) => TIME.test(k)).sort()) {
    const s = formatPick(parsePick(raw[t]));
    if (s) out[t] = s;
  }
  return out;
}

export function qtyInSlot(day, slot, id) {
  let n = 0;
  for (const [t, s] of Object.entries(day || {})) if (inRange(t, slot)) for (const [i, q] of parsePick(s)) if (i === id) n += q;
  return n;
}

export function qtyInDay(day, id) {
  return Object.values(day || {}).reduce((n, s) => n + parsePick(s).reduce((a, [i, q]) => a + (i === id ? q : 0), 0), 0);
}

/** The time a new tick in a slot is stored at: join what is there, else the opening of the box, else now, else a usual time. */
export function slotTime(slot, { day, openings = [], now, isToday }) {
  const existing = Object.keys(day || {}).filter((t) => inRange(t, slot)).sort();
  if (existing.length) return existing[existing.length - 1];
  const opened = openings.filter((t) => inRange(t, slot)).sort();
  if (opened.length) return opened[opened.length - 1];
  const t = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return isToday && inRange(t, slot) ? t : slot.fallback;
}

const withTime = (day, time, picks) => {
  const next = { ...day }; const s = formatPick(picks);
  if (s) next[time] = s; else delete next[time];
  return cleanDay(next);
};

/** Ticks (on) or unticks the given medicines in one slot. Returns the new day. */
export function setSlot(day, slot, ids, on, time) {
  let next = cleanDay(day);
  if (on) {
    const missing = ids.filter((id) => !qtyInSlot(next, slot, id));
    if (!missing.length) return next;
    const picks = new Map(parsePick(next[time]));
    for (const id of missing) picks.set(id, 1);
    return withTime(next, time, picks);
  }
  for (const [t, s] of Object.entries(next)) {
    if (!inRange(t, slot)) continue;
    const picks = new Map(parsePick(s));
    for (const id of ids) picks.delete(id);
    next = withTime(next, t, picks);
  }
  return next;
}

export function addOne(day, time, id) {
  const picks = new Map(parsePick(day?.[time]));
  picks.set(id, (picks.get(id) || 0) + 1);
  return withTime(cleanDay(day), time, picks);
}

/** Takes one away from the latest registration that has it. */
export function removeOne(day, id) {
  const next = cleanDay(day);
  const t = Object.keys(next).reverse().find((k) => parsePick(next[k]).some(([i]) => i === id));
  if (!t) return next;
  const picks = new Map(parsePick(next[t]));
  if (picks.get(id) > 1) picks.set(id, picks.get(id) - 1); else picks.delete(id);
  return withTime(next, t, picks);
}

/** The changes needed to turn one stored day into another: [{ time, value }], value "" removes the time. */
export function changes(before, after) {
  const a = cleanDay(before), b = cleanDay(after);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().filter((t) => a[t] !== b[t]).map((time) => ({ time, value: b[time] || "" }));
}

/** How far a day is: per slot { done, total }, whether every fixed dose is ticked, and whether anything is. */
export function progress(day, medicines) {
  const out = { complete: false, any: Object.keys(cleanDay(day)).length > 0 };
  let done = 0, total = 0;
  for (const slot of SLOTS) {
    const due = medicines.filter((m) => m.slots.includes(slot.key));
    const got = due.filter((m) => qtyInSlot(day, slot, m.id)).length;
    out[slot.key] = { done: got, total: due.length };
    done += got; total += due.length;
  }
  out.complete = total > 0 && done === total;
  return out;
}
