// ha-person-overview-card: presence helpers + render smoke test with example data (node tests/person-overview-card.test.mjs).
import assert from "node:assert/strict";
import { installFakeDom, mockHass, renderCard, disconnect } from "./helpers/fake-dom.mjs";

installFakeDom();
const P = await import("../src/cards/ha-person-overview-card/presence.js");
await import("../src/cards/ha-person-overview-card/ha-person-overview-card.js");

// presence kind, on the way home, ring fill
{
  assert.deepEqual(P.presence({ state: "home" }), { kind: "home", onWay: false, ring: 100 });
  const far = P.presence({ state: "not_home", km: 80, dir: "towards" }), near = P.presence({ state: "not_home", km: 2, dir: "towards" });
  assert.equal(far.onWay, true); assert.ok(near.ring > far.ring, "ring fills as the distance shrinks");
  assert.equal(P.presence({ state: "not_home", km: 5, dir: "away_from" }).onWay, false);
  assert.equal(P.presence({ state: "School", km: 1 }).kind, "zone");
  assert.equal(P.presence({ state: "unavailable" }).kind, "unknown");
  assert.equal(P.presence({ state: "not_home" }).ring, 100, "no distance: full ring");
  assert.equal(P.directionId({ distance: "sensor.example_proximity_person_distance" }), "sensor.example_proximity_person_direction_of_travel");
  assert.equal(P.directionId({ distance: "sensor.x", direction: "sensor.y" }), "sensor.y");
  assert.equal(P.kmOf({ state: "1500", attributes: { unit_of_measurement: "m" } }), 1.5);
}
// formatting
{
  assert.equal(P.fmtMin(12.4), "12 min"); assert.equal(P.fmtMin(75), "1 t 15 min"); assert.equal(P.fmtMin(NaN), "");
  assert.equal(P.fmtKm(0.62), "620 m"); assert.equal(P.fmtKm(4.25), "4,3 km"); assert.equal(P.fmtKm(48.2), "48 km");
  const now = new Date(2026, 5, 10, 15, 0).getTime();
  assert.equal(P.fmtSince(new Date(2026, 5, 10, 8, 5).getTime(), now), "siden 08.05");
  assert.equal(P.fmtSince(new Date(2026, 5, 9, 18, 30).getTime(), now), "siden i går 18.30");
  assert.equal(P.fmtSince(new Date(2026, 5, 1).getTime(), now), "i over en uge");
}
// history: since, today's timeline and events
{
  const now = new Date(2026, 5, 10, 15, 0).getTime(), s = (h, m) => new Date(2026, 5, 10, h, m).getTime() / 1000;
  const hist = [{ s: "home", lu: s(0, 0) - 3600 }, { s: "not_home", lu: s(8, 0) }, { s: "School", lu: s(8, 20) }, { s: "not_home", lu: s(14, 0) }, { s: "home", lu: s(14, 30) }];
  assert.equal(P.since(hist, "home"), s(14, 30) * 1000);
  assert.ok(Number.isNaN(P.since([{ s: "home", lu: 1 }], "home")), "window starts in the state: unknown");
  const tl = P.timeline(hist, now);
  assert.equal(tl.length, 5); assert.equal(tl[0].from, 0); assert.equal(tl.at(-1).to, 1);
  const ev = P.events(hist, now);
  assert.deepEqual(ev.map((e) => e.text), ["Kom hjem", "Forlod School", "Kom til School", "Tog hjemmefra"]);
  assert.equal(ev[0].time, "14.30");
}
// render: combined v2 tiles with ring, on-the-way status and the low-battery badge
{
  const persons = [
    { name: "Alex", entity: "person.alex", tracker: "device_tracker.alex_phone", battery: "sensor.alex_battery", distance: "sensor.home_alex_distance", travel_time: "sensor.alex_travel_time" },
    { name: "Sam", entity: "person.sam", battery: "sensor.sam_battery" },
  ];
  const hass = mockHass({ states: {
    "person.alex": { state: "not_home", attributes: {} }, "device_tracker.alex_phone": { state: "not_home", attributes: {} },
    "sensor.alex_battery": { state: "12", attributes: {} }, "sensor.home_alex_distance": { state: "4.2", attributes: { unit_of_measurement: "km" } },
    "sensor.home_alex_direction_of_travel": { state: "towards", attributes: {} }, "sensor.alex_travel_time": { state: "9", attributes: {} },
    "person.sam": { state: "home", attributes: {} }, "sensor.sam_battery": { state: "80", attributes: {} },
  } });
  const card = await renderCard("ha-person-overview-card", { type: "custom:ha-person-overview-card", persons, combined: true, style: "new", battery_style: "ring" }, hass);
  const html = card._gridHtml(); // the fake DOM keeps the shell only; the tiles come from _gridHtml()
  assert.match(html, /class="rg"/); assert.match(html, /På vej hjem/); assert.match(html, /9 min · 4,2 km/); assert.match(html, /class="lowb"/);
  disconnect(card);
}
console.log("person-overview-card tests passed");
