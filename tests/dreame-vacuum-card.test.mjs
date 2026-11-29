// Dreame-kortets kortgeometri og tekster (Claude AI, 2026-11-29).
import assert from "node:assert/strict";
import { calibrate, label, mapRooms } from "../src/cards/ha-dreame-vacuum-card/geometry.js";

// Integrationens rigtige kalibreringspunkter: 1000 enheder = 80 px, y vender om.
const f = calibrate([{ map: { x: 854, y: 81 }, vacuum: { x: 0, y: 0 } }, { map: { x: 934, y: 81 }, vacuum: { x: 1000, y: 0 } }, { map: { x: 854, y: 1 }, vacuum: { x: 0, y: 1000 } }]);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
let p = f(0, 0); near(p.x, 854); near(p.y, 81);
p = f(1000, 1000); near(p.x, 934); near(p.y, 1);
p = f(-850, -7850); near(p.x, 854 - 68); near(p.y, 81 + 628);
assert.equal(calibrate([]), null);
assert.equal(calibrate([{ map: { x: 0, y: 0 }, vacuum: { x: 0, y: 0 } }, { map: { x: 1, y: 1 }, vacuum: { x: 1, y: 1 } }, { map: { x: 2, y: 2 }, vacuum: { x: 2, y: 2 } }]), null);

const rooms = mapRooms({ 14: { room_id: 14, name: "WC", x: 1, y: 2 }, 2: { room_id: 2, custom_name: "Stuen", name: "Living", x: 3, y: 4 }, 7: { room_id: 7, name: "Skjult", visibility: "Hidden" } }, { WC: "Lille WC" });
assert.deepEqual(rooms.map((r) => [r.id, r.name]), [[14, "Lille WC"], [2, "Stuen"]]);

assert.equal(label("cleaning"), "Gør rent");
assert.equal(label("routine_cleaning"), "Rutine");
assert.equal(label("4h"), "4 t");
assert.equal(label("some_new_value"), "Some new value");
console.log("dreame vacuum card ok");
