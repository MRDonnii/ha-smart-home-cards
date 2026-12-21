import assert from "node:assert/strict";
import { evaluateEnvironment, evaluateRoom, kelvinToRgb, lightRgb, summarizeHouse } from "../src/cards/ha-room-studio-card/room-model.js";
import {
  buildAcWindTunnelSvg,
  buildChartSvg,
  buildCo2ChartSvg,
  buildMiniGaugeSvg,
  buildOrbitalThermostatSvg,
  buildRoomDioramaSvg,
  buildThermalFlowSvg,
  co2Zone,
  inferSceneKind,
  summarizeCo2History,
} from "../src/cards/ha-room-studio-card/room-scenes.js";

const now = Date.parse("2026-12-13T20:00:00Z");

const mockHass = {
  states: {
    "sensor.living_temp": { state: "21.4", attributes: { unit_of_measurement: "°C" } },
    "sensor.living_hum": { state: "48", attributes: { unit_of_measurement: "%" } },
    "sensor.living_comfort": { state: "21.8" },
    "sensor.living_mould": { state: "12" },
    "climate.living": { state: "heat", attributes: { current_temperature: 21.4, temperature: 22.0, hvac_action: "heating" } },
    "climate.living_ac": {
      state: "heat",
      attributes: {
        current_temperature: 21.6, temperature: 23, fan_mode: "Turbo",
        hvac_modes: ["off", "heat", "cool", "dry", "fan_only"],
        fan_modes: ["auto", "Silent", "low", "medium", "high", "Turbo"],
      },
    },
    "sensor.living_ac_power": { state: "640" },
    "sensor.living_ac_heat": { state: "2420" },
    "sensor.living_ac_cop": { state: "3.8" },
    "sensor.living_ac_filter": { state: "460" },
    "switch.living_ac_turbo": { state: "on" },
    "sensor.living_valve": { state: "45" },
    "sensor.living_rad_power": { state: "520" },
    "sensor.living_rad_cost": { state: "312" },
    "light.living_all": { state: "on", attributes: { brightness: 179, color_temp_kelvin: 2700, supported_color_modes: ["color_temp"] } },
    "light.living_lamp_1": { state: "on", attributes: { brightness: 204, rgb_color: [255, 160, 80], supported_color_modes: ["rgb"] } },
    "light.living_lamp_2": { state: "off", attributes: { supported_color_modes: ["brightness"] } },
    "binary_sensor.living_presence": { state: "on", last_changed: "2026-12-13T19:58:00Z" },
    "binary_sensor.living_window": { state: "on", attributes: { friendly_name: "Terrassedør", device_class: "door" } },
    "sensor.living_co2": { state: "820", attributes: { unit_of_measurement: "ppm" } },
    "sensor.living_lux": { state: "8", attributes: { unit_of_measurement: "lx" } },
    "input_number.living_lux_thresh": { state: "25" },
    "input_select.living_profile": { state: "Automatisk", attributes: { options: ["Automatisk", "Klar", "Dæmpet", "Natlys"] } },
    "media_player.living_tv": { state: "playing", attributes: { media_title: "Film", volume_level: 0.45, friendly_name: "TV" } },
    "sensor.living_bat": { state: "15", attributes: { friendly_name: "Vindue battery" } },
    "sensor.kitchen_temp": { state: "20.2" },
    "light.kitchen_all": { state: "off" },
    "binary_sensor.kitchen_presence": { state: "off", last_changed: "2026-12-13T19:45:00Z" },
    "lock.back_door": { state: "unlocked", attributes: { friendly_name: "Bagdør" } },
  },
};

