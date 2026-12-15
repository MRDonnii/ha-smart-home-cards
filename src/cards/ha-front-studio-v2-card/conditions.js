// Pure conditional & visibility evaluator matching Home Assistant Lovelace semantics.
// Supports state, state_not (string or array), numeric_state, and, or, not.

function matchValue(actual, expected) {
  if (Array.isArray(expected)) return expected.map(String).includes(String(actual));
  return String(actual) === String(expected);
}

export function evalCondition(hass, cond) {
  if (!cond || typeof cond !== "object") return true;
  const type = String(cond.condition || "state").toLowerCase();

  if (type === "and") {
    const list = Array.isArray(cond.conditions) ? cond.conditions : [];
    return list.every((c) => evalCondition(hass, c));
  }
  if (type === "or") {
    const list = Array.isArray(cond.conditions) ? cond.conditions : [];
    return list.some((c) => evalCondition(hass, c));
  }
  if (type === "not") {
    const list = Array.isArray(cond.conditions) ? cond.conditions : [];
    return !list.every((c) => evalCondition(hass, c));
  }

  const states = hass?.states || {};
  const entityObj = cond.entity ? states[cond.entity] : undefined;
  const state = entityObj?.state;

  if (type === "numeric_state") {
    const num = Number(state);
    if (!Number.isFinite(num)) return false;
    if (cond.above !== undefined && !(num > Number(cond.above))) return false;
    if (cond.below !== undefined && !(num < Number(cond.below))) return false;
    return true;
  }

  // Default: "state"
  if (!cond.entity) return true;
  if (cond.state !== undefined) {
    return state !== undefined && matchValue(state, cond.state);
  }
  if (cond.state_not !== undefined) {
    return state === undefined || !matchValue(state, cond.state_not);
  }
  return true;
}

export function evalConditions(hass, conditions) {
  if (!Array.isArray(conditions) || !conditions.length) return true;
  return conditions.every((c) => evalCondition(hass, c));
}

export function collectConditionEntities(conditions, out = new Set()) {
  if (!Array.isArray(conditions)) return out;
  for (const c of conditions) {
    if (!c || typeof c !== "object") continue;
    if (c.entity) out.add(c.entity);
    if (Array.isArray(c.conditions)) collectConditionEntities(c.conditions, out);
  }
  return out;
}
