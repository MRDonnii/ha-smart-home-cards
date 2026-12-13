import assert from "node:assert/strict";
import {
  inferAnimationPhase,
  resolveApplianceState,
  formatPower,
  formatDurationMinutes,
} from "../src/cards/ha-appliances-card/appliances-model.js";
import {
  renderApplianceMachineSvg,
  renderMiniMachineSvg,
  renderPowerCurveSvg,
  downsampleCurve,
} from "../src/cards/ha-appliances-card/appliances-svg.js";
import { renderMachineCardHtml } from "../src/cards/ha-appliances-card/appliances-render.js";

// 1. Formatting helpers
assert.equal(formatPower(0), "0 W");
assert.equal(formatPower(4.2), "4,2 W");
assert.equal(formatPower(1897.4), "1.897 W");
assert.equal(formatDurationMinutes(125), "2 t 5 min");
assert.equal(formatDurationMinutes(42), "42 min");

// 2. Phase physics inference
assert.equal(inferAnimationPhase("washer", "running", 1950, "Heating", 20), "heating");
assert.equal(inferAnimationPhase("washer", "running", 320, "Spinning", 90), "spin");
assert.equal(inferAnimationPhase("dryer", "running", 880, "Drying", 50), "drying");
assert.equal(inferAnimationPhase("dryer", "running", 120, "Anti-wrinkle", 92), "cool");
assert.equal(inferAnimationPhase("dishwasher", "running", 65, "Drying", 85), "steam");
assert.equal(inferAnimationPhase("dishwasher", "done", 0, "", 100), "done");

// 3. Full WashData state resolution (entities + WS snapshot)
const mockHass = {
  states: {
    "sensor.demo_washer_state": {
      state: "running",
      attributes: {
        sub_state: "Heating",
        envelope_position: 0.34,
        maintenance_due: ["Rens fnugfilter"],
      },
    },
    "binary_sensor.demo_washer_running": { state: "on" },
    "sensor.demo_washer_power": { state: "1940" },
    "sensor.demo_washer_program": {
      state: "Bomuld 60",
      attributes: {
        active_phase: "Heating",
        reference_profile: [
          [0, 15],
          [600, 1950],
          [1800, 180],
          [4200, 480],
          [5400, 5],
        ],
        phase_ranges: [
          { name: "Heating", start_pct: 0, end_pct: 35 },
          { name: "Main Wash", start_pct: 35, end_pct: 75 },
          { name: "Spinning", start_pct: 75, end_pct: 100 },
        ],
      },
    },
    "sensor.demo_washer_progress": { state: "36" },
    "sensor.demo_washer_time_remaining": { state: "58" },
    "sensor.demo_washer_end_time": { state: "23:42" },
    "sensor.demo_washer_est_cost": { state: "3.45" },
    "select.demo_washer_program": {
      state: "auto_detect",
      attributes: { options: ["auto_detect", "Bomuld 40", "Bomuld 60", "Kvik"] },
    },
    "button.demo_washer_force_end": { state: "unknown" },
  },
};

const mockWs = {
  entryId: "demo_entry_1",
  device: {
    detector_state: "running",
    current_program: "Bomuld 60",
    suggestions_count: 3,
    feedback_count: 5,
    match_choices: ["Bomuld 60", "Bomuld 40"],
  },
  matchDebug: {
    confidence: 0.84,
    ambiguous: true,
    candidates: [
      { name: "Bomuld 60", score: 0.84 },
      { name: "Bomuld 40", score: 0.81 },
    ],
  },
  powerHistory: {
    cycle_active: true,
    cycle_elapsed_s: 1620,
    live: [
      [0, 12],
      [300, 85],
      [900, 1940],
      [1620, 1910],
    ],
  },
  suggestions: [{ key: "off_delay", value: 180, reason: "Test suggestion" }],
  profiles: [
    { name: "Bomuld 60", sample_count: 14, avg_duration: 7200 },
    { name: "Kvik", sample_count: 0, avg_duration: 1800 },
  ],
  cycles: [
    { id: "c1", start_time: "2026-12-13T10:00:00Z", duration: 7100, energy_wh: 920, max_power: 1980, profile_name: null, status: "completed" },
  ],
};