const livingCfg = {
  name: "Stue",
  icon: "mdi:sofa-outline",
  temperature: "sensor.living_temp",
  humidity: "sensor.living_hum",
  comfort: "sensor.living_comfort",
  mould: "sensor.living_mould",
  climate: "climate.living",
  ac: {
    name: "Stue",
    climate: "climate.living_ac",
    input: "sensor.living_ac_power",
    output: "sensor.living_ac_heat",
    cop: "sensor.living_ac_cop",
    filter_hours: "sensor.living_ac_filter",
    filter_alarm: 500,
    turbo: "switch.living_ac_turbo",
  },
  optimization: { valve: "sensor.living_valve", output: "sensor.living_rad_power", cost: "sensor.living_rad_cost" },
  light: "light.living_all",
  lights: ["light.living_lamp_1", "light.living_lamp_2"],
  presence: "binary_sensor.living_presence",
  openings: ["binary_sensor.living_window"],
  co2: "sensor.living_co2",
  lux: "sensor.living_lux",
  lux_threshold: "input_number.living_lux_thresh",
  profile: "input_select.living_profile",
  media: [{ entity: "media_player.living_tv", name: "TV" }],
  batteries: ["sensor.living_bat"],
};

const living = evaluateRoom(livingCfg, mockHass, now);
assert.equal(living.anyLightOn, true);
assert.equal(living.ac.active, true);
assert.equal(living.ac.cop, 3.8);
assert.equal(living.opt.valve, 45);
assert.equal(living.comfortTemp, 21.8);

const kitchen = evaluateRoom({
  name: "Køkken",
  icon: "mdi:countertop-outline",
  temperature: "sensor.kitchen_temp",
  light: "light.kitchen_all",
  presence: "binary_sensor.kitchen_presence",
  locks: [{ entity: "lock.back_door", label: "Bagdør" }],
}, mockHass, now);

const summary = summarizeHouse([living, kitchen]);
assert.equal(summary.acActiveCount, 1);
assert.equal(summary.totalHeatW, 520 + 2420);

assert.equal(inferSceneKind(livingCfg), "living");
assert.equal(inferSceneKind({ icon: "mdi:garage-variant" }), "garage");
assert.equal(inferSceneKind({ outdoor: true }), "outdoor");
assert.ok(buildRoomDioramaSvg(livingCfg, "t1").includes("sc-stove"));
assert.ok(buildRoomDioramaSvg({ outdoor: true }, "t2").includes("outdoor-svg"));
assert.ok(buildThermalFlowSvg(living).includes("tf-pulse heat"));
assert.ok(buildAcWindTunnelSvg(living.ac).includes("ac-tunnel active tone-heat fast"));
assert.ok(buildOrbitalThermostatSvg(21.4, 22.0, true).includes("dial-svg heating"));
assert.ok(buildMiniGaugeSvg(850, 1600, "#34d399").includes("aq-ring"));
assert.ok(buildChartSvg([{ t: now - 3600_000, v: 20.5 }, { t: now, v: 21.4 }], "c1").includes("<path"));
assert.ok(kelvinToRgb(2700)[0] > kelvinToRgb(2700)[2]);
assert.deepEqual(lightRgb({ attributes: { rgb_color: [10, 20, 30] } }), [10, 20, 30]);

// Circadian environment, zone-reactive lighting & thermal heatmap profile
const goldenEnv = evaluateEnvironment({
  states: {
    "sun.sun": { state: "above_horizon", attributes: { elevation: 6, azimuth: 255, rising: false } },
    "weather.forecast_home": { entity_id: "weather.forecast_home", state: "rainy", attributes: { temperature: 7.4 } },
  },
}, now);
assert.equal(goldenEnv.phase, "golden");
assert.equal(goldenEnv.isRaining, true);
assert.ok(goldenEnv.daylight > 0.3 && goldenEnv.daylight < 0.9);
assert.equal(living.thermal.valvePct, 45);
assert.ok(living.thermal.heatW > 0);
assert.ok(living.zones.ceiling > 0);
assert.ok(buildRoomDioramaSvg(livingCfg, "t3").includes("sc-sunshaft"));
assert.ok(buildRoomDioramaSvg(livingCfg, "t4").includes("sc-hearth-wash"));

