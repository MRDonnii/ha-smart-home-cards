// Pure logic for ticking off which medicines were taken. The intake sensor holds
// { "YYYY-MM-DD": { "HH:MM": "id:qty,id:qty" } }, the list sensor [{ id, name, dose, count, per_day }].
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const TIME = /^\d{2}:\d{2}$/;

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
    .map((m) => ({ id: String(m.id), name: String(m.name), dose: m.dose ? String(m.dose) : "", count: Number(m.count) > 0 ? Number(m.count) : 1, perDay: Number(m.per_day) > 0 ? Number(m.per_day) : 0 }));
}

export function parsePick(s) {
  return String(s || "").split(",").map((p) => p.split(":")).filter((p) => p.length === 2 && p[0] && Number(p[1]) > 0).map(([id, q]) => [id, Number(q)]);
}

export const formatPick = (picks) => [...picks].map(([id, q]) => `${id}:${q}`).join(",");

/** The intakes of one day, oldest first: [{ time, items: [[id, qty]] }]. */
export function intakesOf(taken, day) {
  return Object.entries(taken?.[day] || {})
    .filter(([t]) => TIME.test(t))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, s]) => ({ time, items: parsePick(s) }))
    .filter((x) => x.items.length);
}

export function totals(intakes) {
  const out = new Map();
  for (const x of intakes) for (const [id, q] of x.items) out.set(id, (out.get(id) || 0) + q);
  return out;
}

/** "Name, Name ×2"; a medicine that has left the list still shows as "Ukendt". */
export function itemText(items, medicines) {
  return items.map(([id, q]) => `${medicines.find((m) => m.id === id)?.name || "Ukendt"}${q > 1 ? ` ×${q}` : ""}`).join(", ");
}

/** The latest opening if it was within the last three hours, else now. */
export function defaultTime(times, now) {
  const mins = now.getHours() * 60 + now.getMinutes();
  const last = [...(times || [])].filter((t) => TIME.test(t) && minutes(t) <= mins).sort().pop();
  if (last && mins - minutes(last) <= 180) return last;
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}
