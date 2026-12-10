import assert from "node:assert/strict";
import { installFakeDom, mockHass, renderCard, disconnect } from "./helpers/fake-dom.mjs";

installFakeDom();
const M = await import("../src/cards/th-lights-card/model.js");
await import("../src/cards/th-lights-card/th-lights-card.js");

const config = {
  type: "custom:th-lights-card",
  groups: [
    { name: "Stue", icon: "mdi:sofa", zone: "inde", entities: [{ entity: "light.example_lamp", name: "Lampe" }, "switch.example_cabinet", { entity: "light.example_gone" }] },
    { name: "Indkørsel", zone: "ude", entities: [{ entity: "light.example_drive", warning: "Kan slå HPFI fra" }, { entity: "switch.example_garden" }] },
    { name: "Jul", zone: "JUL", entities: ["light.example_tree", "switch.example_cabinet"] },
  ],
};
const cfg = M.normalizeConfig(config);
assert.equal(cfg.title, "Lys");
assert.equal(cfg.quickActions, true);
assert.deepEqual(cfg.groups.map((g) => g.zone), ["inde", "ude", "jul"], "zone is case-insensitive");
assert.equal(cfg.groups[1].icon, "mdi:outdoor-lamp", "default icon per zone");
assert.equal(cfg.groups[0].entities[1].entity, "switch.example_cabinet", "plain id shortcut");
assert.equal(cfg.groups[1].entities[0].warning, "Kan slå HPFI fra");
assert.equal(M.normalizeConfig({ groups: [{ zone: "loft", entities: [] }] }).groups[0].zone, "inde", "unknown zone falls back to inde");
assert.throws(() => M.normalizeConfig({ groups: "x" }));
assert.deepEqual(M.zonesPresent(cfg), ["inde", "ude", "jul"]);
assert.deepEqual(M.quickActionsFor(cfg).map((a) => a.key), ["inde_off", "ude_on", "ude_off", "all_off"]);
assert.deepEqual(M.quickActionsFor(M.normalizeConfig({ groups: [{ zone: "inde", entities: ["light.a"] }] })).map((a) => a.key), ["inde_off", "all_off"]);

const dimmable = { entity_id: "light.example_lamp", state: "on", attributes: { brightness: 153, supported_color_modes: ["color_temp", "xy"], color_mode: "color_temp", color_temp_kelvin: 2700, rgb_color: [255, 180, 110], friendly_name: "Lampe" } };
const states = {
  "light.example_lamp": dimmable,
  "switch.example_cabinet": { entity_id: "switch.example_cabinet", state: "on", attributes: {} },
  "light.example_gone": { entity_id: "light.example_gone", state: "unavailable", attributes: {} },
  "light.example_drive": { entity_id: "light.example_drive", state: "off", attributes: { supported_color_modes: ["onoff"] } },
  "switch.example_garden": { entity_id: "switch.example_garden", state: "on", attributes: {} },
  "light.example_tree": { entity_id: "light.example_tree", state: "off", attributes: { supported_color_modes: ["brightness"] } },
};
const on = (id) => M.isOn(states[id]);

// counts: an entity in two groups counts once in total, once per zone
assert.deepEqual(M.countOn(cfg, on), { total: 3, inde: 2, ude: 1, jul: 1 });
assert.equal(M.countText(0), "Alt lys er slukket");
assert.equal(M.countText(4), "4 lys tændt");
assert.equal(M.groupText(2, 3), "2 af 3 tændt");
assert.equal(M.groupText(0, 3), "Alle slukket");
assert.equal(M.groupText(3, 3), "Alle tændt");

// capabilities and words
assert.deepEqual(M.lightCaps(dimmable), { dim: true, temp: true, color: true, minK: 2000, maxK: 6500 });
assert.equal(M.lightCaps(states["light.example_drive"]).dim, false, "on/off only");
assert.equal(M.lightCaps(states["switch.example_cabinet"]).dim, false);
assert.equal(M.brightnessPct(dimmable), 60);
assert.equal(M.stateText(dimmable), "Tændt · 60 %");
assert.equal(M.stateText(states["switch.example_cabinet"]), "Tændt");
assert.equal(M.stateText(states["light.example_drive"]), "Slukket");
assert.equal(M.stateText(states["light.example_gone"]), "Ikke forbundet");
assert.equal(M.stateText(undefined), "Ikke forbundet", "missing entity");
assert.equal(M.stateText(dimmable, { on: false }), "Slukker …");
assert.equal(M.tempWord(2700), "Varm");
assert.equal(M.tempWord(6000), "Kold");
assert.equal(M.glowRgb(dimmable), "255,180,110");
assert.equal(M.glowRgb(states["switch.example_cabinet"]), "255,196,110");