// 24h color-zoned CO2 history chart & summary
const co2Pts = [
  { t: now - 6 * 3600_000, v: 520 },
  { t: now - 4 * 3600_000, v: 880 },
  { t: now - 2 * 3600_000, v: 1240 },
  { t: now - 1 * 3600_000, v: 1120 },
  { t: now, v: 640 },
];
const cs = summarizeCo2History(co2Pts);
assert.equal(cs.max, 1240);
assert.equal(cs.tone, "high");
assert.ok(cs.highMin >= 60);
assert.equal(co2Zone(550).key, "good");
assert.equal(co2Zone(880).key, "mod");
assert.equal(co2Zone(1150).key, "high");
assert.ok(buildCo2ChartSvg(co2Pts, "c2").includes("co2-thresh high"));

// Room reset / off actions, normalized profile options & needsReset detection
const resetHass = {
  states: {
    ...mockHass.states,
    "input_select.garage_profile": { state: "Gaming", attributes: { options: ["Adaptiv", "PC", "Gaming"] } },
    "input_boolean.garage_override": { state: "on" },
    "timer.garage_override_timer": { state: "active" },
  },
};
const resetRoom = evaluateRoom({
  name: "Garage",
  icon: "mdi:garage-variant",
  profile: "input_select.garage_profile",
  profile_options: [{ option: "Adaptiv", label: "Normal" }, "PC", "Gaming"],
  override: "input_boolean.garage_override",
  timer: ["timer.garage_override_timer"],
  room_off_action: { service: "script.room_off_temp", data: { room: "garage" } },
  room_reset_action: { service: "script.room_reset_auto", data: { room: "garage" }, default_profile: "Adaptiv" },
}, resetHass, now);
assert.equal(resetRoom.defaultProfile, "Adaptiv");
assert.equal(resetRoom.profileNonDefault, true);
assert.equal(resetRoom.overrideOn, true);
assert.equal(resetRoom.timerActive, true);
assert.equal(resetRoom.needsReset, true);
assert.equal(resetRoom.profileOptions[0].option, "Adaptiv");
assert.equal(resetRoom.profileOptions[0].label, "Normal");
assert.equal(resetRoom.roomOffAction.service, "script.room_off_temp");
assert.equal(resetRoom.roomResetAction.service, "script.room_reset_auto");

// Floor heating return-pipe probe + active heating status
const fhHass = {
  states: {
    "sensor.bath_temp": { state: "23.5" },
    "sensor.bath_floor_return": { state: "31.2" },
    "binary_sensor.bath_floor_active": { state: "on" },
    "sensor.wc_temp": { state: "22.8" },
    "sensor.wc_floor_return": { state: "24.1" },
    "binary_sensor.wc_floor_active": { state: "off" },
  },
};
const bathCfg = {
  name: "Bad",
  icon: "mdi:shower-head",
  temperature: "sensor.bath_temp",
  floor_heating: { temperature: "sensor.bath_floor_return", active: "binary_sensor.bath_floor_active" },
};
const bathEv = evaluateRoom(bathCfg, fhHass, now);
assert.equal(bathEv.floorHeating.active, true);
assert.equal(bathEv.floorHeating.temp, 31.2);
assert.ok(Math.abs(bathEv.floorHeating.delta - 7.7) < 0.01);
assert.equal(bathEv.isHeating, true);
assert.ok(bathEv.telemetry.some((t) => t.id === "floor_heat" && t.tone === "heat"));
assert.ok(buildRoomDioramaSvg(bathCfg, "fh1").includes("sc-fh-coil"));

const wcEv = evaluateRoom({
  name: "WC",
  icon: "mdi:toilet",
  temperature: "sensor.wc_temp",
  floor_heating: { temperature: "sensor.wc_floor_return", active: "binary_sensor.wc_floor_active" },
}, fhHass, now);
assert.equal(wcEv.floorHeating.active, false);
assert.equal(wcEv.isHeating, false);
assert.equal(wcEv.floorHeating.power, 0);

