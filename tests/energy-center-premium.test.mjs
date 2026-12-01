// The energy tabs' shared parts: price strip, month forecast and water figures.
import assert from "node:assert/strict";
import { installFakeDom } from "./helpers/fake-dom.mjs";
installFakeDom();
const { priceStrip, expectMonth, WATER } = await import("../src/cards/ha-energy-center-card/components/premium.js");
const prices = Array.from({ length: 24 }, (_, h) => 1 + h / 10);
const html = priceStrip(prices, 5);
assert.equal((html.match(/class="lo/g) || []).length, 6);
assert.equal((html.match(/class="hi/g) || []).length, 6);
assert.ok(html.includes("Billigst kl. 0") && html.includes("Dyrest kl. 23"));
assert.equal(priceStrip(prices.map(() => NaN), 5), "");
assert.equal(expectMonth({ before: 100, avg: 10, left: 5 }, 4), 160);
assert.equal(expectMonth({ before: 100, avg: 10, left: 5 }, 14), 164);
assert.ok(Number.isNaN(expectMonth(null, 1)));
assert.deepEqual(WATER.total(0.42, "week"), ["420", "L"]);
assert.equal(WATER.bar(0.42, "day"), "420");
console.log("energy center premium tests passed");
process.exit(0);
