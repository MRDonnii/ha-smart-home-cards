// ha-energy-center-card: heat_cards are drawn in the heat tab; without them nothing extra is added.
import assert from "node:assert/strict";
import { installFakeDom } from "./helpers/fake-dom.mjs";

installFakeDom();
const { HostCards } = await import("../src/cards/ha-energy-center-card/components/host-cards.js");
assert.equal(new HostCards({}, undefined).html(), "");
assert.equal(new HostCards({}, [null, {}]).html(), "");
const host = new HostCards({ hass: { n: 1 } }, [{ title: "A <b>", icon: "mdi:test", card: { type: "x" } }, { type: "y" }]);
assert.match(host.html(), /data-host="host-0"/);
assert.match(host.html(), /A &lt;b&gt;/);
assert.match(host.html(), /data-host="host-1"/);
const made = [];
globalThis.window ??= globalThis;
window.loadCardHelpers = async () => ({ createCardElement: (c) => { if (c.type === "y") throw new Error("broken"); const el = { c, addEventListener() {}, remove() {} }; made.push(el); return el; } });
const slots = [0, 1].map(() => ({ parentElement: { hidden: false }, replaceChildren(el) { this.el = el; } }));
await host.mount({ querySelector: (q) => slots[Number(q.match(/data-host="host-(\d)"/)[1])] });
assert.equal(made.length, 1);
assert.deepEqual(slots[0].el.hass, { n: 1 });
assert.equal(slots[1].parentElement.hidden, true);
host.setHass({ n: 2 });
assert.deepEqual(made[0].hass, { n: 2 });
console.log("energy center heat cards tests passed");
process.exit(0);