// Gaming must follow real power draw / active sensor rather than an always-on smartplug switch
const gamingCfg = {
  name: "Kids Room",
  icon: "mdi:bed-single-outline",
  gaming: {
    power: "switch.console_plug",
    power_sensor: "sensor.console_power",
    active: "binary_sensor.console_active",
    power_threshold: 20,
  },
  specials: [{ entity: "switch.console_plug", label: "PlayStation" }],
  media: [{ entity: "media_player.kids_tv", name: "Apple TV" }],
};
const plugOnIdle = evaluateRoom(gamingCfg, {
  states: {
    "switch.console_plug": { state: "on" },
    "sensor.console_power": { state: "0" },
    "binary_sensor.console_active": { state: "off" },
    "media_player.kids_tv": { state: "off" },
  },
}, now);
assert.equal(plugOnIdle.gaming.plugOn, true);
assert.equal(plugOnIdle.gaming.on, false);
assert.equal(plugOnIdle.activeSpecials.length, 0);
assert.equal(plugOnIdle.activeTv, null);
assert.equal(plugOnIdle.isRunning, false);

const plugOnAppleTv = evaluateRoom(gamingCfg, {
  states: {
    "switch.console_plug": { state: "on" },
    "sensor.console_power": { state: "2.5" },
    "binary_sensor.console_active": { state: "off" },
    "media_player.kids_tv": { state: "playing", attributes: { app_name: "YouTube", media_title: "Clip" } },
  },
}, now);
assert.equal(plugOnAppleTv.gaming.on, false);
assert.equal(plugOnAppleTv.activeTv.appName, "YouTube");

const gamingActive = evaluateRoom(gamingCfg, {
  states: {
    "switch.console_plug": { state: "on" },
    "sensor.console_power": { state: "68.4" },
    "binary_sensor.console_active": { state: "on" },
    "media_player.kids_tv": { state: "off" },
  },
}, now);
assert.equal(gamingActive.gaming.on, true);
assert.equal(gamingActive.gaming.watts, 68);
assert.equal(gamingActive.isRunning, true);

// 3D-printer special only active during actual print states (not finish/idle/offline)
const printerCfg = {
  name: "Garage",
  icon: "mdi:garage-variant",
  specials: [{
    entity: "sensor.workshop_3d_print_status",
    label: "3D-printer",
    kind: "printer",
    active_states: ["running", "prepare", "slicing", "init"],
  }],
};
const printerFinished = evaluateRoom(printerCfg, {
  states: { "sensor.workshop_3d_print_status": { state: "finish" } },
}, now);
assert.equal(printerFinished.activeSpecials.length, 0);
assert.equal(printerFinished.isRunning, false);

const printerRunning = evaluateRoom(printerCfg, {
  states: { "sensor.workshop_3d_print_status": { state: "running" } },
}, now);
assert.equal(printerRunning.activeSpecials.length, 1);
assert.equal(printerRunning.activeSpecials[0].kind, "printer");
assert.equal(printerRunning.isRunning, true);

// Garage triple-monitor HA workstation + overhead shelf speakers
const wsCfg = {
  name: "Garage",
  icon: "mdi:garage-variant",
  workstation: { entity: "binary_sensor.desk_pc_online", power_sensor: "sensor.desk_pc_power", power_threshold: 50, label: "Workstation" },
};
const wsOff = evaluateRoom(wsCfg, {
  states: { "binary_sensor.desk_pc_online": { state: "off" }, "sensor.desk_pc_power": { state: "2.1" } },
}, now);
assert.equal(wsOff.workstation.on, false);
const wsOn = evaluateRoom(wsCfg, {
  states: { "binary_sensor.desk_pc_online": { state: "on" }, "sensor.desk_pc_power": { state: "234.3" } },
}, now);
assert.equal(wsOn.workstation.on, true);
assert.equal(wsOn.workstation.watts, 234);
const garageSvg = buildRoomDioramaSvg(wsCfg, "ws1");
assert.ok(garageSvg.includes("sc-pc-ha"));
assert.ok(garageSvg.includes("sc-mon-left"));
assert.ok(garageSvg.includes("sc-mon-right"));
assert.ok(garageSvg.includes("sc-spk-led"));

