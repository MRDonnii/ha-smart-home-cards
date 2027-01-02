// Medicine overview (Claude AI, 2027-01-02): what was taken today, tick off or correct any day, and on how many days
// this week and month. Reads a sensor with attributes { log: { "YYYY-MM-DD": ["HH:MM"] }, start } filled from a contact
// sensor on the medicine box; with a medicine list and an intake log next to it (intake.js) single medicines can be
// ticked off. Used on its own and as the "Medicin" tab in the person popup.
import { keepScroll } from "../shared/keep-scroll.js";
import { isPhoneApp } from "./phone.js";
import { SLOTS, slotByKey, related, cleanMedicines, countable, cleanDay, qtyInSlot, qtyInDay, slotTime, setSlot, addOne, removeOne, changes, progress } from "./intake.js";
import { dayState, tally, fullMornings, todayHeadline } from "./day.js";
import { WEEKDAYS, MONTHS, dayKey, fromKey, addDays, cleanLog, startDay, dayStatus, summary, weekKeys, monthKeys, morningStreak, headline } from "./stats.js";

const CSS = `:host{display:block;container-type:inline-size;--ok:#37e69a;--later:#58b9ff;--wait:#ffb347;--miss:#ff5d6c}
*{box-sizing:border-box}button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.card{padding:16px;border-radius:var(--ha-card-border-radius,20px);background:var(--ha-card-background,var(--card-background-color,#172536));box-shadow:var(--ha-card-box-shadow,none);color:var(--primary-text-color,#e8eef5)}
.card.embedded{padding:0;background:none;box-shadow:none;border-radius:0}
.title{display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:16px;font-weight:800}.title ha-icon{--mdc-icon-size:20px;color:var(--ok)}
.cols{display:grid;grid-template-columns:minmax(0,1fr);gap:0 24px}
.hero{--t:var(--ok);display:flex;align-items:center;gap:14px;padding:14px;border-radius:18px;background:linear-gradient(135deg,color-mix(in srgb,var(--t) 24%,transparent),color-mix(in srgb,var(--t) 7%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--t) 35%,transparent)}
.hero.later{--t:var(--later)}.hero.wait{--t:var(--wait)}.hero.miss{--t:var(--miss)}
.hero .ic{flex:none;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:var(--t);color:#0b1620}.hero .ic ha-icon{--mdc-icon-size:28px}
.hero .tx{min-width:0;display:flex;flex-direction:column;gap:3px}.hero b{font-size:19px;font-weight:800;line-height:1.15}.hero small{font-size:13px;color:var(--secondary-text-color,#a7b2c2)}
.hero .streak{display:inline-flex;align-items:center;gap:4px;width:max-content;margin-top:2px;font-size:11.5px;font-weight:800;color:var(--t)}.hero .streak ha-icon{--mdc-icon-size:14px}
.edit{margin-top:12px;padding:12px;border-radius:18px;background:color-mix(in srgb,var(--primary-text-color,#fff) 5%,transparent);scroll-margin-top:12px}
.nav{display:flex;align-items:center;gap:8px}.nav b{flex:1;text-align:center;font-size:14.5px;font-weight:800}.nav b small{display:block;font-size:11px;font-weight:700;color:var(--secondary-text-color,#a7b2c2)}
.round{flex:none;width:36px;height:36px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--primary-text-color,#fff) 9%,transparent)}.round[disabled]{opacity:.25;cursor:default}.round ha-icon{--mdc-icon-size:20px}
.sh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:14px 0 2px;min-height:26px}.sh h4{margin:0}.sh h4 small{margin-left:6px;font-size:11px;font-weight:700;letter-spacing:0;text-transform:none}
.link{padding:4px 12px;border:0;border-radius:999px;font-size:12px;font-weight:800;color:var(--ok);background:color-mix(in srgb,var(--ok) 14%,transparent)}
.done{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:800;color:var(--ok)}.done ha-icon{--mdc-icon-size:16px}
.med{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;margin-top:6px;padding:6px 10px;border:0;border-radius:14px;text-align:left;background:color-mix(in srgb,var(--primary-text-color,#fff) 5%,transparent)}.med.on{background:color-mix(in srgb,var(--ok) 18%,transparent)}
.med .box{flex:none;width:26px;height:26px;border-radius:9px;display:grid;place-items:center;box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--primary-text-color,#fff) 35%,transparent)}.med.on .box{background:var(--ok);box-shadow:none;color:#0b1620}.med .box ha-icon{--mdc-icon-size:19px;display:flex}
.nm{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}.nm b{font-size:14.5px;font-weight:800;overflow-wrap:anywhere}.nm small{font-size:11.5px;color:var(--secondary-text-color,#a7b2c2)}.nm small.over{color:var(--miss);font-weight:800}
.count{cursor:default}.qty{flex:none;display:flex;align-items:center;gap:8px;font-size:16px;font-weight:800;font-variant-numeric:tabular-nums}.qty span{min-width:14px;text-align:center}.qty button{width:36px;height:36px;padding:0;border:0;border-radius:50%;font-size:20px;font-weight:800;line-height:1;background:color-mix(in srgb,var(--primary-text-color,#fff) 12%,transparent)}.qty button[disabled]{opacity:.3;cursor:default}
.opened{margin-top:10px;font-size:12px;color:var(--secondary-text-color,#a7b2c2)}
.err{margin-top:8px;font-size:12px;color:var(--miss)}
.day{margin-top:12px}.bar{position:relative;height:26px;border-radius:999px;background:color-mix(in srgb,var(--primary-text-color,#fff) 6%,transparent)}
.bar .zone{position:absolute;top:0;bottom:0;background:color-mix(in srgb,var(--wait) 14%,transparent)}
.bar .now{position:absolute;top:3px;bottom:3px;width:2px;border-radius:2px;background:color-mix(in srgb,var(--primary-text-color,#fff) 45%,transparent)}
.bar .dot{position:absolute;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;display:grid;place-items:center;background:var(--ok);color:#0b1620}.bar .dot.later{background:var(--later)}.bar .dot ha-icon{--mdc-icon-size:12px;display:flex}
.axis{display:flex;justify-content:space-between;margin-top:4px;padding:0 2px;font-size:10px;color:var(--secondary-text-color,#a7b2c2)}
.times{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.times span{padding:4px 10px;border-radius:999px;font-size:12.5px;font-weight:800;font-variant-numeric:tabular-nums;background:color-mix(in srgb,var(--ok) 16%,transparent)}.times span.later{background:color-mix(in srgb,var(--later) 18%,transparent)}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}
.st{display:flex;flex-direction:column;gap:2px;min-width:0;padding:10px;border-radius:16px;background:color-mix(in srgb,var(--primary-text-color,#fff) 5%,transparent)}
.st span{font-size:10px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--secondary-text-color,#a7b2c2)}
.st b{font-size:20px;font-weight:800;line-height:1.15;font-variant-numeric:tabular-nums;white-space:nowrap}.st small{font-size:11px;color:var(--secondary-text-color,#a7b2c2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
h4{margin:16px 0 8px;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--secondary-text-color,#a7b2c2)}
.week,.month{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
.d{--t:transparent;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0;padding:0;border:0;border-radius:12px;background:color-mix(in srgb,var(--primary-text-color,#fff) 5%,transparent)}
.week .d{height:62px}.month .d{height:38px}
.d.morning,.d.full{--t:var(--ok)}.d.later,.d.opened{--t:var(--later)}.d.part{--t:var(--wait)}
.d.morning,.d.later,.d.full,.d.opened,.d.part{background:color-mix(in srgb,var(--t) 26%,transparent)}
.d.missed{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--miss) 65%,transparent)}
.d.off{opacity:.38}.d[disabled]{cursor:default}
.d.today{outline:2px solid var(--primary-text-color,#fff);outline-offset:-2px}
.d.sel{box-shadow:inset 0 0 0 2.5px var(--later);opacity:1}
.d:focus{outline-color:transparent}.d.today:focus{outline-color:var(--primary-text-color,#fff)}.d:focus-visible{outline:2px solid var(--later)}
.d em{font-style:normal;font-size:10px;font-weight:700;color:var(--secondary-text-color,#a7b2c2)}.d b{font-size:13px;font-weight:800;line-height:1}
.week .d i{font-style:normal;font-size:10px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;min-height:11px}
.dots{display:flex;gap:3px;min-height:7px;margin-top:2px}.dots u{width:11px;height:5px;border-radius:3px;background:color-mix(in srgb,var(--primary-text-color,#fff) 18%,transparent)}.dots u.on{background:var(--ok)}.dots u.some{background:var(--wait)}
.d sup{position:absolute;top:2px;right:4px;font-size:9px;font-weight:800;color:var(--t)}
.mhead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:16px 0 8px}.mhead h4{margin:0;flex:1;text-align:center}
.mhead .round{width:30px;height:30px}
.wd{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin-bottom:4px;text-align:center;font-size:10px;font-weight:700;color:var(--secondary-text-color,#a7b2c2)}
.msum{margin-top:8px;text-align:center;font-size:12px;color:var(--secondary-text-color,#a7b2c2)}
.detail{margin-top:8px;padding:9px 12px;border-radius:12px;font-size:12.5px;background:color-mix(in srgb,var(--primary-text-color,#fff) 7%,transparent)}
.legend{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:12px;font-size:11px;color:var(--secondary-text-color,#a7b2c2)}
.legend span{display:inline-flex;align-items:center;gap:5px}.legend i{width:10px;height:10px;border-radius:4px;background:var(--ok)}.legend i.l{background:var(--later)}.legend i.p{background:var(--wait)}.legend i.m{background:none;box-shadow:inset 0 0 0 1.5px var(--miss)}
.missing{font-size:13px;color:var(--secondary-text-color,#a7b2c2)}
@container (min-width:680px){.cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.cols>div:last-child>:first-child{margin-top:0}}`;

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LETTERS = ["ma", "ti", "on", "to", "fr", "lø", "sø"];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const longDate = (d) => `${cap(WEEKDAYS[d.getDay()])} ${d.getDate()}. ${MONTHS[d.getMonth()]}`;
/** Days that can be edited back in time (the intake log keeps 190). */
const KEEP_DAYS = 189;