const item = {
  name: "Vaskemaskine",
  subtitle: "Bryggers",
  kind: "washer",
  entity: "sensor.demo_washer_state",
  running_entity: "binary_sensor.demo_washer_running",
  plug_power_entity: "sensor.demo_washer_power",
  program_entity: "sensor.demo_washer_program",
  program_select_entity: "select.demo_washer_program",
  progress_entity: "sensor.demo_washer_progress",
  time_remaining_entity: "sensor.demo_washer_time_remaining",
  end_time_entity: "sensor.demo_washer_end_time",
  estimated_cost_entity: "sensor.demo_washer_est_cost",
  force_end_entity: "button.demo_washer_force_end",
};

const m = resolveApplianceState(mockHass, item, mockWs);
assert.equal(m.mode, "running");
assert.equal(m.animPhase, "heating");
assert.equal(m.confidencePct, 84);
assert.equal(m.isAmbiguous, true);
assert.equal(m.suggestionsCount, 3);
assert.equal(m.maintenanceDue, true);
assert.equal(m.referenceCurve.length, 5);
assert.equal(m.liveCurve.length, 4);
assert.ok(m.liveEnergyKwh > 0);

// 4. SVG & Card rendering smoke checks across all 3 machine types
for (const kind of ["washer", "dryer", "dishwasher", "generic"]) {
  const svg = renderApplianceMachineSvg({ ...m, kind }, `t-${kind}`);
  assert.ok(svg.includes("<svg"), `missing svg for ${kind}`);
  const mini = renderMiniMachineSvg({ ...m, kind }, `tm-${kind}`);
  assert.ok(mini.includes("<svg"), `missing mini svg for ${kind}`);
}

const curveHtml = renderPowerCurveSvg(m, "t-curve");
assert.ok(curveHtml.includes("curve-svg"), "power curve should render");
assert.ok(curveHtml.includes("Forventet forløb"), "reference curve legend should appear");

const cardHtml = renderMachineCardHtml(m, 0, "t-card", {
  showChart: true,
  showPhases: true,
  showStudio: true,
  uiState: { open: true, tab: "match" },
});
assert.ok(cardHtml.includes("Tvetydigt match"), "ambiguity badge should render");
assert.ok(cardHtml.includes("WashData er i tvivl"), "quick choice buttons should render");
assert.ok(cardHtml.includes("Anvend alle 1 WashData-forslag"), "apply suggestions button should render");
assert.ok(cardHtml.includes("Rens fnugfilter"), "maintenance task should render");

// 5. Regression: active_delay sensor with device_class=running must NEVER override active running mode
const delayOverlapHass = {
  states: {
    "sensor.demo_washer_state": { state: "running", attributes: { sub_state: "Running" } },
    "binary_sensor.demo_washer_running": { state: "on" },
    "binary_sensor.demo_washer_active_delay": { state: "on", attributes: { device_class: "running" } },
    "sensor.demo_washer_power": { state: "1980" },
    "sensor.demo_washer_status": { state: "Vask i gang" },
  },
};
const mDelayOverlap = resolveApplianceState(delayOverlapHass, {
  name: "Vaskemaskine",
  kind: "washer",
  entity: "sensor.demo_washer_state",
  running_entity: "binary_sensor.demo_washer_running",
  delay_entity: "binary_sensor.demo_washer_active_delay",
  plug_power_entity: "sensor.demo_washer_power",
  status_entity: "sensor.demo_washer_status",
});
assert.equal(mDelayOverlap.mode, "running", "active_delay must not override running state");
assert.equal(mDelayOverlap.animPhase, "heating", "heating animation must engage at 1980 W");

// 6. Downsampling preserves length cap
const dense = Array.from({ length: 500 }, (_, i) => [i * 10, (i % 50) * 40]);
assert.equal(downsampleCurve(dense, 80).length, 80);

console.log("ha-appliances-studio tests OK");
