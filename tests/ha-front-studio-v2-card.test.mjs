import assert from "node:assert/strict";
import { evalCondition, evalConditions, collectConditionEntities } from "../src/cards/ha-front-studio-v2-card/conditions.js";
import { skyTheme, weatherCategory, timeOfDayFromSun, moonPhaseFraction } from "../src/cards/ha-front-studio-v2-card/sky-engine.js";
import { animatedWeatherSvg } from "../src/cards/ha-front-studio-v2-card/weather-icons.js";
import { resolveActiveCamera, cameraDetections } from "../src/cards/ha-front-studio-v2-card/module-cameras.js";
import { extractHourlyPrices } from "../src/cards/ha-front-studio-v2-card/module-energy-price.js";

// 1. Conditional & visibility evaluation
const mockHass = {
  states: {
    "input_boolean.new_person_card": { state: "on" },
    "binary_sensor.power_save_front": { state: "off" },
    "binary_sensor.pool_winter_lock": { state: "on" },
    "sensor.outdoor_temp": { state: "4.2" },
    "sensor.active_cam_front": { state: "front_door" },
    "binary_sensor.front_person": { state: "on" },
    "sensor.price_current": {
      state: "1.2",
      attributes: {
        prices: [
          { start: "2026-12-15T12:00:00+01:00", price: 1.0 },
          { start: "2026-12-15T12:15:00+01:00", price: 1.4 },
          { start: "2026-12-15T12:30:00+01:00", price: 1.2 },
          { start: "2026-12-15T12:45:00+01:00", price: 1.2 },
        ],
      },
    },
    "binary_sensor.price_tomorrow": {
      state: "on",
      attributes: {
        prices: [{ start: "2026-12-16T03:00:00+01:00", price: 0.75 }],
      },
    },
    "sensor.price_forecasts": {
      state: "2026-12-15T12:00:00+01:00",
      attributes: {
        prices: [{ start: "2026-12-17T00:00:00+01:00", price: 1.33 }],
      },
    },
  },
};

assert.equal(evalCondition(mockHass, { condition: "state", entity: "input_boolean.new_person_card", state: "on" }), true);
assert.equal(evalCondition(mockHass, { condition: "state", entity: "input_boolean.new_person_card", state: "off" }), false);
assert.equal(evalCondition(mockHass, { condition: "state", entity: "binary_sensor.pool_winter_lock", state_not: "on" }), false);
assert.equal(evalCondition(mockHass, { condition: "state", entity: "binary_sensor.power_save_front", state_not: "on" }), true);
assert.equal(evalCondition(mockHass, { condition: "numeric_state", entity: "sensor.outdoor_temp", above: 2, below: 10 }), true);
assert.equal(evalConditions(mockHass, [{ condition: "state", entity: "input_boolean.new_person_card", state: "on" }]), true);

const collected = collectConditionEntities([
  { condition: "state", entity: "input_boolean.a", state: "on" },
  { condition: "or", conditions: [{ condition: "state", entity: "binary_sensor.b", state: "off" }] },
]);
assert.equal(collected.has("input_boolean.a"), true);
assert.equal(collected.has("binary_sensor.b"), true);

// 2. Camera selection & AI detections
const camMap = new Map([
  ["front_door", { key: "front_door", name: "Front Door", entity: "camera.front", detections: { person: "binary_sensor.front_person" } }],
  ["driveway", { key: "driveway", name: "Driveway", entity: "camera.driveway", detections: {} }],
]);
const resolved = resolveActiveCamera(mockHass, { selector_entity: "sensor.active_cam_front", fallback_camera: "driveway" }, camMap, null);
assert.equal(resolved.key, "front_door");
const manual = resolveActiveCamera(mockHass, { selector_entity: "sensor.active_cam_front", fallback_camera: "driveway" }, camMap, "driveway");
assert.equal(manual.key, "driveway");
const dets = cameraDetections(mockHass, resolved);
assert.equal(dets.length, 1);
assert.equal(dets[0].key, "person");

// 3. Quarter-hour price aggregation to hourly averages (today + tomorrow)
const { today, tomorrow } = extractHourlyPrices(
  mockHass,
  {
    classic: {
      stromligning_current: "sensor.price_current",
      stromligning_tomorrow: "binary_sensor.price_tomorrow",
      stromligning_forecast: "sensor.price_forecasts",
    },
  },
  new Date("2026-12-15T12:10:00+01:00"),
);
assert.equal(today.length, 1);
assert.equal(today[0].hour, 12);
assert.ok(Math.abs(today[0].price - 1.2) < 0.001);
assert.equal(tomorrow.length, 1);
assert.equal(tomorrow[0].hour, 3);
assert.equal(tomorrow[0].price, 0.75);

// 4. Sky engine palettes & weather icons
assert.equal(weatherCategory("lightning-rainy"), "storm");
assert.equal(timeOfDayFromSun({ state: "below_horizon", attributes: { elevation: -12 } }, "cloudy"), "night");
const theme = skyTheme("rainy", { state: "above_horizon", attributes: { elevation: 18 } });
assert.ok(theme.gradient.includes("linear-gradient"));
assert.ok(moonPhaseFraction(new Date("2026-12-15T12:00:00Z")) >= 0);

for (const cond of ["sunny", "clear-night", "partlycloudy", "cloudy", "rainy", "pouring", "snowy", "fog", "windy", "lightning-rainy"]) {
  assert.ok(animatedWeatherSvg(cond).includes("<svg"));
}

console.log("ha-front-studio-v2-card tests passed");