// quick actions only touch configured, reachable entities that need a change
assert.deepEqual(M.actionTargets(cfg, "inde_off", states), ["light.example_lamp", "switch.example_cabinet"]);
assert.deepEqual(M.actionTargets(cfg, "ude_on", states), ["light.example_drive"]);
assert.deepEqual(M.actionTargets(cfg, "ude_off", states), ["switch.example_garden"]);
assert.deepEqual(M.actionTargets(cfg, "all_off", states), ["light.example_lamp", "switch.example_cabinet", "switch.example_garden"]);
assert.deepEqual(M.actionTargets(cfg, "nope", states), []);
assert.deepEqual(M.groupTargets(cfg.groups[0], states), { turn: "off", ids: ["light.example_lamp", "switch.example_cabinet"] });
assert.deepEqual(M.groupTargets(cfg.groups[2], { ...states, "switch.example_cabinet": { state: "off" } }), { turn: "on", ids: ["light.example_tree", "switch.example_cabinet"] });

// service calls: one per domain, switches via switch.*, others via homeassistant.*
assert.deepEqual(M.turnCalls(["light.a", "switch.b", "light.c", "input_boolean.d"], "off"), [
  { domain: "light", service: "turn_off", data: { entity_id: ["light.a", "light.c"] } },
  { domain: "switch", service: "turn_off", data: { entity_id: ["switch.b"] } },
  { domain: "homeassistant", service: "turn_off", data: { entity_id: ["input_boolean.d"] } },
]);
assert.deepEqual(M.restoreCalls({ "light.a": true, "switch.b": false }), [
  { domain: "light", service: "turn_on", data: { entity_id: ["light.a"] } },
  { domain: "switch", service: "turn_off", data: { entity_id: ["switch.b"] } },
]);
assert.deepEqual(M.toggleCall("switch.b"), { domain: "switch", service: "toggle", data: { entity_id: "switch.b" } });

// render: built once, tiles and groups present, nothing private
const hass = mockHass({ states });
hass.states = states;
const card = await renderCard("th-lights-card", config, hass);
const html = card.shadowRoot.innerHTML;
assert.match(html, /<h2>Lys<\/h2>/);
assert.match(html, /data-qa="inde_off"/);
assert.match(html, /Sluk alt inde/);
assert.match(html, /data-f="jul"/, "filter chips for the zones present");
assert.equal((html.match(/class="tile"/g) || []).length, 7, "one tile per configured entry");
assert.match(html, /Kan slå HPFI fra/);
assert.match(html, /<dialog id="sheet"/, "panel lives inside the card's shadow root");
assert.match(html, /popover="manual"/);
assert.match(html, /calc\(var\(--dashboard-left-accent-width, 1\) \* 3px\)/);
// a new hass object with the same states must not rebuild the card
card.shadowRoot.innerHTML = html + "<!--kept-->";
card.hass = { ...hass, states: { ...states } };
assert.match(card.shadowRoot.innerHTML, /<!--kept-->/, "hass updates repaint in place");

// a tap calls toggle and shows the new state at once
const calls = [];
hass.callService = (domain, service, data) => { calls.push([domain, service, data]); return Promise.resolve(); };
card.hass = hass;
card._toggle("light.example_drive");
assert.deepEqual(calls.at(-1), ["light", "toggle", { entity_id: "light.example_drive" }]);
assert.equal(card._on("light.example_drive"), true, "optimistic");
card._toggle("light.example_gone");
assert.equal(calls.length, 1, "unreachable lamps are not switched");
// the state arrives: pending is cleared
card.hass = { ...hass, states: { ...states, "light.example_drive": { ...states["light.example_drive"], state: "on" } } };
assert.equal(card._pending.has("light.example_drive"), false);
// quick action + undo
card.hass = hass;
card._quick("all_off");
assert.deepEqual(calls.slice(-2), [
  ["light", "turn_off", { entity_id: ["light.example_lamp"] }],
  ["switch", "turn_off", { entity_id: ["switch.example_cabinet", "switch.example_garden"] }],
]);
card._undo();
assert.deepEqual(calls.slice(-2), [
  ["light", "turn_on", { entity_id: ["light.example_lamp"] }],
  ["switch", "turn_on", { entity_id: ["switch.example_cabinet", "switch.example_garden"] }],
]);
disconnect(card);

// stub config and editor exist
const Ctor = customElements.get("th-lights-card");
assert.deepEqual(Ctor.getStubConfig({ states: { "light.a": {}, "sensor.b": {} } }).groups[0].entities, ["light.a"]);
assert.ok(customElements.get("th-lights-card-editor"));
console.log("th-lights-card tests passed");