// Ceiling fan state detection & speed-reactive animation (fixes missing ev.room bug)
const bedCfg = {
  name: "Bedroom",
  icon: "mdi:bed-king-outline",
  controls: [{ entity: "fan.bedroom_ceiling", name: "Blæser" }],
};
const fanLow = evaluateRoom(bedCfg, {
  states: { "fan.bedroom_ceiling": { state: "on", attributes: { percentage: 50, preset_mode: "Lav" } } },
}, now);
assert.equal(fanLow.fan.on, true);
assert.equal(fanLow.fan.speed, "slow");
assert.equal(fanLow.isRunning, true);
const fanHigh = evaluateRoom(bedCfg, {
  states: { "fan.bedroom_ceiling": { state: "on", attributes: { percentage: 100, preset_mode: "Høj" } } },
}, now);
assert.equal(fanHigh.fan.speed, "fast");
const bedSvg = buildRoomDioramaSvg(bedCfg, "fan1");
assert.ok(bedSvg.includes("sc-cfan-blades"));
assert.ok(bedSvg.includes("sc-cfan-air"));

// Music playback state: paused/idle/on speakers must NOT count as playing or running
const diningCfg = {
  name: "Dining",
  icon: "mdi:table-chair",
  media: [{ entity: "media_player.dining_speaker", name: "Dining Speaker" }],
};
const diningPaused = evaluateRoom(diningCfg, {
  states: {
    "media_player.dining_speaker": {
      state: "paused",
      attributes: { device_class: "speaker", media_title: "Track One", media_artist: "Artist A", volume_level: 0.35 },
    },
  },
}, now);
assert.equal(diningPaused.activeMedia.length, 0);
assert.equal(diningPaused.activeTv, null);
assert.equal(diningPaused.activeMusic, null);
assert.equal(diningPaused.isMusicPlaying, false);
assert.equal(diningPaused.isRunning, false);
assert.equal(diningPaused.mediaDevices.length, 1);

const diningPlaying = evaluateRoom(diningCfg, {
  states: {
    "media_player.dining_speaker": {
      state: "playing",
      attributes: { device_class: "speaker", media_title: "Track One", media_artist: "Artist A", volume_level: 0.35 },
    },
  },
}, now);
assert.equal(diningPlaying.activeMedia.length, 1);
assert.equal(diningPlaying.activeTv, null);
assert.equal(diningPlaying.activeMusic.mediaTitle, "Track One");
assert.equal(diningPlaying.isMusicPlaying, true);
assert.equal(diningPlaying.isRunning, true);

// Dining diorama: 4 square shelves + stereo speaker pair + refined music wave layer in other rooms
const diningSvg = buildRoomDioramaSvg(diningCfg, "din1");
assert.ok(diningSvg.includes("sc-dining-shelves"));
assert.ok(diningSvg.includes("sc-sonos-unit left"));
assert.ok(diningSvg.includes("sc-sonos-unit right"));
assert.ok(diningSvg.includes("sc-sonos-stage"));
assert.ok(!diningSvg.includes("sc-music-ambient"));
const bathMusicSvg = buildRoomDioramaSvg({ name: "Bath", icon: "mdi:shower-head" }, "bm1");
assert.ok(bathMusicSvg.includes("sc-music-ambient"));
assert.ok(bathMusicSvg.includes("sc-spa"));
assert.ok(bathMusicSvg.includes("sc-toilet"));
assert.ok(bathMusicSvg.includes("sc-shower"));
assert.ok(bathMusicSvg.includes("sc-sconce left"));
assert.ok(bathMusicSvg.includes("sc-sconce right"));
assert.ok(bathMusicSvg.includes("sc-sconce-up"));
assert.ok(bathMusicSvg.includes("sc-sconce-dn"));
assert.ok(bathMusicSvg.includes("sc-mirror-plain"));
assert.ok(!bathMusicSvg.includes("class=\"sc-mirror\""));

// Per-zone RGB color tracking: mirror sconces & spa tub retain their own live RGB independent of ceiling lights
const bathZonesEv = evaluateRoom({
  name: "Bath",
  icon: "mdi:shower-head",
  lights: [
    { entity: "light.bath_ceiling", name: "Ceiling" },
    { entity: "light.bath_mirror", name: "Spejl" },
    { entity: "light.bath_tub", name: "Badekar" },
  ],
}, {
  states: {
    "light.bath_ceiling": { state: "on", attributes: { brightness: 200, color_temp_kelvin: 2700 } },
    "light.bath_mirror": { state: "on", attributes: { brightness: 10, rgb_color: [150, 60, 255] } },
    "light.bath_tub": { state: "on", attributes: { brightness: 20, rgb_color: [60, 180, 255] } },
  },
}, now);
assert.ok(bathZonesEv.zones.mirror > 0);
assert.deepEqual(bathZonesEv.zoneRgb.mirror, [150, 60, 255]);
assert.deepEqual(bathZonesEv.zoneRgb.strip, [60, 180, 255]);

