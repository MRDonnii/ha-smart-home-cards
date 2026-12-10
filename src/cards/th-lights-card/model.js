// th-lights-card: the parts without a DOM (config, counts, what the buttons change, the service calls), so they can be
// tested in Node. By Claude AI.

export const ZONES = ["inde", "ude", "jul"];
export const ZONE_LABEL = { alle: "Alle", inde: "Inde", ude: "Ude", jul: "Jul" };
const OFFLINE = new Set(["unavailable", "unknown"]);

/** The card's configuration with defaults; an entity may be given as a plain id. */
export function normalizeConfig(config) {
  const c = config || {};
  if (c.groups != null && !Array.isArray(c.groups)) throw new Error("groups skal være en liste");
  const groups = (c.groups || []).map((g, i) => {
    const zone = ZONES.includes(String(g?.zone || "").toLowerCase()) ? String(g.zone).toLowerCase() : "inde";
    const entities = (Array.isArray(g?.entities) ? g.entities : [])
      .map((e) => (typeof e === "string" ? { entity: e } : e || {}))
      .filter((e) => typeof e.entity === "string" && e.entity.includes("."))
      .map((e) => ({ entity: e.entity, name: e.name ? String(e.name) : "", icon: e.icon ? String(e.icon) : "", warning: e.warning ? String(e.warning) : "" }));
    return { index: i, name: g?.name ? String(g.name) : `Gruppe ${i + 1}`, icon: g?.icon ? String(g.icon) : zone === "ude" ? "mdi:outdoor-lamp" : zone === "jul" ? "mdi:pine-tree" : "mdi:lightbulb-group", zone, entities };
  });
  return {
    title: c.title == null ? "Lys" : String(c.title),
    quickActions: c.quick_actions !== false,
    groups,
  };
}

export const domainOf = (id) => String(id).split(".")[0];
export const isOffline = (st) => !st || OFFLINE.has(st.state);
export const isOn = (st) => st?.state === "on";

/** What a light can do beyond on/off. */
export function lightCaps(st) {
  const modes = st?.attributes?.supported_color_modes || [];
  const color = modes.some((m) => ["hs", "rgb", "rgbw", "rgbww", "xy"].includes(m));
  const temp = modes.includes("color_temp");
  const dim = domainOf(st?.entity_id || "") === "light" && (color || temp || modes.includes("brightness") || modes.includes("white"));
  const a = st?.attributes || {};
  return { dim, temp, color, minK: a.min_color_temp_kelvin || 2000, maxK: a.max_color_temp_kelvin || 6500 };
}

/** Brightness in % (1-100) or null. */
export function brightnessPct(st) {
  const b = Number(st?.attributes?.brightness);
  return isOn(st) && Number.isFinite(b) && b > 0 ? Math.max(1, Math.round((b / 255) * 100)) : null;
}

/** Every configured entity once, with the zones it is in. */
export function entityZones(cfg) {
  const map = new Map();
  for (const g of cfg.groups) for (const e of g.entities) {
    if (!map.has(e.entity)) map.set(e.entity, new Set());
    map.get(e.entity).add(g.zone);
  }
  return map;
}

export const zonesPresent = (cfg) => ZONES.filter((z) => cfg.groups.some((g) => g.zone === z && g.entities.length));

/** Lights on, total and per zone. `on(id)` says whether one is on (lets the card count what it is switching). */
export function countOn(cfg, on) {
  const out = { total: 0, inde: 0, ude: 0, jul: 0 };
  for (const [id, zones] of entityZones(cfg)) {
    if (!on(id)) continue;
    out.total += 1;
    for (const z of zones) out[z] += 1;
  }
  return out;
}

export const QUICK_ACTIONS = [
  { key: "inde_off", label: "Sluk alt inde", icon: "mdi:home-lightbulb-outline", zone: "inde", turn: "off" },
  { key: "ude_on", label: "Tænd udelys", icon: "mdi:outdoor-lamp", zone: "ude", turn: "on" },
  { key: "ude_off", label: "Sluk udelys", icon: "mdi:lightbulb-off-outline", zone: "ude", turn: "off" },
  { key: "all_off", label: "Sluk alt", icon: "mdi:power", zone: null, turn: "off" },
];

