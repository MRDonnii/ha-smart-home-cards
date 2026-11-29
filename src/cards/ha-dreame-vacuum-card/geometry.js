// Kortgeometri og danske tekster til Dreame-kortet (Claude AI, 2026-11-29). Ren JS, testes i tests/dreame-vacuum-card.test.mjs.

/**
 * Affin omregning fra robottens koordinater til kortbilledets pixels ud fra integrationens tre kalibreringspunkter
 * ([{ vacuum: {x, y}, map: {x, y} }, …]). Returnerer en funktion (x, y) → { x, y } eller null, hvis punkterne mangler
 * eller ligger på en linje.
 */
export function calibrate(points) {
  if (!Array.isArray(points) || points.length < 3) return null;
  const [p1, p2, p3] = points;
  const v = [p1, p2, p3].map((p) => p?.vacuum);
  const m = [p1, p2, p3].map((p) => p?.map);
  if (v.some((p) => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) || m.some((p) => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null;
  const det = v[0].x * (v[1].y - v[2].y) - v[0].y * (v[1].x - v[2].x) + (v[1].x * v[2].y - v[2].x * v[1].y);
  if (Math.abs(det) < 1e-9) return null;
  // Løs [vx vy 1] · [a b c]ᵀ = mx for hver akse (Cramers regel).
  const solve = (t) => {
    const a = (t[0] * (v[1].y - v[2].y) - v[0].y * (t[1] - t[2]) + (t[1] * v[2].y - t[2] * v[1].y)) / det;
    const b = (v[0].x * (t[1] - t[2]) - t[0] * (v[1].x - v[2].x) + (v[1].x * t[2] - v[2].x * t[1])) / det;
    const c = (v[0].x * (v[1].y * t[2] - v[2].y * t[1]) - v[0].y * (v[1].x * t[2] - v[2].x * t[1]) + t[0] * (v[1].x * v[2].y - v[2].x * v[1].y)) / det;
    return [a, b, c];
  };
  const X = solve(m.map((p) => p.x));
  const Y = solve(m.map((p) => p.y));
  return (x, y) => ({ x: X[0] * x + X[1] * y + X[2], y: Y[0] * x + Y[1] * y + Y[2] });
}

/** Rummene fra kortkameraets `rooms`-attribut som [{ id, name, x, y }] (x/y i robottens koordinater). */
export function mapRooms(attrRooms, rename = {}) {
  if (!attrRooms || typeof attrRooms !== "object") return [];
  return Object.entries(attrRooms)
    .map(([key, r]) => {
      const id = Number(r?.room_id ?? key);
      const raw = String(r?.custom_name || r?.name || `Rum ${id}`);
      return { id, name: rename[raw] || raw, x: Number(r?.x), y: Number(r?.y), visible: r?.visibility !== "Hidden" };
    })
    .filter((r) => Number.isFinite(r.id) && r.visible)
    .sort((a, b) => a.name.localeCompare(b.name, "da"));
}

const LABELS = {
  // status / tilstand
  cleaning: "Gør rent", standby: "Klar", idle: "Klar", charging: "Lader", charging_completed: "Fuldt opladet", returning: "På vej hjem",
  paused: "Pause", sleeping: "Sover", docked: "I dock", washing: "Vasker moppen", drying: "Tørrer", mopping: "Mopper",
  sweeping: "Støvsug", sweeping_and_mopping: "Støvsug + mop", returning_to_wash: "Kører hjem og vasker", auto_emptying: "Tømmer",
  error: "Fejl", building: "Bygger kort", upgrading: "Opdaterer", clean_add_water: "Fylder vand", initial_deep_cleaning: "Første dybderengøring",
  station_cleaning: "Renser station", cruising: "Kører rundt", segment_cleaning: "Gør rum rent", zone_cleaning: "Gør zone rent",
  located: "Fundet", completed: "Færdig", installed: "OK", not_installed: "Mangler", enabled: "Til", disabled: "Fra",
  no_warning: "Ingen", no_error: "Ingen", not_available: "Ikke muligt", not_charging: "Lader ikke",
  // valg
  off: "Fra", on: "Til", routine_cleaning: "Rutine", deep_cleaning: "Dyb", vacuum_and_mop: "Støvsug + mop", mop_after_vacuum: "Mop efter støvsug", mop_after_vacuum: "Mop efter støvsug",
  quiet: "Stille", standard: "Standard", strong: "Stærk", turbo: "Turbo", slightly_dry: "Let fugtig", moist: "Fugtig", wet: "Våd",
  intelligent: "Intelligent", high_frequency: "Ofte", low_frequency: "Sjældent", adaptation: "Tilpasset", avoidance: "Undgå",
  daily: "Dagligt", high: "Høj", low: "Lav", medium: "Mellem", normal: "Normal", security: "Sikker",
  mopping_after_sweeping: "Mop efter", quick: "Hurtig", intensive: "Grundig", deep: "Dyb", mild: "Lun", warm: "Varm", hot: "Hed",
  light: "Let", by_area: "Efter areal", by_time: "Efter tid", by_room: "Efter rum", ignore: "Ignorer", cross: "Kør over",
};

/** Dansk tekst for en Dreame-værdi; ukendte værdier gøres læselige ("foo_bar" → "Foo bar"). */
export function label(value) {
  if (value == null) return "—";
  const s = String(value);
  if (LABELS[s]) return LABELS[s];
  if (/^\d+h$/.test(s)) return `${s.slice(0, -1)} t`;
  const t = s.replaceAll("_", " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
