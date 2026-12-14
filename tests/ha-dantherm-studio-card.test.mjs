import test from "node:test";
import assert from "node:assert/strict";
import {
  airColour,
  airRange,
  buildSnapshot,
  bypassOpenShare,
  bypassTravel,
  coolBlocked,
  frostLockOf,
  frostRefusal,
  stepDown,
  stepUp,
  ventilationValue,
  waterPath,
} from "../src/cards/ha-dantherm-studio-card/dantherm-studio-model.js";
import { ROUTE_EXTRACT_BYPASS, ROUTE_EXTRACT_CORE, ROUTE_SUPPLY, buildUnitCutawaySvg } from "../src/cards/ha-dantherm-studio-card/dantherm-studio-svg.js";
import { DanthermFluidEngine, STAGE_H, STAGE_W } from "../src/cards/ha-dantherm-studio-card/dantherm-studio-fluid.js";
import {
  renderHeroSkyline,
  renderMonthsPanel,
  renderTempsChart,
  renderUsagePanel,
} from "../src/cards/ha-dantherm-studio-card/dantherm-studio-charts.js";

test("frostLockOf enforces floor and blocks off when hvac_modes omits off", () => {
  const lock = frostLockOf({ hvac_modes: ["heat"], min_temp: 18, frost_lock_reason: "Frost ude" });
  assert.equal(lock.locked, true);
  assert.equal(lock.floor, 18);
  assert.equal(stepDown(18.5, lock, 0.5), 18);
  assert.equal(stepDown(18, lock, 0.5), 18);
  assert.equal(stepUp("off", lock, 0.5), 18);
  assert.ok(frostRefusal("off", lock));
  assert.ok(frostRefusal(17.5, lock));
  assert.equal(frostRefusal(18, lock), null);
  assert.equal(coolBlocked(lock, "unknown"), true);
});

test("frostLockOf allows off when hvac_modes includes off", () => {
  const lock = frostLockOf({ hvac_modes: ["off", "heat"], min_temp: 10 });
  assert.equal(lock.locked, false);
  assert.equal(stepDown(10, lock, 1), "off");
  assert.equal(frostRefusal("off", lock), null);
  assert.equal(coolBlocked(lock, "unknown"), false);
  assert.equal(coolBlocked(lock, "unavailable"), true);
});

test("bypassTravel and bypassOpenShare calculate damper progress", () => {
  const opening = bypassTravel({ raw: 64, requestOn: true, seconds: 90, total: 180 });
  assert.equal(opening.direction, "opening");
  assert.equal(opening.percent, 50);
  assert.equal(opening.remainingSeconds, 90);
  assert.equal(bypassOpenShare(opening, false), 0.5);

  const closing = bypassTravel({ raw: 32, requestOn: false, seconds: 45, total: 180 });
  assert.equal(closing.direction, "closing");
  assert.equal(closing.percent, 25);
  assert.equal(bypassOpenShare(closing, true), 0.75);

  assert.equal(bypassOpenShare(null, false), 0);
  assert.equal(bypassOpenShare(null, true), 1);
});

test("ventilationValue computes net savings and recovery factor", () => {
  const res = ventilationValue({ rec: 12, el: 0.6, aft: 4 }, 0.8, 2.5);
  assert.equal(Number(res.saved.toFixed(2)), 9.6);
  assert.equal(Number(res.cost.toFixed(2)), 1.5);
  assert.equal(Number(res.net.toFixed(2)), 8.1);
  assert.equal(Number(res.factor.toFixed(1)), 20);
});