/** Quick action buttons that fit the configured zones. */
export const quickActionsFor = (cfg) => QUICK_ACTIONS.filter((a) => (a.zone ? zonesPresent(cfg).includes(a.zone) : cfg.groups.some((g) => g.entities.length)));

/** The entities a quick action would actually change (only reachable ones, only configured ones). */
export function actionTargets(cfg, action, states, on = (id) => isOn(states[id])) {
  const a = typeof action === "string" ? QUICK_ACTIONS.find((x) => x.key === action) : action;
  if (!a) return [];
  const out = [];
  for (const [id, zones] of entityZones(cfg)) {
    if (a.zone && !zones.has(a.zone)) continue;
    if (isOffline(states[id])) continue;
    if ((a.turn === "on") !== on(id)) out.push(id);
  }
  return out;
}

/** The entities a group switch changes: anything on → turn those off, else turn all on. */
export function groupTargets(group, states, on = (id) => isOn(states[id])) {
  const ids = [...new Set(group.entities.map((e) => e.entity))].filter((id) => !isOffline(states[id]));
  const anyOn = ids.some(on);
  return { turn: anyOn ? "off" : "on", ids: ids.filter((id) => on(id) === anyOn) };
}

const serviceDomain = (id) => (["light", "switch"].includes(domainOf(id)) ? domainOf(id) : "homeassistant");

/** turn_on/turn_off for many entities: one call per domain. */
export function turnCalls(ids, turn) {
  const by = new Map();
  for (const id of ids) {
    const d = serviceDomain(id);
    if (!by.has(d)) by.set(d, []);
    by.get(d).push(id);
  }
  return [...by].map(([domain, list]) => ({ domain, service: turn === "on" ? "turn_on" : "turn_off", data: { entity_id: list } }));
}

/** Undo: put each entity back to how it was ({ id: wasOn }). */
export function restoreCalls(snapshot) {
  const ids = Object.keys(snapshot);
  return [...turnCalls(ids.filter((id) => snapshot[id]), "on"), ...turnCalls(ids.filter((id) => !snapshot[id]), "off")];
}

export const toggleCall = (id) => ({ domain: serviceDomain(id), service: "toggle", data: { entity_id: id } });

/** The words under a lamp's name. */
export function stateText(st, pending) {
  if (pending) return pending.on ? "Tænder …" : "Slukker …";
  if (isOffline(st)) return "Ikke forbundet";
  if (!isOn(st)) return "Slukket";
  const pct = brightnessPct(st);
  return pct != null && lightCaps(st).dim ? `Tændt · ${pct} %` : "Tændt";
}

export const countText = (n) => (n === 0 ? "Alt lys er slukket" : `${n} lys tændt`);
export const groupText = (on, total) => (total === 0 ? "Ingen lys" : on === 0 ? "Alle slukket" : on === total ? (total === 1 ? "Tændt" : "Alle tændt") : `${on} af ${total} tændt`);

/** Toast after a bulk change, e.g. "Slukket 6 lys". */
export const doneText = (turn, n) => `${turn === "on" ? "Tændt" : "Slukket"} ${n} lys`;

/** Plain words for a colour temperature. */
export function tempWord(k) {
  if (k < 3200) return "Varm";
  if (k < 4600) return "Neutral";
  return "Kold";
}

export const COLOR_PRESETS = [
  { name: "Rød", rgb: [255, 60, 40] },
  { name: "Orange", rgb: [255, 140, 30] },
  { name: "Gul", rgb: [255, 215, 60] },
  { name: "Grøn", rgb: [60, 220, 90] },
  { name: "Blå", rgb: [50, 120, 255] },
  { name: "Lilla", rgb: [160, 80, 255] },
  { name: "Lyserød", rgb: [255, 90, 190] },
];

/** The glow colour of a lit lamp ("r,g,b"): its own colour if it reports one, else warm white. */
export function glowRgb(st) {
  const c = st?.attributes?.rgb_color;
  if (Array.isArray(c) && c.length === 3 && c.every((v) => Number.isFinite(v))) {
    // very pale colours look grey on the dark card: lean them towards warm white
    const [r, g, b] = c;
    return Math.min(r, g, b) > 200 ? "255,214,150" : `${r},${g},${b}`;
  }
  return "255,196,110";
}
