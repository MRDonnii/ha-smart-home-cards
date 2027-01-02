// Medicine box overview (Claude AI, 2027-01-02): is today's medicine taken, at what times, and on how many days this
// week and month. Reads a sensor with attributes { log: { "YYYY-MM-DD": ["HH:MM"] }, start: "YYYY-MM-DD" } that is
// filled from a contact sensor on the box. Used on its own and as the "Medicin" tab in the person popup.
import { related, cleanMedicines, intakesOf, totals, itemText, formatPick, defaultTime } from "./intake.js";
import { WEEKDAYS, MONTHS, dayKey, fromKey, cleanLog, startDay, dayStatus, summary, weekKeys, monthKeys, morningStreak, headline } from "./stats.js";

const CSS = `:host{display:block;container-type:inline-size;--ok:#37e69a;--later:#58b9ff;--wait:#ffb347;--miss:#ff5d6c}
*{box-sizing:border-box}button{font:inherit;color:inherit;cursor:pointer}
.card{padding:16px;border-radius:var(--ha-card-border-radius,20px);background:var(--ha-card-background,var(--card-background-color,#172536));box-shadow:var(--ha-card-box-shadow,none);color:var(--primary-text-color,#e8eef5)}
.card.embedded{padding:0;background:none;box-shadow:none;border-radius:0}
.title{display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:16px;font-weight:800}.title ha-icon{--mdc-icon-size:20px;color:var(--ok)}
.cols{display:grid;grid-template-columns:minmax(0,1fr);gap:0 24px}
.hero{--t:var(--ok);display:flex;align-items:center;gap:14px;padding:14px;border-radius:18px;background:linear-gradient(135deg,color-mix(in srgb,var(--t) 24%,transparent),color-mix(in srgb,var(--t) 7%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--t) 35%,transparent)}
.hero.later{--t:var(--later)}.hero.wait{--t:var(--wait)}.hero.miss{--t:var(--miss)}
.hero .ic{flex:none;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:var(--t);color:#0b1620}.hero .ic ha-icon{--mdc-icon-size:28px}
.hero .tx{min-width:0;display:flex;flex-direction:column;gap:3px}.hero b{font-size:19px;font-weight:800;line-height:1.15}.hero small{font-size:13px;color:var(--secondary-text-color,#a7b2c2)}
.hero .streak{display:inline-flex;align-items:center;gap:4px;width:max-content;margin-top:2px;font-size:11.5px;font-weight:800;color:var(--t)}.hero .streak ha-icon{--mdc-icon-size:14px}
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
.d.morning{--t:var(--ok)}.d.later{--t:var(--later)}
.d.morning,.d.later{background:color-mix(in srgb,var(--t) 24%,transparent)}
.d.missed{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--miss) 65%,transparent)}
.d.off{opacity:.38;cursor:default}
.d.today{outline:2px solid var(--primary-text-color,#fff);outline-offset:-2px}
.d.sel{box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--primary-text-color,#fff) 60%,transparent)}
.d:focus{outline-color:transparent}.d.today:focus{outline-color:var(--primary-text-color,#fff)}.d:focus-visible{outline:2px solid var(--later)}
.d em{font-style:normal;font-size:10px;font-weight:700;color:var(--secondary-text-color,#a7b2c2)}.d b{font-size:13px;font-weight:800;line-height:1}
.week .d i{font-style:normal;font-size:10px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;min-height:11px}
.d sup{position:absolute;top:2px;right:4px;font-size:9px;font-weight:800;color:var(--t)}
.mhead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:16px 0 8px}.mhead h4{margin:0;flex:1;text-align:center}
.mhead button{width:30px;height:30px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--primary-text-color,#fff) 8%,transparent)}.mhead button[disabled]{opacity:.25;cursor:default}.mhead ha-icon{--mdc-icon-size:18px}
.wd{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin-bottom:4px;text-align:center;font-size:10px;font-weight:700;color:var(--secondary-text-color,#a7b2c2)}
.msum{margin-top:8px;text-align:center;font-size:12px;color:var(--secondary-text-color,#a7b2c2)}
.detail{margin-top:8px;padding:9px 12px;border-radius:12px;font-size:12.5px;background:color-mix(in srgb,var(--primary-text-color,#fff) 7%,transparent)}
.legend{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:12px;font-size:11px;color:var(--secondary-text-color,#a7b2c2)}
.legend span{display:inline-flex;align-items:center;gap:5px}.legend i{width:10px;height:10px;border-radius:4px;background:var(--ok)}.legend i.l{background:var(--later)}.legend i.m{background:none;box-shadow:inset 0 0 0 1.5px var(--miss)}
.take{margin-top:12px;padding:12px;border-radius:18px;background:color-mix(in srgb,var(--primary-text-color,#fff) 5%,transparent)}
.take .th{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.take h4,.given h4{margin:0}
.link{padding:2px 0;border:0;background:none;font-size:12px;font-weight:800;color:var(--later)}
.med{display:flex;align-items:center;gap:8px;margin-top:6px;border-radius:14px;background:color-mix(in srgb,var(--primary-text-color,#fff) 5%,transparent)}.med.on{background:color-mix(in srgb,var(--ok) 18%,transparent)}
.med .chk{flex:1;display:flex;align-items:center;gap:10px;min-width:0;min-height:48px;padding:6px 10px;border:0;background:none;text-align:left}
.med .box{flex:none;width:24px;height:24px;border-radius:8px;display:grid;place-items:center;box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--primary-text-color,#fff) 35%,transparent)}.med.on .box{background:var(--ok);box-shadow:none;color:#0b1620}.med .box ha-icon{--mdc-icon-size:18px;display:flex}
.med .nm{min-width:0;display:flex;flex-direction:column;gap:1px}.med .nm b{font-size:14.5px;font-weight:800;overflow-wrap:anywhere}.med .nm small{font-size:11.5px;color:var(--secondary-text-color,#a7b2c2)}
.qty{flex:none;display:flex;align-items:center;gap:6px;margin-right:8px;font-weight:800;font-variant-numeric:tabular-nums}.qty button{width:32px;height:32px;padding:0;border:0;border-radius:50%;font-size:18px;font-weight:800;line-height:1;background:color-mix(in srgb,var(--primary-text-color,#fff) 12%,transparent)}
.save{display:flex;gap:8px;margin-top:10px}.save label{display:flex;align-items:center;gap:6px;padding:0 10px;border-radius:14px;font-size:12px;font-weight:700;background:color-mix(in srgb,var(--primary-text-color,#fff) 7%,transparent)}
.save input{font:inherit;font-size:16px;font-weight:800;width:5.6em;padding:0;border:0;background:none;color:inherit;color-scheme:light dark}
.save .go{flex:1;min-height:46px;border:0;border-radius:14px;font-size:14.5px;font-weight:800;background:var(--ok);color:#0b1620}.save .go[disabled]{opacity:.4;cursor:default}
.err{margin-top:8px;font-size:12px;color:var(--miss)}
.given{margin-top:12px}.given h4{margin-bottom:8px}
.sum{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.sum span{padding:4px 10px;border-radius:999px;font-size:12.5px;font-weight:800;background:color-mix(in srgb,var(--ok) 16%,transparent)}.sum span.more{background:color-mix(in srgb,var(--primary-text-color,#fff) 7%,transparent)}
.in{display:flex;align-items:center;gap:10px;padding:6px 0;font-size:13px}.in time{flex:none;font-weight:800;font-variant-numeric:tabular-nums}.in span{flex:1;min-width:0;overflow-wrap:anywhere}
.in button{flex:none;min-width:30px;height:30px;padding:0 8px;border:0;border-radius:999px;font-size:12px;font-weight:800;background:color-mix(in srgb,var(--primary-text-color,#fff) 8%,transparent)}.in button.armed{background:var(--miss);color:#0b1620}
.missing{font-size:13px;color:var(--secondary-text-color,#a7b2c2)}
@container (min-width:680px){.cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.cols>div:last-child .mhead{margin-top:0}}`;

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LETTERS = ["ma", "ti", "on", "to", "fr", "lø", "sø"];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

