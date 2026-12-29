// EV Ledger's words and the 2.x check used by the Tesla cards (Claude AI).
import assert from "node:assert/strict";
import { evIsV2, evOption, evStatusText } from "../src/shared/ev-words.js";
const server = (v) => ({ states: { "update.ev_ledger_server_ev_ledger_server_docker": { attributes: { installed_version: v } } } });
assert.equal(evIsV2(server("2.0.0-beta.24")), true, "2.x from the update entity");
assert.equal(evIsV2(server("0.28.1 (abc1234)")), false, "the old server keeps its route adviser");
assert.equal(evIsV2(server("0.28.1"), { attributes: { server_version: "2.1.0" } }), true, "the car's own status sensor wins");
assert.equal(evIsV2({ states: {} }), false, "no EV Ledger at all");
assert.equal(evOption("off", ["smart", "off"]), "off");
assert.equal(evOption("off", ["smart", "pause"]), "pause");
assert.equal(evStatusText({ attributes: { status_text: " Færdig. " } }), "Færdig.");
console.log("ev-words ok");