test("buildSnapshot integrates unit entities, frost lock, Shelly pulse and learning model", () => {
  const hass = {
    states: {
      "sensor.example_out": { state: "-2.0", attributes: {} },
      "sensor.example_sup": { state: "22.4", attributes: {} },
      "sensor.example_ext": { state: "21.8", attributes: {} },
      "sensor.example_exh": { state: "0.1", attributes: {} },
      "sensor.example_before": { state: "16.2", attributes: {} },
      "sensor.example_sup_pct": { state: "39", attributes: {} },
      "sensor.example_ext_pct": { state: "40", attributes: {} },
      "sensor.example_sup_rpm": { state: "1493", attributes: {} },
      "sensor.example_ext_rpm": { state: "1518", attributes: {} },
      "sensor.example_eff": { state: "76.6", attributes: {} },
      "sensor.example_rec_w": { state: "1106", attributes: {} },
      "sensor.example_water_flow": { state: "51.4", attributes: {} },
      "sensor.example_water_ret": { state: "21.3", attributes: {} },
      "binary_sensor.example_afterheat": { state: "on", attributes: {} },
      "climate.example_afterheat": {
        state: "heat",
        attributes: {
          hvac_modes: ["heat"],
          min_temp: 18,
          temperature: 22.5,
          current_temperature: 22.4,
          target_temp_step: 0.5,
          valve_percent: 16,
          valve_effective_percent: 13.8,
          valve_pulse_active: true,
          valve_pulse_low_percent: 11,
          valve_pulse_high_percent: 16,
          valve_pulse_duty: 54,
          valve_pulse_period_s: 20,
          valve_controller: "shelly",
          hac1_level: 3,
          model_state: "ready",
          learning_progress: 100,
          learning_text: "Klar",
        },
      },
    },
  };
  const cfg = {
    entities: {
      outdoor_temperature: "sensor.example_out",
      supply_temperature: "sensor.example_sup",
      extract_temperature: "sensor.example_ext",
      exhaust_temperature: "sensor.example_exh",
      afterheat_before: "sensor.example_before",
      supply_fan_percent: "sensor.example_sup_pct",
      extract_fan_percent: "sensor.example_ext_pct",
      supply_fan_rpm: "sensor.example_sup_rpm",
      extract_fan_rpm: "sensor.example_ext_rpm",
      supply_recovery: "sensor.example_eff",
      recovered_heat: "sensor.example_rec_w",
      water_flow: "sensor.example_water_flow",
      water_return: "sensor.example_water_ret",
      afterheat_active: "binary_sensor.example_afterheat",
      afterheat_climate: "climate.example_afterheat",
    },
  };

  const snap = buildSnapshot(hass, cfg);
  assert.equal(snap.running, true);
  assert.equal(snap.sceneMood, "frost");
  assert.equal(snap.afterheat.lock.locked, true);
  assert.equal(snap.afterheat.valvePercent, 16);
  assert.equal(snap.afterheat.valveEffective, 13.8);
  assert.equal(snap.afterheat.pulseActive, true);
  assert.equal(snap.afterheat.model.word, "Klar");
  assert.equal(Number(snap.afterheat.waterDelta.toFixed(1)), 30.1);

  const svg = buildUnitCutawaySvg("dt_test", { showAfterheat: true, showWater: true, showBus: true });
  assert.ok(svg.includes("dt-rotor-supply"));
  assert.ok(svg.includes("dt-rotor-extract"));
  assert.ok(svg.includes("dt-damper-blade"));
  assert.ok(svg.includes("hch-filter-pulse-halo"));
  assert.ok(svg.includes("hch-heatmap-layer"));
  assert.ok(svg.includes("dt-ah-valve") && svg.includes("dt-valve-arc"));
  assert.ok(svg.includes("hch-bypass-channel-glow"));
  assert.ok(svg.includes("dt-core-medallion"));
  assert.ok(svg.includes("dt-leaders") && svg.includes(">T2AH<") && svg.includes(">T2<"));
  assert.ok(svg.includes(">P1<") && svg.includes(">P2<") && svg.includes(">P3<") && svg.includes(">P4<"));
  assert.ok(ROUTE_EXTRACT_BYPASS.includes("388") && ROUTE_EXTRACT_CORE.includes("262") && ROUTE_SUPPLY.includes("262"));
  assert.equal(STAGE_W, 1210);
  assert.equal(STAGE_H, 422);
  assert.equal(typeof DanthermFluidEngine, "function");
  const rng = airRange([-2, 22]);
  assert.notEqual(airColour(-2, "#000", rng), airColour(22, "#000", rng));
  assert.equal(waterPath(51, 21).flow, "#ef4444");
  assert.equal(waterPath(51, 21).ret, "#3b82f6");

  const now = Date.now();
  const sampleDays = Array.from({ length: 7 }, (_, i) => ({ start: now - (6 - i) * 86400000, rec: 10 + i, aft: 3, el: 0.6 }));
  const sampleTemps = Array.from({ length: 12 }, (_, i) => ({ start: now - (11 - i) * 3600000, outdoor: -2, before: 16, supply: 22, extract: 21 }));
  assert.ok(renderHeroSkyline(sampleDays).includes("dt-sky-bar"));
  assert.ok(renderUsagePanel({ days: sampleDays, months: sampleDays }, snap, { usageMetric: "rec", usageRange: "week" }).includes("dt-usage-svg"));
  assert.ok(renderTempsChart(sampleTemps, snap.temps).includes("dt-tplot"));
  assert.ok(renderMonthsPanel(sampleDays, 0.8, 2.5).includes("dt-mrow"));
});