// Living room diorama: Martin Logan Vista electrostatic speakers flanking TV
const livingMusicSvg = buildRoomDioramaSvg(livingCfg, "ml1");
assert.ok(livingMusicSvg.includes("sc-ml-unit left"));
assert.ok(livingMusicSvg.includes("sc-ml-unit right"));
assert.ok(livingMusicSvg.includes("sc-ml-panel"));
assert.ok(!livingMusicSvg.includes("sc-music-ambient"));

// Utility room diorama: Robot vacuum + auto-empty dock & live vacuum state evaluation
const utilCfg = {
  name: "Utility",
  icon: "mdi:washing-machine",
  vacuum: { entity: "vacuum.home_robot", name: "Robotstøvsuger" },
};
const vacDocked = evaluateRoom(utilCfg, {
  states: { "vacuum.home_robot": { state: "docked" } },
}, now);
assert.equal(vacDocked.vacuum.docked, true);
assert.equal(vacDocked.vacuum.cleaning, false);
assert.equal(vacDocked.vacuum.active, false);
assert.equal(vacDocked.isRunning, false);

const vacCleaning = evaluateRoom(utilCfg, {
  states: { "vacuum.home_robot": { state: "cleaning" } },
}, now);
assert.equal(vacCleaning.vacuum.cleaning, true);
assert.equal(vacCleaning.vacuum.active, true);
assert.equal(vacCleaning.isRunning, true);

const utilSvg = buildRoomDioramaSvg(utilCfg, "u1");
assert.ok(utilSvg.includes("sc-vac-bot"));
assert.ok(utilSvg.includes("sc-vac-dock-led"));
assert.ok(utilSvg.includes("sc-rack"));
assert.ok(utilSvg.includes("sc-oven"));
assert.ok(utilSvg.includes("sc-oven-fan"));

// Combi steam oven state evaluation (idle vs active cooking with steam)
const ovenCfg = {
  ...utilCfg,
  oven: {
    name: "Steam Oven",
    climate: "climate.test_oven",
    mode: "sensor.test_oven_mode",
    temperature: "sensor.test_oven_temp",
    target_temperature: "sensor.test_oven_target",
    humidity_setpoint: "sensor.test_oven_hum_set",
    power: "sensor.test_oven_power",
  },
};
const ovenIdle = evaluateRoom(ovenCfg, {
  states: {
    "climate.test_oven": { state: "off", attributes: { current_temperature: 24, temperature: 180 } },
    "sensor.test_oven_mode": { state: "idle" },
    "sensor.test_oven_power": { state: "0" },
  },
}, now);
assert.equal(ovenIdle.oven.active, false);
assert.equal(ovenIdle.oven.steaming, false);

const ovenCooking = evaluateRoom(ovenCfg, {
  states: {
    "climate.test_oven": { state: "heat", attributes: { current_temperature: 178, temperature: 180, temperature_mode: "wet" } },
    "sensor.test_oven_mode": { state: "cook" },
    "sensor.test_oven_hum_set": { state: "60" },
    "sensor.test_oven_power": { state: "1450" },
  },
}, now);
assert.equal(ovenCooking.oven.active, true);
assert.equal(ovenCooking.oven.steaming, true);
assert.equal(ovenCooking.oven.hot, true);
assert.equal(ovenCooking.isRunning, true);