class HAMedicineCard extends HTMLElement {
  static getStubConfig() { return { entity: "sensor.example_medicine_log" }; }
  static getConfigForm() { return { schema: [{ name: "entity", required: true, selector: { entity: { domain: "sensor" } } }, { name: "title", selector: { text: {} } }, { name: "mobile_only", selector: { boolean: {} } }] }; }
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._sel = null; this._month = null; this._day = null; this._local = null; this._error = "";
    this.shadowRoot.addEventListener("click", (e) => this._click(e));
  }
  setConfig(c) {
    if (!c?.entity) throw new Error("entity mangler");
    this._config = { title: "Medicin", morning_from: 4, morning_until: 12, ...c };
    this._sig = null; this._render();
  }
  set hass(h) { this._hass = h; this._render(); }
  connectedCallback() { this._render(); }
  disconnectedCallback() { clearTimeout(this._localTimer); }
  getCardSize() { return 9; }
  _now() { return new Date(); }
  _ids() { return related(this._config.entity, this._config); }
  _medicines() {
    const st = this._hass.states[this._ids().list];
    return st ? cleanMedicines(st.attributes?.medicines) : [];
  }
  _ctx(now) {
    const st = this._hass.states[this._config.entity];
    const log = cleanLog(st?.attributes?.log); const today = dayKey(now);
    const taken = { ...(this._hass.states[this._ids().intake]?.attributes?.taken || {}) };
    // A tick shows at once; the local copy is dropped when the sensor has caught up.
    if (this._local) {
      if (changes(taken[this._local.day], this._local.times).length) taken[this._local.day] = this._local.times;
      else this._local = null;
    }
    const first = [st?.attributes?.start, ...Object.keys(taken).filter((k) => Object.keys(cleanDay(taken[k])).length)].filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k || "")).sort()[0];
    return { st, log, today, taken, medicines: this._medicines(), start: startDay(log, first, today), from: Number(this._config.morning_from), until: Number(this._config.morning_until) };
  }
  _redraw() { this._sig = null; this._render(); }
  /** Stores the difference between the shown day and `next`. */
  async _save(day, next) {
    const ctx = this._ctx(this._now());
    const diff = changes(ctx.taken[day], next);
    if (!diff.length) return;
    this._local = { day, times: next }; this._error = "";
    clearTimeout(this._localTimer);
    this._localTimer = setTimeout(() => { this._local = null; this._redraw(); }, 8000);
    this._redraw();
    const service = this._ids().script.split(".")[1];
    try {
      for (const { time, value } of diff) await this._hass.callService("script", service, { dag: day, tid: time, valg: value, erstat: true });
    } catch (err) { this._local = null; this._error = "Kunne ikke gemme. Prøv igen."; this._redraw(); }
  }
  _selected(ctx) { return this._day && this._day <= ctx.today ? this._day : ctx.today; }
  _editClick(b) {
    const d = b.dataset; const now = this._now(); const ctx = this._ctx(now);
    const day = this._selected(ctx); const times = cleanDay(ctx.taken[day]); const isToday = day === ctx.today;
    const where = (slot) => slotTime(slot, { day: times, openings: ctx.log[day] || [], now, isToday });
    if (d.tick !== undefined) {
      const slot = slotByKey(d.slot);
      return this._save(day, setSlot(times, slot, [d.tick], !qtyInSlot(times, slot, d.tick), where(slot)));
    }
    if (d.all !== undefined) {
      const slot = slotByKey(d.all);
      return this._save(day, setSlot(times, slot, ctx.medicines.filter((m) => m.slots.includes(slot.key)).map((m) => m.id), true, where(slot)));
    }
    if (d.less !== undefined) return this._save(day, removeOne(times, d.less));
    if (d.more !== undefined) {
      const scheduled = ctx.medicines.find((m) => m.id === d.more)?.slots.length;
      const time = isToday ? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}` : scheduled ? "23:59" : "12:00";
      return this._save(day, addOne(times, time, d.more));
    }
  }
  _click(e) {
    const act = e.target.closest?.("[data-tick],[data-all],[data-less],[data-more]");
    if (act) { if (!act.disabled) this._editClick(act); return; }
    const b = e.target.closest?.("[data-day],[data-month],[data-go]"); if (!b || b.disabled) return;
    const list = this._medicines().length > 0;
    if (b.dataset.month) {
      const m = this._month || this._now(); this._month = new Date(m.getFullYear(), m.getMonth() + Number(b.dataset.month), 1); this._sel = null;
    } else if (b.dataset.go) {
      const next = addDays(fromKey(this._selected({ today: dayKey(this._now()) })), Number(b.dataset.go));
      this._day = dayKey(next);
    } else if (list) {
      this._day = b.dataset.day;
    } else {
      const same = this._sel?.day === b.dataset.day && this._sel?.in === b.dataset.in;
      this._sel = same ? null : { day: b.dataset.day, in: b.dataset.in };
    }
    this._redraw();
    // A day picked in the calendar is edited further up: bring the editor into view.
    if (list && b.dataset.day) this.shadowRoot.querySelector?.(".edit")?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }
  _editor(ctx) {
    const day = this._selected(ctx); const times = cleanDay(ctx.taken[day]); const date = fromKey(day);
    const yesterday = dayKey(addDays(this._now(), -1));
    const oldest = dayKey(addDays(this._now(), -KEEP_DAYS));
    const name = day === ctx.today ? "I dag" : day === yesterday ? "I går" : longDate(date);
    const small = day === ctx.today || day === yesterday ? longDate(date) : "Ret denne dag";
    const dose = (m) => (m.dose ? `<small>${esc(m.dose)}</small>` : "");
    const slots = SLOTS.map((slot) => {
      const due = ctx.medicines.filter((m) => m.slots.includes(slot.key));
      if (!due.length) return "";
      const done = due.every((m) => qtyInSlot(times, slot, m.id));
      const at = Object.keys(times).filter((t) => t >= slot.from && t < slot.to).pop();
      return `<div class="sh"><h4>${slot.label}${at ? `<small>kl. ${at}</small>` : ""}</h4>${done ? '<span class="done"><ha-icon icon="mdi:check-all"></ha-icon>Alt taget</span>' : `<button class="link" data-all="${slot.key}">Tag alle</button>`}</div>${due.map((m) => {
        const on = qtyInSlot(times, slot, m.id) > 0;
        return `<button class="med${on ? " on" : ""}" data-tick="${esc(m.id)}" data-slot="${slot.key}" role="checkbox" aria-checked="${on}"><span class="box">${on ? '<ha-icon icon="mdi:check-bold"></ha-icon>' : ""}</span><span class="nm"><b>${esc(m.name)}</b>${dose(m)}</span></button>`;
      }).join("")}`;
    }).join("");
    const extra = countable(ctx.medicines).map((m) => {
      const n = qtyInDay(times, m.id);
      const label = m.slots.length ? "I alt i dag" : "Efter behov";
      const info = [m.dose, m.max ? `${n} af højst ${m.max}` : label].filter(Boolean).join(" · ");
      return `<div class="med count${n ? " on" : ""}"><span class="nm"><b>${esc(m.name)}${m.slots.length ? " – i alt" : ""}</b><small${m.max && n > m.max ? ' class="over"' : ""}>${esc(info)}${m.max && n > m.max ? " – for mange!" : ""}</small></span><span class="qty"><button data-less="${esc(m.id)}" aria-label="En mindre ${esc(m.name)}"${n ? "" : " disabled"}>−</button><span>${n}</span><button data-more="${esc(m.id)}" aria-label="En mere ${esc(m.name)}">+</button></span></div>`;
    }).join("");
    const opened = ctx.log[day] || [];
    return `<div class="edit"><div class="nav"><button class="round" data-go="-1" aria-label="Dagen før"${day <= oldest ? " disabled" : ""}><ha-icon icon="mdi:chevron-left"></ha-icon></button><b>${esc(name)}<small>${esc(small)}</small></b><button class="round" data-go="1" aria-label="Dagen efter"${day >= ctx.today ? " disabled" : ""}><ha-icon icon="mdi:chevron-right"></ha-icon></button></div>
      ${slots}${extra ? `<div class="sh"><h4>Efter behov</h4></div>${extra}` : ""}
      <div class="opened">${opened.length ? `Kassen åbnet kl. ${opened.join(", ")}` : "Kassen har ikke været åbnet"}</div>${this._error ? `<div class="err">${esc(this._error)}</div>` : ""}</div>`;
  }
  _render() {
    if (!this._config || !this._hass) return;
    // mobile_only: nothing at all outside the phone app (user: not on the wall screen).
    const hide = this._config.mobile_only === true && !isPhoneApp(this._hass);
    this.style.display = hide ? "none" : "";
    if (hide) { this._sig = null; this.shadowRoot.innerHTML = ""; return; }
    const now = this._now(); const ctx = this._ctx(now);
    // Redraw on new data, a new day, and when the hour changes (the headline does).
    const sig = JSON.stringify([ctx.st?.state, ctx.st?.attributes?.log, ctx.start, ctx.today, now.getHours(), ctx.taken, ctx.medicines]);
    if (sig === this._sig) return;
    this._sig = sig;
    keepScroll(this, () => { this.shadowRoot.innerHTML = this._html(now, ctx); });
  }
  _html(now, ctx) {
    const c = this._config; const embedded = c.embedded ? " embedded" : "";
    const title = embedded ? "" : `<div class="title"><ha-icon icon="mdi:pill"></ha-icon>${esc(c.title)}</div>`;
    if (!ctx.st) return `<style>${CSS}</style><div class="card${embedded}">${title}<div class="missing">Kan ikke finde ${esc(c.entity)}</div></div>`;

    const list = ctx.medicines.length > 0;
    const h = list ? todayHeadline(now, ctx) : headline(now, ctx);
    const streak = list ? fullMornings(now, ctx) : morningStreak(now, ctx);
    const times = ctx.log[ctx.today] || [];
    const pos = (t) => ((Number(t.slice(0, 2)) * 60 + Number(t.slice(3))) / 1440) * 100;
    const late = (t) => (Number(t.slice(0, 2)) >= ctx.from && Number(t.slice(0, 2)) < ctx.until ? "" : " later");
    const state = list ? dayState : dayStatus; const count = list ? tally : summary;
    const week = weekKeys(now); const ws = count(week, ctx);
    const view = this._month || new Date(now.getFullYear(), now.getMonth(), 1);
    const mk = monthKeys(view.getFullYear(), view.getMonth()); const ms = count(mk, ctx);
    const thisMonth = count(monthKeys(now.getFullYear(), now.getMonth()), ctx);
    const oldest = dayKey(addDays(now, -KEEP_DAYS));

    const cell = (k, where, i) => {
      const s = state(k, ctx); const t = ctx.log[k] || []; const d = fromKey(k);
      const picked = list ? k === this._selected(ctx) && k !== ctx.today : this._sel?.day === k && this._sel?.in === where;
      const cls = `d ${s}${k === ctx.today ? " today" : ""}${picked ? " sel" : ""}`;
      // With a list any past day can be corrected; without, only days with something to show.
      const dead = list ? k > ctx.today || k < oldest : s === "off";
      const words = { full: "alt taget", part: "noget mangler", opened: "kassen åbnet", missed: "ikke taget" };
      const label = `${WEEKDAYS[d.getDay()]} ${d.getDate()}. ${MONTHS[d.getMonth()]}: ${words[s] || (t.length ? t.join(", ") : "ingen registrering")}`;
      const attrs = `class="${cls}" data-day="${k}" data-in="${where}" aria-label="${esc(label)}"${dead ? " disabled" : ""}`;
      const more = !list && t.length > 1 ? `<sup>${t.length}×</sup>` : "";
      if (where === "month") return `<button ${attrs}${i === 0 ? ` style="grid-column-start:${((d.getDay() + 6) % 7) + 1}"` : ""}><b>${d.getDate()}</b>${more}</button>`;
      let under = `<i>${t[0] || (s === "missed" ? "–" : "")}</i>`;
      if (list) {
        // Two marks: morning and evening.
        const p = progress(ctx.taken[k], ctx.medicines);
        under = `<span class="dots">${s === "off" ? "" : SLOTS.map((x) => `<u class="${p[x.key].total && p[x.key].done === p[x.key].total ? "on" : p[x.key].done ? "some" : ""}"></u>`).join("")}</span>`;
      }
      return `<button ${attrs}><em>${LETTERS[i]}</em><b>${d.getDate()}</b>${under}${more}</button>`;
    };
    const detail = (where) => {
      if (list || this._sel?.in !== where) return "";
      const d = fromKey(this._sel.day); const t = ctx.log[this._sel.day] || [];
      const what = t.length ? `taget ${t.map((x) => `kl. ${x}`).join(" og ")}` : this._sel.day === ctx.today ? "ikke taget endnu" : "ikke taget";
      return `<div class="detail"><b>${longDate(d)}</b>: ${what}</div>`;
    };
    const num = (s) => (s.days ? `${s.taken}/${s.days}` : "–");
    const sub = (s) => (s.days ? (list ? `dage · ${s.full} med alt` : `dage · ${s.morning} morgener`) : "ingen dage endnu");
    const first = fromKey(list ? oldest : ctx.start); const atFirst = view.getFullYear() * 12 + view.getMonth() <= first.getFullYear() * 12 + first.getMonth();
    const atLast = view.getFullYear() * 12 + view.getMonth() >= now.getFullYear() * 12 + now.getMonth();

    const opening = list ? "" : `<div class="day"><div class="bar"><span class="zone" style="left:${(ctx.from / 24) * 100}%;width:${((ctx.until - ctx.from) / 24) * 100}%"></span><span class="now" style="left:${pos(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`)}%"></span>${times.map((t) => `<span class="dot${late(t)}" style="left:${pos(t)}%" title="${t}"><ha-icon icon="mdi:pill"></ha-icon></span>`).join("")}</div>
      <div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      ${times.length ? `<div class="times">${times.map((t) => `<span class="${late(t).trim()}">${t}</span>`).join("")}</div>` : ""}</div>`;
    const legend = list
      ? '<span><i></i>Alt taget</span><span><i class="p"></i>Noget mangler</span><span><i class="l"></i>Kun åbnet</span><span><i class="m"></i>Glemt</span>'
      : '<span><i></i>Om morgenen</span><span><i class="l"></i>Kun senere</span><span><i class="m"></i>Glemt</span>';

    return `<style>${CSS}</style><div class="card${embedded}">${title}<div class="cols"><div>
      <div class="hero ${h.tone}"><span class="ic"><ha-icon icon="${h.icon}"></ha-icon></span><span class="tx"><b>${esc(h.title)}</b><small>${esc(h.sub)}</small>${streak > 1 ? `<span class="streak"><ha-icon icon="mdi:fire"></ha-icon>${streak} morgener i træk</span>` : ""}</span></div>
      ${list ? this._editor(ctx) : opening}
    </div><div>
      <div class="stats">
        <div class="st"><span>Kassen i dag</span><b>${times.length}</b><small>${times.length === 1 ? "gang" : "gange"}</small></div>
        <div class="st"><span>Denne uge</span><b>${num(ws)}</b><small>${sub(ws)}</small></div>
        <div class="st"><span>Denne måned</span><b>${num(thisMonth)}</b><small>${sub(thisMonth)}</small></div>
      </div>
      <h4>Ugen</h4><div class="week">${week.map((k, i) => cell(k, "week", i)).join("")}</div>${detail("week")}
      <div class="mhead"><button class="round" data-month="-1" aria-label="Forrige måned"${atFirst ? " disabled" : ""}><ha-icon icon="mdi:chevron-left"></ha-icon></button><h4>${MONTHS[view.getMonth()]} ${view.getFullYear()}</h4><button class="round" data-month="1" aria-label="Næste måned"${atLast ? " disabled" : ""}><ha-icon icon="mdi:chevron-right"></ha-icon></button></div>
      <div class="wd">${LETTERS.map((l) => `<span>${l}</span>`).join("")}</div><div class="month">${mk.map((k, i) => cell(k, "month", i)).join("")}</div>${detail("month")}
      <div class="msum">${ms.days ? `Taget ${ms.taken} af ${ms.days} dage · ${list ? `alt taget ${ms.full}` : `${ms.morning} om morgenen`}` : "Ingen dage at tælle endnu"}</div>
      <div class="legend">${legend}</div>
    </div></div></div>`;
  }
}
if (!customElements.get("ha-medicine-card")) customElements.define("ha-medicine-card", HAMedicineCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-medicine-card", name: "HA Medicine Card", description: "Medicin: taget i dag, afkrydsning, uge og måned", preview: true });
