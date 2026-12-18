import assert from "node:assert/strict";
import { buildSessions, splitDays, duration, nameOf } from "../src/cards/ha-playstation-card/sessions.js";

const day = new Date(2026, 0, 10).getTime();
const at = (h, m = 0) => day + (h * 60 + m) * 60000;
const row = (t, s) => ({ s, lu: t / 1000 });

assert.equal(nameOf("Hviletilstand"), null);
assert.equal(nameOf("unavailable"), undefined);
assert.equal(nameOf("on"), "Tændt");

// Games, home screen, a short restart of Home Assistant in the middle, and rest mode.
const game = [row(at(14), "Startskærm"), row(at(14, 5), "Game A"), row(at(15), "unavailable"), row(at(15, 2), "Game A"), row(at(16), "Game B"), row(at(17), "Hviletilstand")];
let s = buildSessions({ game, from: day, to: at(20) });
assert.deepEqual(s.map((x) => [x.name, (x.to - x.from) / 60000]), [["Startskærm", 5], ["Game A", 115], ["Game B", 60]]);

// A long hole is not counted as play.
s = buildSessions({ game: [row(at(10), "Game A"), row(at(11), "unavailable"), row(at(13), "Game A"), row(at(14), "Slukket")], from: day, to: at(20) });
assert.deepEqual(s.map((x) => (x.to - x.from) / 3600000), [1, 1]);

// Before the game sensor existed, the on/off sensor fills in. It never overlaps the game sensor.
s = buildSessions({ game: [row(at(12), "Game A")], active: [row(at(0), "off"), row(at(9), "on"), row(at(10), "off"), row(at(11, 30), "on")], from: day, to: at(13) });
assert.deepEqual(s.map((x) => [x.name, x.from, x.to]), [["Tændt", at(9), at(10)], ["Tændt", at(11, 30), at(12)], ["Game A", at(12), at(13)]]);

// The state on screen is newer than the recorder.
s = buildSessions({ game: [row(at(12), "Game A")], live: "Hviletilstand", liveSince: at(12, 30), from: day, to: at(13) });
assert.deepEqual(s.map((x) => x.to), [at(12, 30)]);
s = buildSessions({ game: [row(at(12), "Game A")], live: "Game A", liveSince: at(12), from: day, to: at(13) });
assert.equal(s.length, 1);

// Midnight splits a session into two days, and the total of a day never passes 24 hours.
const days = splitDays([{ name: "Game A", from: at(-2), to: at(1) }], at(20), 3);
assert.equal(days.length, 3);
assert.deepEqual(days.map((d) => d.total / 3600000), [0, 2, 1]);
assert.deepEqual(days[2].games, [{ name: "Game A", ms: 3600000 }]);

assert.equal(duration(20000), "under 1 min");
assert.equal(duration(45 * 60000), "45 min");
assert.equal(duration(60 * 60000), "1 t");
assert.equal(duration(72 * 60000), "1 t 12 min");
console.log("playstation-card: ok");