class HAMedicineCard extends HTMLElement {
  static getStubConfig() { return { entity: "sensor.example_medicine_log" }; }
  static getConfigForm() { return { schema: [{ name: "entity", required: true, selector: { entity: { domain: "sensor" } } }, { name: "title", selector: { text: {} } }] }; }
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._sel = null; this._month = null;
    this._pick = new Map(); this._time = null; this._arm = null; this._busy = false; this._error = "";
    this.shadowRoot.addEventListener("click", (e) => this._click(e));
    this.shadowRoot.addEventListener("change", (e) => { if (e.target?.dataset?.time !== undefined) this._time = e.target.value || null; });
  }
  setConfig(c) {
    if (!c?.entity) throw new Error("entity mangler");
    this._config = { title: "Medicin", morning_from: 4, morning_until: 12, ...c };
    this._sig = null; this._render();
  }
  set hass(h) { this._hass = h; this._render(); }
  connectedCallback() { this._render(); }
  getCardSize() { return 9; }
  _now() { return new Date(); }
  _ctx(now) {
    const st = this._hass.states[this._config.entity];
    const log = cleanLog(st?.attributes?.log); const today = dayKey(now);
    return { st, log, today, start: startDay(log, st?.attributes?.start, today), from: Number(this._config.morning_from), until: Number(this._config.morning_until) };
  }
  _medicines() {
    const st = this._hass.states[related(this._config.entity, this._config).list];
    return st ? cleanMedicines(st.attributes?.medicines) : null;
  }
  async _send(data) {
    if (this._busy) return false;
    this._busy = true; this._error = ""; this._redraw();
    let ok = true;
    try { await this._hass.callService("script", related(this._config.entity, this._config).script.split(".")[1], data); }
    catch (err) { ok = false; this._error = "Kunne ikke gemme. Prøv igen."; }
    this._busy = false; this._redraw();
    return ok;
  }
  _redraw() { this._sig = null; this._render(); }
  _takeClick(b) {
    const d = b.dataset;
    if (d.med !== undefined) {
      if (this._pick.has(d.med)) this._pick.delete(d.med); else this._pick.set(d.med, this._medicines().find((m) => m.id === d.med)?.count || 1);
    } else if (d.step !== undefined) {
      const q = (this._pick.get(d.id) || 1) + Number(d.step);
      if (q < 1) this._pick.delete(d.id); else this._pick.set(d.id, Math.min(20, q));
    } else if (d.all !== undefined) {
      for (const m of this._medicines()) if (!this._pick.has(m.id)) this._pick.set(m.id, m.count);
    } else if (d.save !== undefined) {
      const now = this._now(); const ctx = this._ctx(now);
      const tid = this.shadowRoot.querySelector?.("[data-time]")?.value || this._time || defaultTime(ctx.log[ctx.today], now);
      this._send({ dag: ctx.today, tid, valg: formatPick(this._pick) }).then((ok) => { if (ok) { this._pick.clear(); this._time = null; this._redraw(); } });
      return;
    } else if (d.del !== undefined) {
      // Two taps: the first arms the button, the second removes the registration.
      if (this._arm !== d.del) this._arm = d.del;
      else { this._arm = null; this._send({ dag: dayKey(this._now()), tid: d.del, fjern: true }); return; }
    }
    this._redraw();
  }
  _click(e) {
    const act = e.target.closest?.("[data-med],[data-step],[data-all],[data-save],[data-del]");
    if (act) { if (!act.disabled) this._takeClick(act); return; }
    const b = e.target.closest?.("[data-day],[data-month]"); if (!b || b.disabled) return;
    if (b.dataset.month) {
      const m = this._month || this._now(); this._month = new Date(m.getFullYear(), m.getMonth() + Number(b.dataset.month), 1); this._sel = null;
    } else {
      const same = this._sel?.day === b.dataset.day && this._sel?.in === b.dataset.in;
      this._sel = same ? null : { day: b.dataset.day, in: b.dataset.in };
    }
    this._sig = null; this._render();
  }
  _render() {
    if (!this._config || !this._hass) return;
    const now = this._now(); const ctx = this._ctx(now);
    // Redraw on new data, a new day, and when the morning is over (the headline changes).
    const ids = related(this._config.entity, this._config);
    const taken = this._hass.states[ids.intake]?.attributes?.taken || {};
    const medicines = this._medicines();
    const sig = JSON.stringify([ctx.st?.state, ctx.st?.attributes?.log, ctx.st?.attributes?.start, ctx.today, now.getHours(), taken, medicines]);
    if (sig === this._sig) return;
    this._sig = sig;
    const c = this._config; const embedded = c.embedded ? " embedded" : "";
    const title = embedded ? "" : `<div class="title"><ha-icon icon="mdi:pill"></ha-icon>${esc(c.title)}</div>`;
    if (!ctx.st) { this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="card${embedded}">${title}<div class="missing">Kan ikke finde ${esc(c.entity)}</div></div>`; return; }

    const h = headline(now, ctx); const times = ctx.log[ctx.today] || []; const streak = morningStreak(now, ctx);
    const pos = (t) => ((Number(t.slice(0, 2)) * 60 + Number(t.slice(3))) / 1440) * 100;
    const late = (t) => (Number(t.slice(0, 2)) >= ctx.from && Number(t.slice(0, 2)) < ctx.until ? "" : " later");
    const week = weekKeys(now); const ws = summary(week, ctx);
    const view = this._month || new Date(now.getFullYear(), now.getMonth(), 1);
    const mk = monthKeys(view.getFullYear(), view.getMonth()); const ms = summary(mk, ctx);
    const thisMonth = summary(monthKeys(now.getFullYear(), now.getMonth()), ctx);

    const cell = (k, where, i) => {
      const s = dayStatus(k, ctx); const t = ctx.log[k] || []; const d = fromKey(k);
      const cls = `d ${s}${k === ctx.today ? " today" : ""}${this._sel?.day === k && this._sel?.in === where ? " sel" : ""}`;
      const label = `${WEEKDAYS[d.getDay()]} ${d.getDate()}. ${MONTHS[d.getMonth()]}: ${t.length ? t.join(", ") : s === "missed" ? "ikke taget" : "ingen registrering"}`;
      const more = t.length > 1 ? `<sup>${t.length}×</sup>` : "";
      return where === "week"
        ? `<button class="${cls}" data-day="${k}" data-in="week" aria-label="${esc(label)}"${s === "off" ? " disabled" : ""}><em>${LETTERS[i]}</em><b>${d.getDate()}</b><i>${t[0] || (s === "missed" ? "–" : "")}</i>${more}</button>`
        : `<button class="${cls}" data-day="${k}" data-in="month" aria-label="${esc(label)}"${s === "off" ? " disabled" : ""}${i === 0 ? ` style="grid-column-start:${((d.getDay() + 6) % 7) + 1}"` : ""}><b>${d.getDate()}</b>${more}</button>`;
    };
    const detail = (where) => {
      if (this._sel?.in !== where) return "";
      const d = fromKey(this._sel.day); const t = ctx.log[this._sel.day] || [];
      const what = t.length ? `taget ${t.map((x) => `kl. ${x}`).join(" og ")}` : this._sel.day === ctx.today ? "ikke taget endnu" : "ikke taget";
      const meds = intakesOf(taken, this._sel.day).map((x) => `<br>${x.time}: ${esc(itemText(x.items, medicines || []))}`).join("");
      return `<div class="detail"><b>${cap(WEEKDAYS[d.getDay()])} ${d.getDate()}. ${MONTHS[d.getMonth()]}</b>: ${what}${meds}</div>`;
    };
    // Ticking off: only when the log has a medicine list next to it.
    let take = "", given = "";
    if (medicines) {
      const rows = medicines.map((m) => {
        const on = this._pick.has(m.id);
        return `<div class="med${on ? " on" : ""}"><button class="chk" data-med="${esc(m.id)}" role="checkbox" aria-checked="${on}"><span class="box">${on ? '<ha-icon icon="mdi:check-bold"></ha-icon>' : ""}</span><span class="nm"><b>${esc(m.name)}</b>${m.dose ? `<small>${esc(m.dose)}</small>` : ""}</span></button>${on ? `<span class="qty"><button data-step="-1" data-id="${esc(m.id)}" aria-label="Færre">−</button>${this._pick.get(m.id)}<button data-step="1" data-id="${esc(m.id)}" aria-label="Flere">+</button></span>` : ""}</div>`;
      }).join("");
      take = `<div class="take"><div class="th"><h4>Hvad har du taget?</h4>${medicines.length > 1 ? '<button class="link" data-all>Vælg alle</button>' : ""}</div>${medicines.length
        ? `${rows}<div class="save"><label>Kl. <input type="time" data-time value="${esc(this._time || defaultTime(times, now))}"></label><button class="go" data-save${this._pick.size && !this._busy ? "" : " disabled"}>${this._busy ? "Gemmer …" : "Registrér"}</button></div>`
        : '<div class="missing">Ingen mediciner lagt ind endnu.</div>'}${this._error ? `<div class="err">${esc(this._error)}</div>` : ""}</div>`;
      const intakes = intakesOf(taken, ctx.today);
      if (intakes.length) {
        const sumChips = [...totals(intakes)].map(([id, q]) => { const m = medicines.find((x) => x.id === id); return `<span${m?.perDay && q < m.perDay ? ' class="more"' : ""}>${esc(m?.name || "Ukendt")}: ${q}${m?.perDay ? ` af ${m.perDay}` : ""}</span>`; }).join("");
        given = `<div class="given"><h4>Taget i dag</h4><div class="sum">${sumChips}</div>${intakes.map((x) => `<div class="in"><time>${x.time}</time><span>${esc(itemText(x.items, medicines))}</span><button data-del="${x.time}"${this._arm === x.time ? ' class="armed"' : ""} aria-label="Slet registreringen kl. ${x.time}">${this._arm === x.time ? "Slet?" : "✕"}</button></div>`).join("")}</div>`;
      }
    }
    const num = (s) => (s.days ? `${s.taken}/${s.days}` : "–");
    const sub = (s) => (s.days ? `dage · ${s.morning} morgener` : "ingen dage endnu");
    const first = fromKey(ctx.start); const atFirst = view.getFullYear() * 12 + view.getMonth() <= first.getFullYear() * 12 + first.getMonth();
    const atLast = view.getFullYear() * 12 + view.getMonth() >= now.getFullYear() * 12 + now.getMonth();

    this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="card${embedded}">${title}<div class="cols"><div>
      <div class="hero ${h.tone}"><span class="ic"><ha-icon icon="${h.icon}"></ha-icon></span><span class="tx"><b>${esc(h.title)}</b><small>${esc(h.sub)}</small>${streak > 1 ? `<span class="streak"><ha-icon icon="mdi:fire"></ha-icon>${streak} morgener i træk</span>` : ""}</span></div>${take}${given}
      <div class="day"><div class="bar"><span class="zone" style="left:${(ctx.from / 24) * 100}%;width:${((ctx.until - ctx.from) / 24) * 100}%"></span><span class="now" style="left:${pos(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`)}%"></span>${times.map((t) => `<span class="dot${late(t)}" style="left:${pos(t)}%" title="${t}"><ha-icon icon="mdi:pill"></ha-icon></span>`).join("")}</div>
      <div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      ${times.length ? `<div class="times">${times.map((t) => `<span class="${late(t).trim()}">${t}</span>`).join("")}</div>` : ""}</div>
      <div class="stats">
        <div class="st"><span>I dag</span><b>${times.length}</b><small>${times.length === 1 ? "gang" : "gange"}</small></div>
        <div class="st"><span>Denne uge</span><b>${num(ws)}</b><small>${sub(ws)}</small></div>
        <div class="st"><span>Denne måned</span><b>${num(thisMonth)}</b><small>${sub(thisMonth)}</small></div>
      </div>
      <h4>Ugen</h4><div class="week">${week.map((k, i) => cell(k, "week", i)).join("")}</div>${detail("week")}
    </div><div>
      <div class="mhead"><button data-month="-1" aria-label="Forrige måned"${atFirst ? " disabled" : ""}><ha-icon icon="mdi:chevron-left"></ha-icon></button><h4>${MONTHS[view.getMonth()]} ${view.getFullYear()}</h4><button data-month="1" aria-label="Næste måned"${atLast ? " disabled" : ""}><ha-icon icon="mdi:chevron-right"></ha-icon></button></div>
      <div class="wd">${LETTERS.map((l) => `<span>${l}</span>`).join("")}</div><div class="month">${mk.map((k, i) => cell(k, "month", i)).join("")}</div>${detail("month")}
      <div class="msum">${ms.days ? `Taget ${ms.taken} af ${ms.days} dage · ${ms.morning} om morgenen` : "Ingen dage at tælle endnu"}</div>
      <div class="legend"><span><i></i>Om morgenen</span><span><i class="l"></i>Kun senere</span><span><i class="m"></i>Glemt</span></div>
    </div></div></div>`;
  }
}
if (!customElements.get("ha-medicine-card")) customElements.define("ha-medicine-card", HAMedicineCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-medicine-card", name: "HA Medicine Card", description: "Medicin: taget i dag, tidspunkter, uge og måned", preview: true });