// Zone-isolated ambient lighting: office desk lamp & living sofa/Panthella keep ceiling off, dining has twin pendants + mini Panthella
const officeAmbientEv = evaluateRoom({
  name: "Office",
  icon: "mdi:desk",
  lights: [
    { entity: "light.office_ceiling", name: "Loftlampe" },
    { entity: "light.office_desk_lamp", name: "Bordlampe" },
  ],
}, {
  states: {
    "light.office_ceiling": { state: "off" },
    "light.office_desk_lamp": { state: "on", attributes: { brightness: 15, rgb_color: [255, 146, 39] } },
  },
}, now);
assert.equal(officeAmbientEv.zones.ceiling, 0);
assert.ok(officeAmbientEv.zones.accent > 0);
assert.deepEqual(officeAmbientEv.zoneRgb.accent, [255, 146, 39]);

const diningZonesEv = evaluateRoom({
  name: "Dining",
  icon: "mdi:table-chair",
  lights: [
    { entity: "light.dining_table", name: "Spisebord" },
    { entity: "light.mini_panthella", name: "Lille Panthella" },
  ],
}, {
  states: {
    "light.dining_table": { state: "on", attributes: { brightness: 20, rgb_color: [255, 160, 60] } },
    "light.mini_panthella": { state: "on", attributes: { brightness: 20, rgb_color: [150, 60, 255] } },
  },
}, now);
assert.equal(diningZonesEv.zones.ceiling, 0);
assert.ok(diningZonesEv.zones.pendant > 0);
assert.ok(diningZonesEv.zones.accent > 0);
assert.deepEqual(diningZonesEv.zoneRgb.pendant, [255, 160, 60]);
assert.deepEqual(diningZonesEv.zoneRgb.accent, [150, 60, 255]);
assert.ok(diningSvg.includes("sc-dining-pendants"));
assert.ok(diningSvg.includes("sc-ph5-pair"));
assert.ok(diningSvg.includes("sc-mini-panthella"));

// Garage diorama also includes compact network patch rack & robot vacuum station
const garageVacSvg = buildRoomDioramaSvg(wsCfg, "gvac1");
assert.ok(garageVacSvg.includes("sc-rack"));
assert.ok(garageVacSvg.includes("sc-vac-bot"));
assert.ok(garageVacSvg.includes("sc-vac-compact"));

// Outdoor diorama: Tesla Model 3, roofline Christmas lights, dimmer-reactive facade spots & pool
const outCfg = {
  name: "Outdoor",
  outdoor: true,
  light: "light.driveway",
  controls: [{ entity: "switch.outdoor_christmas", name: "Julelys" }],
  ev: {
    name: "EV",
    tracker: "device_tracker.ev_location",
    charging: "binary_sensor.ev_charging",
    plugged_in: "binary_sensor.ev_plugged_in",
    battery: "sensor.ev_battery",
    climate: "climate.ev_climate",
  },
  pool: { pump: "binary_sensor.pool_pump", heating: "binary_sensor.pool_heat" },
};
const outEv = evaluateRoom(outCfg, {
  states: {
    "light.driveway": { state: "on", attributes: { brightness: 128 } },
    "switch.outdoor_christmas": { state: "on" },
    "device_tracker.ev_location": { state: "home" },
    "binary_sensor.ev_charging": { state: "on" },
    "binary_sensor.ev_plugged_in": { state: "on" },
    "sensor.ev_battery": { state: "84" },
    "climate.ev_climate": { state: "heat" },
    "binary_sensor.pool_pump": { state: "on" },
    "binary_sensor.pool_heat": { state: "on" },
  },
}, now);
assert.equal(outEv.christmasLightsOn, true);
assert.ok(outEv.facadeLevel > 0.45 && outEv.facadeLevel < 0.55);
assert.equal(outEv.ev.home, true);
assert.equal(outEv.ev.charging, true);
assert.equal(outEv.ev.battery, 84);
assert.equal(outEv.ev.climateOn, true);
assert.equal(outEv.pool.pump, true);
assert.equal(outEv.pool.heating, true);
const outSvg = buildRoomDioramaSvg(outCfg, "out1");
assert.ok(outSvg.includes("sc-ev"));
assert.ok(outSvg.includes("sc-xmas"));
assert.ok(outSvg.includes("sc-facade-lights"));
assert.ok(outSvg.includes("sc-pool"));

console.log("ha-room-studio-card v4 architectural studio tests passed");
