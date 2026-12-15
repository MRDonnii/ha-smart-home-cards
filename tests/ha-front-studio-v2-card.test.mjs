import assert from "node:assert/strict";
import { evalCondition, evalConditions, collectConditionEntities } from "../src/cards/ha-front-studio-v2-card/conditions.js";
import { skyTheme, weatherCategory, timeOfDayFromSun, moonPhaseFraction } from "../src/cards/ha-front-studio-v2-card/sky-engine.js";
import { animatedWeatherSvg } from "../src/cards/ha-front-studio-v2-card/weather-icons.js";

// 1. Conditional & visibility evaluation
const mockHass = {
  states: {
    "input_boolean.new_person_card": { state: "on" },
    "binary_sensor.power_save_front": { state: "off" },
    "binary_sensor.pool_winter_lock": { state: "on" },
    "sensor.outdoor_temp": { state: "4.2" },
  },
};

assert.equal(evalCondition(mockHass, { condition: "state", entity: "input_boolean.new_person_card", state: "on" }), true);
assert.equal(evalCondition(mockHass, { condition: "state", entity: "input_boolean.new_person_card", state: "off" }), false);
assert.equal(evalCondition(mockHass, { condition: "state", entity: "binary_sensor.pool_winter_lock", state_not: "on" }), false);
assert.equal(evalCondition(mockHass, { condition: "state", entity: "binary_sensor.power_save_front", state_not: "on" }), true);
assert.equal(evalCondition(mockHass, { condition: "numeric_state", entity: "sensor.outdoor_temp", above: 2, below: 10 }), true);
assert.equal(evalCondition(mockHass, { condition: "numeric_state", entity: "sensor.outdoor_temp", above: 5 }), false);

assert.equal(
  evalConditions(mockHass, [
    { condition: "state", entity: "input_boolean.new_person_card", state: "on" },
    { condition: "state", entity: "binary_sensor.pool_winter_lock", state: "on" },
  ]),
  true,
);
assert.equal(
  evalConditions(mockHass, [
    { condition: "state", entity: "input_boolean.new_person_card", state: "on" },
    { condition: "state", entity: "binary_sensor.power_save_front", state: "on" },
  ]),
  false,
);

const collected = collectConditionEntities([
  { condition: "state", entity: "input_boolean.a", state: "on" },
  { condition: "or", conditions: [{ condition: "state", entity: "binary_sensor.b", state: "off" }] },
]);
assert.equal(collected.has("input_boolean.a"), true);
assert.equal(collected.has("binary_sensor.b"), true);

// 2. Sky engine palettes & time-of-day mapping
assert.equal(weatherCategory("lightning-rainy"), "storm");
assert.equal(weatherCategory("pouring"), "rain");
assert.equal(weatherCategory("fog"), "fog");
assert.equal(timeOfDayFromSun({ state: "below_horizon", attributes: { elevation: -12 } }, "cloudy"), "night");
assert.equal(timeOfDayFromSun({ state: "above_horizon", attributes: { elevation: 2, rising: true } }, "sunny"), "dawn");
assert.equal(timeOfDayFromSun({ state: "above_horizon", attributes: { elevation: 2, rising: false } }, "sunny"), "dusk");
assert.equal(timeOfDayFromSun({ state: "above_horizon", attributes: { elevation: 25 } }, "sunny"), "day");

const theme = skyTheme("rainy", { state: "above_horizon", attributes: { elevation: 18 } });
assert.equal(theme.cat, "rain");
assert.equal(theme.tod, "day");
assert.ok(theme.gradient.includes("linear-gradient"));
assert.ok(theme.accent.startsWith("#"));

const phase = moonPhaseFraction(new Date("2026-12-15T12:00:00Z"));
assert.ok(phase >= 0 && phase < 1);

// 3. Bespoke animated SVG weather icons cover all standard HA conditions
for (const cond of [
  "sunny",
  "clear-night",
  "partlycloudy",
  "cloudy",
  "rainy",
  "pouring",
  "snowy",
  "snowy-rainy",
  "hail",
  "fog",
  "windy",
  "windy-variant",
  "lightning",
  "lightning-rainy",
]) {
  const svg = animatedWeatherSvg(cond, { isNight: false });
  assert.ok(svg.includes("<svg") && svg.includes("</svg>"), `Missing SVG for ${cond}`);
  const mini = animatedWeatherSvg(cond, { isNight: true, mini: true });
  assert.ok(mini.includes("<svg"), `Missing mini SVG for ${cond}`);
}

console.log("ha-front-studio-v2-card tests passed");
