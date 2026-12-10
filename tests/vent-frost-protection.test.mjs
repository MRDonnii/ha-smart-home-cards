// The ventilation tile's snowflake while the unit's own frost protection is active (informational, never a fault).
import { test } from "node:test";
import assert from "node:assert/strict";
import { installFakeDom } from "./helpers/fake-dom.mjs";
installFakeDom();
await import("../src/cards/ha-home-status-grid-card/ha-home-status-grid-card.js");

const tile = (states, cfg) => {
  const t = Object.create(customElements.get("ha-home-status-card").prototype);
  t._hass = { states: Object.fromEntries(Object.entries(states).map(([k, v]) => [k, { state: v, attributes: {} }])) };
  return t.ventView({ entity: "sensor.vent_level", frost_protection_entity: "binary_sensor.vent_frost_protect", ...cfg });
};

test("snowflake only while the frost protection is on, and it is no fault", () => {
  const on = tile({ "sensor.vent_level": "3", "binary_sensor.vent_frost_protect": "on" });
  assert.equal(on.frostProtect, true);
  assert.equal(on.frostTitle, "Frostsikring: tilluften skruet ned");
  assert.equal(on.level, "");
  assert.doesNotMatch(on.color, /ef4444|f59e0b|danger|warning/);
  assert.equal(tile({ "sensor.vent_level": "3", "binary_sensor.vent_frost_protect": "off" }).frostProtect, false);
  assert.equal(tile({ "sensor.vent_level": "3" }, { frost_protection_entity: undefined }).frostProtect, false);
});

test("optional supply percent is added to the tooltip", () => {
  const v = tile({ "sensor.vent_level": "3", "binary_sensor.vent_frost_protect": "on", "sensor.vent_supply": "60" }, { frost_supply_entity: "sensor.vent_supply" });
  assert.equal(v.frostTitle, "Frostsikring: tilluften skruet ned til 60 %");
});
