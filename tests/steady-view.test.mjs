import assert from "node:assert/strict";
import { keepCardsInPlace } from "../src/shared/steady-view.js";
import { builtInTypes, cardTypesReady } from "../src/shared/card-types-ready.js";

class Grid {
  constructor(cards, config = { cards: cards.map(() => ({})) }) {
    this.cards = cards; this._config = config; this._editMode = false; this.hidden = new Set(); this.placed = 0;
    const root = { childNodes: [], get firstChild() { return this.childNodes[0] || null; } };
    this.root = root; this.shadowRoot = { querySelector: () => root };
  }
  _shouldShow(card) { return !this.hidden.has(card); }
  _placeCards() { this.placed++; this.root.childNodes = this.cards.filter((c) => this._shouldShow(c)).map((c) => (this._editMode ? { wrap: c } : c)); }
}
const a = { n: "a" }, b = { n: "b" }, c = { n: "c" };

// Placed before the module was loaded: the first repeat must already be skipped.
const early = new Grid([a, b]); early._placeCards();
assert.equal(keepCardsInPlace(Grid.prototype), true);
assert.equal(keepCardsInPlace(Grid.prototype), false, "patched once only");
early.cards = [a, b]; early._placeCards(); assert.equal(early.placed, 1, "same cards stay in place");

const g = new Grid([a, b]);
g._placeCards(); assert.equal(g.placed, 1, "an empty grid is filled");
g.cards = [...g.cards]; g._placeCards(); assert.equal(g.placed, 1);
g.cards = [a, c]; g._placeCards(); assert.equal(g.placed, 2, "a replaced card is placed");
g.cards = [c, a]; g._placeCards(); assert.equal(g.placed, 3, "a new order is placed");
g.hidden.add(a); g._placeCards(); assert.deepEqual([g.placed, g.root.childNodes], [4, [c]], "a card hidden by a media query goes away");
g.hidden.clear(); g._placeCards(); assert.equal(g.placed, 5, "and comes back");
g._editMode = true; g._placeCards(); g._placeCards(); assert.equal(g.placed, 7, "edit mode is never skipped");
g._editMode = false; g._placeCards(); assert.deepEqual([g.placed, g.root.childNodes], [8, [c, a]], "leaving edit mode removes the wrappers");
g._config = { cards: [{}, {}] }; g._placeCards(); assert.equal(g.placed, 9, "a changed view config is placed");
g._shouldShow = () => { throw new Error("unknown version"); };
assert.throws(() => g._placeCards()); assert.equal(g.placed, 10, "an unknown layout falls back to the original");
assert.equal(keepCardsInPlace({}), false); assert.equal(keepCardsInPlace(undefined), false);

// HA's own card types are found inside conditional and grid cards; custom cards are not waited for.
const configs = [{ type: "conditional", card: { type: "grid", cards: [{ type: "custom:button-card" }, { type: "picture-elements" }] } }, { type: "custom:x" }, null];
assert.deepEqual([...builtInTypes(configs).keys()], ["conditional", "grid", "picture-elements"]);
const defined = new Set(["hui-grid-card"]), waiting = new Map(), made = [];
globalThis.customElements = { get: (t) => defined.has(t), whenDefined: (t) => new Promise((resolve) => waiting.set(t, resolve)) };
let done = false; const ready = cardTypesReady({ createCardElement: (cfg) => made.push(cfg.type) }, configs, 5000).then(() => { done = true; });
await Promise.resolve(); assert.deepEqual([made, done], [["conditional", "picture-elements"], false], "only missing types are fetched");
waiting.forEach((resolve) => resolve()); await ready; assert.equal(done, true);
const t0 = Date.now(); await cardTypesReady({ createCardElement() {} }, [{ type: "never" }], 30); assert.ok(Date.now() - t0 < 1000, "a type that never arrives only costs the timeout");
console.log("steady-view: ok");
