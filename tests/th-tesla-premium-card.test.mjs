// th-tesla-premium-card: renders on a small, real tree DOM (a tiny HTML parser + selector engine below), so the moved
// parts, the folding sections, the hero picture and every control's service call can be checked without a browser.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

/* ------------------------------------------------------------------ a tiny DOM */

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const RAW = new Set(["style", "script"]);
const camel = (name) => name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const kebab = (name) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

class Style {
  constructor() { this._p = {}; }
  setProperty(k, v) { this._p[k] = v; }
  getPropertyValue(k) { return this._p[k] ?? ""; }
  removeProperty(k) { delete this._p[k]; }
}

class Node {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.localName = tag; this.nodeType = 1;
    this.attrs = new Map(); this.childNodes = []; this.parentNode = null; this.style = new Style();
    this.listeners = {}; this.offsetWidth = 0; this.offsetHeight = 0; this.offsetLeft = 0; this.offsetTop = 0;
    const self = this;
    this.dataset = new Proxy({}, {
      get: (_t, k) => (typeof k === "string" ? self.attrs.get(`data-${kebab(k)}`) : undefined),
      set: (_t, k, v) => { self.attrs.set(`data-${kebab(k)}`, String(v)); return true; },
      deleteProperty: (_t, k) => { self.attrs.delete(`data-${kebab(k)}`); return true; },
      has: (_t, k) => self.attrs.has(`data-${kebab(k)}`),
      ownKeys: () => [...self.attrs.keys()].filter((a) => a.startsWith("data-")).map((a) => camel(a.slice(5))),
      getOwnPropertyDescriptor: (_t, k) => (self.attrs.has(`data-${kebab(k)}`) ? { enumerable: true, configurable: true, value: self.attrs.get(`data-${kebab(k)}`) } : undefined),
    });
    this.classList = {
      add: (...c) => { const s = new Set(this.className.split(/\s+/).filter(Boolean)); c.forEach((x) => s.add(x)); this.className = [...s].join(" "); },
      remove: (...c) => { this.className = this.className.split(/\s+/).filter((x) => x && !c.includes(x)).join(" "); },
      contains: (c) => this.className.split(/\s+/).includes(c),
      toggle: (c, on) => { const has = this.classList.contains(c); const want = on ?? !has; if (want) this.classList.add(c); else this.classList.remove(c); return want; },
    };
  }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get firstElementChild() { return this.children[0] || null; }
  get className() { return this.attrs.get("class") || ""; }
  set className(v) { this.attrs.set("class", String(v)); }
  get id() { return this.attrs.get("id") || ""; }
  get hidden() { return this.attrs.has("hidden"); }
  set hidden(v) { if (v) this.attrs.set("hidden", ""); else this.attrs.delete("hidden"); }
  get open() { return this.attrs.has("open"); }
  get title() { return this.attrs.get("title") || ""; }
  set title(v) { this.attrs.set("title", String(v)); }
  get src() { return this.attrs.get("src") || ""; }
  set src(v) { this.attrs.set("src", String(v)); }
  get disabled() { return this.attrs.has("disabled"); }
  set disabled(v) { if (v) this.attrs.set("disabled", ""); else this.attrs.delete("disabled"); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  removeAttribute(k) { this.attrs.delete(k); }
  hasAttribute(k) { return this.attrs.has(k); }
  toggleAttribute(k, on) { const want = on ?? !this.attrs.has(k); if (want) this.attrs.set(k, ""); else this.attrs.delete(k); return want; }
  get textContent() { return this.childNodes.map((n) => (n.nodeType === 3 ? n.data : n.textContent)).join(""); }
  set textContent(v) { this._clear(); const t = new Text(String(v)); t.parentNode = this; this.childNodes = v === "" ? [] : [t]; }
  set innerHTML(html) { this._clear(); parse(String(html), this); }
  get innerHTML() { return this.childNodes.map(serialize).join(""); }
  _clear() { for (const n of this.childNodes) n.parentNode = null; this.childNodes = []; }
  _take(n) { if (n.parentNode) n.parentNode.childNodes = n.parentNode.childNodes.filter((x) => x !== n); n.parentNode = this; return n; }
  appendChild(n) { this._take(n); this.childNodes.push(n); return n; }
  append(...ns) { ns.forEach((n) => this.appendChild(typeof n === "string" ? new Text(n) : n)); }
  prepend(...ns) { ns.reverse().forEach((n) => { this._take(n); this.childNodes.unshift(n); }); }
  replaceChildren(...ns) { this._clear(); this.append(...ns); }
  after(...ns) { const p = this.parentNode; let at = p.childNodes.indexOf(this); for (const n of ns) { p._take(n); at = p.childNodes.indexOf(this) + 1 + ns.indexOf(n); p.childNodes.splice(at, 0, n); } }
  remove() { if (this.parentNode) this.parentNode.childNodes = this.parentNode.childNodes.filter((x) => x !== this); this.parentNode = null; }
  contains(n) { for (let x = n; x; x = x.parentNode) if (x === this) return true; return false; }
  *walk() { for (const n of this.children) { yield n; yield* n.walk(); } }
  querySelectorAll(sel) { return [...this.walk()].filter((n) => n.matches(sel, this)); }
  querySelector(sel) { for (const n of this.walk()) if (n.matches(sel, this)) return n; return null; }
  matches(sel, scope) { return sel.split(",").some((s) => matchChain(this, s.trim().split(/\s+/), scope)); }
  closest(sel) { for (let x = this; x && x.nodeType === 1; x = x.parentNode) if (x.matches?.(sel)) return x; return null; }
  addEventListener(type, fn, capture) { (this.listeners[type] ||= []).push({ fn, capture: !!capture }); }
  removeEventListener() {}
  dispatchEvent(event) { (this.events ||= []).push(event); return true; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }; }
  showModal() { this.attrs.set("open", ""); }
  close() { this.attrs.delete("open"); }
  focus() {}
  scrollIntoView() {}
  getAnimations() { return []; }
}
class Text { constructor(data) { this.data = data; this.nodeType = 3; this.parentNode = null; } get textContent() { return this.data; } }

function matchOne(el, part) {
  if (!el || el.nodeType !== 1) return false;
  const re = /([.#]?[\w-]+|\[[^\]]+\]|:not\(([^)]+)\))/g; let m; let tagged = false;
  while ((m = re.exec(part))) {
    const t = m[1];
    if (t.startsWith(":not(")) { if (matchOne(el, m[2])) return false; }
    else if (t.startsWith(".")) { if (!el.classList.contains(t.slice(1))) return false; }
    else if (t.startsWith("#")) { if (el.id !== t.slice(1)) return false; }
    else if (t.startsWith("[")) {
      const [, k, v] = /^\[([\w-]+)(?:="?([^"\]]*)"?)?\]$/.exec(t) || [];
      if (!el.attrs.has(k) || (v !== undefined && el.attrs.get(k) !== v)) return false;
    } else { tagged = true; if (el.localName !== t) return false; }
  }
  return true || tagged;
}
function matchChain(el, parts, scope) {
  if (!matchOne(el, parts.at(-1))) return false;
  const rest = parts.slice(0, -1);
  if (!rest.length) return true;
  for (let x = el.parentNode; x && x !== scope?.parentNode; x = x.parentNode) if (x.nodeType === 1 && matchChain(x, rest, scope)) return true;
  return false;
}
function parse(html, root) {
  const tok = /<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[\w:@.-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  let cur = root; let m;
  while ((m = tok.exec(html))) {
    if (m[1]) { for (let x = cur; x && x !== root.parentNode; x = x.parentNode) if (x.localName === m[1].toLowerCase()) { cur = x.parentNode; break; } }
    else if (m[2]) {
      const el = new Node(m[2].toLowerCase());
      for (const a of m[3].matchAll(/([\w:@.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) el.attrs.set(a[1], (a[2] ?? a[3] ?? a[4] ?? "").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&amp;/g, "&"));
      cur.appendChild(el);
      if (RAW.has(el.localName)) {
        const end = html.indexOf(`</${el.localName}>`, tok.lastIndex);
        el.childNodes = [new Text(html.slice(tok.lastIndex, end))]; tok.lastIndex = end + el.localName.length + 3;
      } else if (!m[4] && !VOID.has(el.localName)) cur = el;
    } else if (m[5]) { const t = new Text(m[5].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")); cur.appendChild(t); }
  }
}
function serialize(n) {
  if (n.nodeType === 3) return n.data;
  const attrs = [...n.attrs].map(([k, v]) => ` ${k}="${String(v).replace(/"/g, "&quot;")}"`).join("");
  return VOID.has(n.localName) ? `<${n.localName}${attrs}>` : `<${n.localName}${attrs}>${n.innerHTML}</${n.localName}>`;
}

class HTMLElement extends Node {
  constructor() { super("custom"); }
  attachShadow() { this.shadowRoot = new Node("shadow-root"); this.shadowRoot.host = this; return this.shadowRoot; }
}
const registry = new Map();
const document = {
  createElement: (tag) => { const C = registry.get(tag); if (C) { const el = new C(); el.localName = tag; el.tagName = tag.toUpperCase(); return el; } return new Node(tag); },
  createTextNode: (t) => new Text(t),
};

/* ------------------------------------------------------------------ load the cards */

async function inline(url) {
  const text = await readFile(url, "utf8"); let pre = "";
  for (const [, names, path] of text.matchAll(/^import \{([^}]+)\} from ["']([^"']+)["'];$/gm)) {
    const list = names.split(",").map((n) => n.trim()).filter(Boolean).map((n) => n.replace(/\s+as\s+/, ": ")).join(", ");
    const inner = await inline(new URL(path, url));
    pre += `const { ${list} } = (() => {\n${inner.pre}${inner.body.replace(/^export /gm, "")}\nreturn { ${list.replace(/(\w+): (\w+)/g, "$1")} };\n})();\n`;
  }
  return { pre, body: text.replace(/^import .*$/gm, "") };
}
const dashUrl = new URL("../src/cards/th-tesla-dashboard-card/th-tesla-dashboard-card.js", import.meta.url);
const premUrl = new URL("../src/cards/th-tesla-premium-card/th-tesla-premium-card.js", import.meta.url);
const dash = await inline(dashUrl);
const prem = await inline(premUrl);
// The premium card's own imports are inlined after the dashboard card (they may repeat names, so in a block of their own).
const declared = new Set([...dash.pre.matchAll(/^const \{ ([^}]+) \} = /gm)].flatMap((m) => m[1].split(",").map((n) => n.trim())));
const premPre = prem.pre.split(/(?=^const \{ )/m).filter((block) => {
  const names = /^const \{ ([^}]+) \} = /.exec(block)?.[1].split(",").map((n) => n.trim()) || [];
  return !names.length || names.some((n) => !declared.has(n));
}).join("");
const source = `${dash.pre}${dash.body}\n${premPre}${prem.body}`;
const context = {
  HTMLElement, document, Node, Event: class { constructor(type) { this.type = type; } }, CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
  customElements: { define: (n, c) => registry.set(n, c), get: (n) => registry.get(n) },
  window: { customCards: [], addEventListener() {}, dispatchEvent() {} }, console: { info() {}, warn() {}, log() {}, error() {} },
  Intl, Date, Math, JSON, Number, String, Array, Object, Set, Map, Promise, RegExp, Error, Symbol, Proxy, encodeURIComponent, decodeURIComponent,
  requestAnimationFrame: (fn) => { fn(Date.now() + 1e6); return 0; }, cancelAnimationFrame() {}, IntersectionObserver: undefined, ResizeObserver: undefined,
  setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, performance: { now: () => Date.now() },
};
vm.runInNewContext(source, context, { filename: premUrl.pathname });
const Card = registry.get("th-tesla-premium-card");
assert.ok(Card, "th-tesla-premium-card registers");
assert.ok(registry.get("th-tesla-dashboard-card"), "it builds on th-tesla-dashboard-card");
assert.equal(context.window.customCards.filter((c) => c.type === "th-tesla-premium-card").length, 1, "one card-picker entry");

/* ------------------------------------------------------------------ example car (no real names) */

const now = Date.now();
const iso = (ms) => new Date(now + ms).toISOString();
const s = (state, attributes = {}) => ({ state: String(state), attributes, last_updated: iso(-60e3), last_changed: iso(-60e3) });
const config = {
  type: "custom:th-tesla-premium-card", name: "Bil",
  vehicle: { model: "auto", image: "/local/tesla/car.webp", photos: { charging: "/local/tesla/plugged.webp", parked: "/local/tesla/parked.webp", top: "/local/tesla/top.webp",
    cable: { path: "M10 10 L20 20 L30 40", width: 100, height: 60 } } },
  location_entity: "device_tracker.car",
  entities: {
    battery: "sensor.car_battery", range: "sensor.car_range", odometer: "sensor.car_odometer", temperature_inside: "sensor.car_inside",
    temperature_outside: "sensor.car_outside", charger: "binary_sensor.car_plugged_in", charging: "binary_sensor.car_charging",
    tpms_front_left: "sensor.car_tpms_fl", tpms_front_right: "sensor.car_tpms_fr", tpms_rear_left: "sensor.car_tpms_rl", tpms_rear_right: "sensor.car_tpms_rr",
    charger_mode: "sensor.wallbox_mode", last_charge: "sensor.car_last_charge", charges_needing_price: "sensor.car_charges_needing_price",
  },
  tpms: { unit: "bar" },
  smart_charge: "select.car_charge_mode",
  car_controls: {
    lock: ["lock.car_ble_doors", "lock.car_doors"], climate: ["climate.car_ble_climate", "climate.car_climate"], charge_port: ["cover.car_charge_port"],
    sentry: ["switch.car_sentry"], flash: ["button.car_flash"], charge_limit: ["number.car_charge_limit"], charge_current: ["number.car_charge_current"],
  },
};

function states(kind) {
  const plugged = kind === "plugged" || kind === "charging";
  const st = {
    "sensor.car_battery": s(kind === "charging" ? 48 : 70, { unit_of_measurement: "%" }), "sensor.car_range": s(300, { unit_of_measurement: "km" }),
    "sensor.car_odometer": s(12345, { unit_of_measurement: "km" }), "sensor.car_inside": s(9, { unit_of_measurement: "°C" }), "sensor.car_outside": s(2, { unit_of_measurement: "°C" }),
    "binary_sensor.car_plugged_in": s(plugged ? "on" : "off"), "binary_sensor.car_charging": s(kind === "charging" ? "on" : "off"),
    "sensor.wallbox_mode": s(kind === "charging" ? "connected_charging" : plugged ? "connected_requesting" : "disconnected"),
    "sensor.car_tpms_fl": s(2.9, { unit_of_measurement: "bar" }), "sensor.car_tpms_fr": s(2.9, { unit_of_measurement: "bar" }),
    "sensor.car_tpms_rl": s(kind === "away" ? 1.6 : 2.9, { unit_of_measurement: "bar" }), "sensor.car_tpms_rr": s(2.9, { unit_of_measurement: "bar" }),
    "device_tracker.car": s(kind === "away" ? "not_home" : "home", { latitude: 1, longitude: 2 }),
    "select.car_charge_mode": s(kind === "charging" ? "now" : "smart", { options: ["smart", "fixed", "now", "price_cap", "off", "manual"] }),
    "sensor.car_charge_status": s(kind === "charging" ? "charging" : plugged ? "waiting" : "disconnected", {
      manual_hold: kind === "charging", battery_level_estimated: kind === "away" ? true : kind === "charging" ? false : undefined, battery_level: kind === "away" ? 66 : kind === "charging" ? 49.5 : undefined, battery_level_age_minutes: kind === "away" ? 6 : undefined, trip_active: false }),
    "sensor.car_next_charge_start": s(iso(3600e3), { blocks: [], prices: [] }),
    "sensor.car_last_charge": s(40, kind === "away"
      ? { location_kind: "public", started_at: iso(-5 * 3600e3), ended_at: iso(-4 * 3600e3), kwh: 20, price: 40 }
      : { location_kind: "home", started_at: iso(-50 * 3600e3), ended_at: iso(-48 * 3600e3), kwh: 20, price: 40 }),
    "sensor.car_charges_needing_price": s(0),
    "number.car_public_charge_energy": s(0), "number.car_public_charge_price": s(0), "button.car_log_public_charge": s("unknown"),
    "lock.car_ble_doors": s("locked"), "lock.car_doors": s("locked"),
    "climate.car_ble_climate": s("unavailable"), "climate.car_climate": s(kind === "away" ? "heat_cool" : "off", { temperature: 21, min_temp: 15, max_temp: 28, target_temp_step: 0.5 }),
    "cover.car_charge_port": s("closed"), "switch.car_sentry": s("off"), "button.car_flash": s("unknown"),
    "number.car_charge_limit": s(80, { min: 50, max: 100, step: 1 }), "number.car_charge_current": s(16, { min: 0, max: 16, step: 1 }),
  };
  return st;
}

function render(kind, width = 1400) {
  const card = document.createElement("th-tesla-premium-card");
  const calls = [];
  card.setConfig(config);
  card._connected = true; card._visible = true;
  card.hass = { states: states(kind), language: "da", locale: { language: "da", number_format: "language", time_format: "24" }, config: { time_zone: "Europe/Copenhagen" },
    themes: { darkMode: false }, entities: {}, devices: {}, hassUrl: (p) => p, callService: async (...a) => { calls.push(a); }, callWS: async () => ({}) };
  card._flush();
  card._r.wrap.offsetWidth = width;
  card._force = true; card._flush();
  return { card, calls, root: card.shadowRoot };
}
const click = (card, el) => {
  const event = { target: el, stopImmediatePropagation() { this.stopped = true; }, preventDefault() {} };
  for (const { fn, capture } of card.shadowRoot.listeners.click.filter((l) => l.capture)) fn(event);
  if (!event.stopped) for (const { fn } of card.shadowRoot.listeners.click.filter((l) => !l.capture)) fn(event);
  return event;
};
// Objects from the card live in the vm realm: compare them as plain JSON.
const same = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), b, msg);
const fold = (root, key) => root.querySelector(`.pv-fold[data-fold="${key}"]`);
const isOpen = (root, key) => fold(root, key).hasAttribute("data-open");

/* ------------------------------------------------------------------ rendering */

{
  const { root, card } = render("plugged");
  assert.ok(root.querySelector(".pv-dash"), "one surface");
  assert.deepEqual([...root.querySelectorAll(".pv-fold")].map((f) => f.dataset.fold), ["charge", "climate", "map", "tpms", "tyres", "history"], "sections in order");
  assert.ok(fold(root, "tyres").hidden, "no tyre sets in EV Ledger: no tyre section");
  // One picture of the car: the photo sits in the hero; the top-view photo is gone; no other car picture.
  const heroCar = root.querySelector(".hero-car");
  assert.ok(heroCar.contains(card._r.chargeArt), "the plugged-in photo is the hero picture");
  assert.equal(root.querySelector("[data-r=topPhoto]"), null, "no top-view car photo");
  const carImgs = root.querySelectorAll("img").filter((img) => /tesla|car/.test(img.getAttribute("src") || ""));
  assert.ok(carImgs.every((img) => heroCar.contains(img)), "every car picture is inside the hero");
  assert.equal(carImgs.filter((img) => !img.hidden && !(img === card._r.carImg && !card._r.chargeArt.hidden)).length, 1, "exactly one car picture shows");
  assert.match(root.querySelector("style:last-of-type")?.textContent || [...root.querySelectorAll("style")].at(-1).textContent, /\.hero-car:has\(\.charge-art:not\(\[hidden\]\)\)>img\{display:none\}/, "the drawn car hides behind the photo");
  assert.equal(card._r.chargeArtImg.getAttribute("src"), "/local/tesla/plugged.webp", "plugged in: the photo with the cable");
  assert.equal(root.querySelector(".pv-dash").dataset.pv, "plugged");
  assert.ok(isOpen(root, "charge"), "plugged in: charging stands open");
  assert.ok(!isOpen(root, "climate") && !isOpen(root, "map") && !isOpen(root, "tpms"), "the rest is folded");
  assert.ok(isOpen(root, "history"), "history stands open on a wide screen");
  assert.match(fold(root, "climate").querySelector("[data-pvsum]").textContent, /^Slukket/, "folded climate: one line");
  assert.equal(root.querySelector(".pv-notes").innerHTML, "", "no notes when nothing is wrong");
  assert.ok(!card._r.ring.hasAttribute("data-est"), "battery not estimated");
}
{
  const { root, card } = render("unplugged", 560);
  assert.ok(!isOpen(root, "charge"), "unplugged at home: charging folds to one line");
  assert.match(fold(root, "charge").querySelector("[data-pvsum]").textContent, /Ikke tilsluttet/);
  assert.ok(!isOpen(root, "history"), "phone: history folds");
  assert.equal(card._r.chargeArtImg.getAttribute("src"), "/local/tesla/parked.webp", "unplugged: the parked photo");
  assert.equal(root.querySelector(".pv-dash").dataset.pv, "idle");
}
{
  const { root, card } = render("charging");
  assert.equal(root.querySelector(".pv-dash").dataset.pv, "charging");
  assert.match(root.querySelector(".pv-notes").textContent, /Lad nu gælder, til bilen tages fra/, "manual hold is said under the hero");
  assert.ok(isOpen(root, "charge"));
  assert.ok(card._r.hero.hasAttribute("data-charging") || root.querySelector(".pv-dash").dataset.pv === "charging");
}
{
  const { root, card } = render("away");
  assert.ok(isOpen(root, "map"), "away: the map opens");
  assert.ok(isOpen(root, "climate"), "climate on: climate opens");
  assert.ok(isOpen(root, "tpms"), "low tyre: tyre pressure opens");
  assert.match(root.querySelector(".pv-notes").textContent, /Dæktryk/, "a warning only when something is wrong");
  assert.ok(card._r.ring.hasAttribute("data-est"), "estimated battery marked");
  // One indication, the ring filled to the estimated value (never a full dashed circle), the range from the same value.
  assert.equal(root.querySelector('[data-r="soc"]').textContent, "66");
  assert.equal(card._r.ringFill.getAttribute("stroke-dasharray").split(" ")[0], "66");
  assert.equal(root.querySelectorAll(".pv-est").length, 0, "no second anslået tag");
  assert.ok(!root.querySelector('[data-r="socEst"]').hidden, "the one anslået tag");
  assert.match(root.querySelector('[data-r="range"]').textContent, /^283\s?km$/, "range 300 km × 66/70");
  assert.doesNotMatch(card.constructor.styles || root.querySelector("style")?.textContent || "", /data-est\][^{]*\.ring-fill\{stroke-dasharray/, "no CSS dash pattern over the fill");
  assert.equal(card._pcOpen, true, "public charging opens after a charge away from home");
  assert.equal(root.querySelector('[data-pvcl="powerText"]').textContent, "Sluk");
}
{
  // Charging with a fresh car reading: EV Ledger's level is shown, without "anslået".
  const { root, card } = render("charging");
  assert.equal(root.querySelector('[data-r="soc"]').textContent, "50");
  assert.ok(!card._r.ring.hasAttribute("data-est"), "fresh: not estimated");
  assert.ok(root.querySelector('[data-r="socEst"]').hidden);
}

/* ------------------------------------------------------------------ folding by hand */

{
  const { root, card } = render("unplugged");
  click(card, fold(root, "climate").querySelector(".pv-fh"));
  assert.ok(isOpen(root, "climate"), "a folded section opens on tap");
  assert.equal(fold(root, "climate").querySelector(".pv-fh").getAttribute("aria-expanded"), "true");
  click(card, fold(root, "climate").querySelector(".pv-fh"));
  assert.ok(!isOpen(root, "climate"), "and folds again");
}

/* ------------------------------------------------------------------ every control's service call */

{
  const { root, card, calls } = render("unplugged");
  const one = (sel) => { calls.length = 0; const el = root.querySelector(sel); assert.ok(el, `${sel} exists`); click(card, el); return calls.slice(); };
  // Climate section: power and ± (± sends after the taps stop, so it is flushed by hand here).
  same(one(".pv-cl [data-qcpower]")[0].slice(0, 3), ["climate", "turn_on", { entity_id: "climate.car_climate" }], "climate on via the reachable entity (Bluetooth is unavailable)");
  one('.pv-cl [data-qctemp="1"]');
  assert.equal(card._qcTemp, 21.5, "+ raises the target at once");
  assert.equal(root.querySelector('[data-pvcl="target"]').textContent, "21,5 °C", "the target shows the new value before the car answers");
  // The car controls row.
  for (const [key, domain] of [["lock", "lock"], ["charge_port", "cover"], ["sentry", "switch"], ["flash", "button"]]) {
    calls.length = 0;
    const btn = root.querySelector(`.qc [data-cc="${key}"]`);
    assert.ok(btn, `${key} button`);
    click(card, btn); if (!calls.length) click(card, btn); // unlock/open asks for a second tap
    assert.equal(calls[0]?.[0], domain, `${key} calls ${domain}`);
  }
  // Charge plan modes, default plan, options.
  for (const mode of ["fixed", "now", "price_cap", "off", "manual"]) {
    calls.length = 0; card._sc("charge_mode").state = "smart";
    click(card, root.querySelector(`[data-scmode="${mode}"]`));
    if (!calls.length) click(card, root.querySelector(`[data-scmode="${mode}"]`)); // a plan change may ask for a second tap
    same(calls[0]?.slice(0, 3), ["select", "select_option", { entity_id: "select.car_charge_mode", option: mode }], `mode ${mode}`);
  }
  // Fold toggles never call a service.
  calls.length = 0; click(card, fold(root, "map").querySelector(".pv-fh")); assert.equal(calls.length, 0);
}
{
  // While "Lad nu" holds until unplugged, a mode change asks first.
  const { root, card, calls } = render("charging");
  if (!card._pvParentConfirms()) {
    click(card, root.querySelector('[data-scmode="smart"]'));
    assert.equal(calls.length, 0, "no change before the answer");
    assert.ok(card._pv.dlg.hasAttribute("open"), "the confirm opens");
    assert.match(card._pv.dlg.textContent, /Lad nu gælder, til bilen tages fra/);
    click(card, card._pv.dlg.querySelector('[data-pvhold="keep"]'));
    assert.equal(calls.length, 0, "keep: nothing is sent");
    click(card, root.querySelector('[data-scmode="smart"]'));
    click(card, card._pv.dlg.querySelector('[data-pvhold="switch"]'));
    same(calls[0]?.slice(0, 3), ["select", "select_option", { entity_id: "select.car_charge_mode", option: "smart" }], "switch: the new plan is sent");
  }
}

/* ------------------------------------------------------------------ number glide parsing */

{
  const parse = context.tpvParse;
  assert.deepEqual({ ...parse("1.234,5 km") }, { n: 1234.5, digits: 1, post: " km" });
  assert.equal(parse("—"), null);
}

/* ------------------------------------------------------------------ page entry: count up, then glide */

{
  const { root, card } = render("unplugged");
  const frames = [];
  const sync = context.requestAnimationFrame;
  context.requestAnimationFrame = (fn) => { frames.push(fn); return 0; };
  const run = (ms) => { const list = frames.splice(0); list.forEach((fn) => fn(Date.now() + ms)); };
  card.connectedCallback();
  assert.ok(root.querySelector(".pv-dash").hasAttribute("data-enter"), "entering the view starts the entry animations");
  while (frames.length && !card._r.soc.dataset.pvTo) run(0); // the queued update
  run(275);
  const mid = Number(card._r.soc.textContent);
  assert.ok(mid > 0 && mid < 70, `the battery counts up from zero on entry (${mid})`);
  run(5000);
  assert.equal(card._r.soc.textContent, "70");
  assert.equal(card._pvEntering, false, "only the first update after entry counts from zero");
  card._hass.states["sensor.car_battery"] = s(80, { unit_of_measurement: "%" });
  card._hass = { ...card._hass, states: { ...card._hass.states } };
  card._force = true; card._flush();
  run(275);
  const glide = Number(card._r.soc.textContent);
  assert.ok(glide > 70 && glide < 80, `a later change glides from the old value (${glide})`);
  run(5000);
  context.requestAnimationFrame = sync;
}

/* ------------------------------------------------------------------ saving of waiting vs charging now */

{
  const save = context.tpvSaving;
  const at = (h) => new Date(now + h * 3600e3).toISOString();
  // EV Ledger's own alternatives: now 127.88, plan 124.44 -> 3 kr. saved by waiting until the block.
  const plan = { blocks: [{ start: at(2), end: at(6), kwh: 50, cost: 124.44 }], alternatives: { now: { cost: 127.88 }, smart: { cost: 124.44 } } };
  same(save({ plan, plannedCost: "124.44", plannedEnergy: "50", mode: "smart", nowMs: now }).more, { amount: 3, charging: false, at: now + 2 * 3600e3 });
  // Charging now: the extra price against the plan.
  same(save({ plan, mode: "now", nowMs: now }).more, { amount: 3, charging: true, at: null });
  // Under 2 kr.: no line.
  assert.equal(save({ plan: { ...plan, alternatives: { now: { cost: 125.5 }, smart: { cost: 124.44 } } }, plannedCost: "124.44", mode: "smart", nowMs: now }), null);
  // Without alternatives: needed kWh x prices from now over as long as the plan charges, against the blocks' cost.
  const prices = Array.from({ length: 32 }, (_, i) => ({ t: new Date(now + i * 900e3).toISOString(), p: i < 8 ? 3 : 1 }));
  const r = save({ plan: { blocks: [{ start: at(2), end: at(4), kwh: 20, cost: 20 }], prices, slot_minutes: 15 }, plannedEnergy: "20", mode: "smart", nowMs: now });
  same(r.more, { amount: 40, charging: false, at: now + 2 * 3600e3 });
  // EV Ledger's wait-for-a-cheaper-day offer.
  const w = save({ plan: { limit_wait: false, limit_saving: 20.15, limit_cheaper: [{ start: at(70) }] }, mode: "smart", nowMs: now });
  same(w.wait, { amount: 20, at: now + 70 * 3600e3 });
  assert.equal(save({ plan: { limit_wait: true, limit_saving: 20 }, mode: "smart", nowMs: now }), null, "already waiting: no offer");
  // On the page: right under the charger row with "Lad nu", while plugged in.
  const st = states("plugged");
  st["sensor.car_next_charge_start"].attributes = { blocks: plan.blocks, prices: [] };
  st["sensor.car_planned_charge_cost"] = s(124.44, { alternatives: plan.alternatives });
  st["sensor.car_planned_charge_energy"] = s(50);
  const card = document.createElement("th-tesla-premium-card"); card.setConfig(config);
  card.hass = { states: st, language: "da", locale: { language: "da", number_format: "language" }, config: { time_zone: "Europe/Copenhagen" }, themes: {}, entities: {}, devices: {}, hassUrl: (x) => x, callService: async () => {}, callWS: async () => ({}) };
  card._flush();
  const line = card.shadowRoot.querySelector(".pv-save");
  assert.ok(line && !line.hidden, "the saving line shows");
  assert.equal(line.parentNode.childNodes.filter((n) => n.nodeType === 1).indexOf(line), line.parentNode.children.indexOf(card.shadowRoot.querySelector(".charge .monta")) + 1, "right after the charger row with Lad nu");
  assert.match(line.textContent, /^Venter du til kl\. \d\d[.:]\d\d, sparer du ca\. 3 kr\. mod at lade nu\.$/);
}

/* ------------------------------------------------------------------ price chart and phone messages */

{
  const st = states("plugged");
  const q = 15 * 60e3; const t0 = Math.floor(now / q) * q;
  const prices = Array.from({ length: 32 }, (_, i) => ({ t: new Date(t0 + i * q).toISOString(), p: +(1.6 + 0.6 * Math.sin(i / 5)).toFixed(3) }));
  st["sensor.car_next_charge_start"] = s(new Date(t0 + 8 * q).toISOString(), { blocks: [{ start: new Date(t0 + 8 * q).toISOString(), end: new Date(t0 + 14 * q).toISOString(), kwh: 10, cost: 15 }],
    prices, slot_minutes: 15, deadline: new Date(t0 + 30 * q).toISOString(), deadline_target: 100 });
  st["switch.car_confirm_plan_on_phone"] = s("off", { phones: ["notify.mobile_app_pixel_8", "notify.mobile_app_tablet"] });
  st["switch.car_notify_plan_on_phone"] = s("on");
  st["button.car_send_plan_to_phone"] = s("unknown");
  const card = document.createElement("th-tesla-premium-card"); card.setConfig(config);
  const calls = [];
  card.hass = { states: st, language: "da", locale: { language: "da", number_format: "language" }, config: { time_zone: "Europe/Copenhagen" }, themes: {}, entities: {}, devices: {},
    hassUrl: (x) => x, callService: async (...a) => { calls.push(a); }, callWS: async () => ({}) };
  card._flush();
  const root = card.shadowRoot;
  // Chart: soft bars in the accent for the planned quarters, nu, Klar kl., hours, min and max.
  const chart = root.querySelector(".sc-chart .pvc");
  assert.ok(chart, "the premium chart replaces the old svg");
  assert.equal(root.querySelector(".sc-chart svg"), null, "no old svg bars");
  const bars = root.querySelectorAll(".pvc-b");
  assert.equal(bars.length, card._scBars.length, "one bar per price slot, same data");
  assert.ok(bars.every((b) => b.hasAttribute("data-gr")), "bars grow in via entry-anim");
  assert.equal(bars.filter((b) => b.classList.contains("on")).length, card._scBars.filter((b) => b.on).length, "planned slots highlighted");
  assert.ok(root.querySelector(".pvc-now"), "a nu marker");
  assert.match(root.querySelector(".pvc-mark.deadline")?.textContent || "", /^Klar \d\d[.:]\d\d$/, "the Klar kl. line");
  assert.equal(root.querySelector("em.lo")?.textContent, `${(Math.min(...prices.slice(0, 32).map((x) => x.p))).toFixed(2).replace(".", ",")} kr`.replace(/^(\d),/, "$1,"), "min price label");
  assert.ok(root.querySelector("em.hi"), "max price label");
  assert.ok(root.querySelector(".pvc-ax span.n")?.textContent === "nu" && root.querySelectorAll(".pvc-ax span").length > 2, "hour labels");
  const pt = card._scPoint(0.5);
  assert.ok(pt && pt.y > 0 && pt.y < 1, "tap/hover point still resolves");
  // Phone messages: rows with toggles, a send action with a second tap, the phones as their own row.
  const nl = root.querySelector(".pv-nl");
  assert.ok(nl && !nl.hidden, "the list shows");
  assert.equal(root.querySelector('[data-pvn="info"]').getAttribute("aria-checked"), "true");
  assert.equal(root.querySelector('[data-pvn="confirm"]').getAttribute("aria-checked"), "false");
  assert.equal(root.querySelector('[data-pvn="phonesT"]').textContent, "Sendes til 2 mobiler");
  assert.match(root.querySelector('[data-pvn="phonesS"]').textContent, /^Pixel 8, Tablet/);
  calls.length = 0; click(card, root.querySelector('[data-pvn="info"]'));
  same(calls[0]?.slice(0, 3), ["switch", "toggle", { entity_id: "switch.car_notify_plan_on_phone" }], "message toggle");
  calls.length = 0; click(card, root.querySelector('[data-pvn="confirm"]'));
  same(calls[0]?.slice(0, 3), ["switch", "toggle", { entity_id: "switch.car_confirm_plan_on_phone" }], "confirm toggle");
  calls.length = 0; click(card, root.querySelector('[data-pvn="send"]'));
  assert.equal(calls.length, 0, "send asks first");
  assert.ok(root.querySelector('[data-pvn="send"]').hasAttribute("data-armed"));
  assert.match(root.querySelector('[data-pvn="sendS"]').textContent, /Tryk igen/);
  click(card, root.querySelector('[data-pvn="send"]'));
  same(calls[0]?.slice(0, 3), ["button", "press", { entity_id: "button.car_send_plan_to_phone" }], "second tap sends");
}

console.log("th-tesla-premium-card tests passed");
