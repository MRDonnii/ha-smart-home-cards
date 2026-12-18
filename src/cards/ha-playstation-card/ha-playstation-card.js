import { buildSessions, splitDays, duration, nameOf, HOME, UNKNOWN_GAME } from "./sessions.js";

// PlayStation: what is running now, what has been played, and a button that puts the console in rest mode.
const VERSION = "0.1.1";
const DARK = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef"];
const LIGHT = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2"];
const NEUTRAL = "var(--ps-neutral)";
const OFF_TIMEOUT = 95000; // the app tries three times with pauses before it gives up
const REFRESH = 5 * 60000;
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clock = (t) => new Date(t).toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" }).replace(".", ":");
const num = (v) => { const n = Number(v); return v === "" || v === null || v === undefined || !Number.isFinite(n) ? NaN : n; };

const STYLE = `
:host{display:block;container-type:inline-size;
  --good:var(--dashboard-success,var(--success-color,#54d9aa));--danger:var(--dashboard-danger,var(--error-color,#ff667a));
  --panel:var(--dashboard-card-bg,var(--ha-card-background,var(--card-background-color,#1c1f26)));
  --text:var(--primary-text-color,#f5f7fb);--muted:var(--secondary-text-color,#aeb7c4);
  --edge:var(--dashboard-border-neutral,var(--divider-color,rgba(127,145,165,.2)));
  --ps-neutral:color-mix(in srgb,var(--text) 34%,transparent);--ps-unknown:color-mix(in srgb,var(--text) 20%,transparent);--ps:#3b82f6}
*{box-sizing:border-box}
button{font:inherit;color:inherit}
ha-card{position:relative;overflow:hidden;padding:18px;border-radius:20px;background:var(--panel);color:var(--text);border-left:calc(var(--dashboard-left-accent-width,0)*3px) solid var(--ps);-webkit-tap-highlight-color:transparent}
:host([embedded]) ha-card{padding:0;border:0;border-radius:0;background:none;box-shadow:none;overflow:visible}
.hero{position:relative;overflow:hidden;display:flex;align-items:center;gap:14px;min-height:92px;padding:16px;border-radius:16px;border:1px solid var(--edge);background:color-mix(in srgb,var(--text) 4%,transparent)}
.hero.on{border-color:color-mix(in srgb,var(--ps) 45%,transparent);background:linear-gradient(115deg,color-mix(in srgb,var(--ps) 30%,transparent),color-mix(in srgb,var(--ps) 7%,transparent) 62%,transparent)}
.shapes{position:absolute;right:104px;top:50%;width:190px;height:72px;transform:translateY(-50%);opacity:.05;pointer-events:none}
.hero.on .shapes{opacity:.16}
.logo{position:relative;flex:0 0 52px;height:52px;display:grid;place-items:center;border-radius:15px;background:color-mix(in srgb,var(--text) 8%,transparent);color:var(--muted)}
.hero.on .logo{background:var(--ps);color:#fff;box-shadow:0 8px 22px -8px var(--ps)}
.logo ha-icon{--mdc-icon-size:30px}
.now{position:relative;flex:1;min-width:0}
.now small{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:12px;font-weight:600}
.dot{width:8px;height:8px;border-radius:50%;background:var(--muted);flex:0 0 auto}
.hero.on .dot{background:var(--good)}
.now strong{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin:2px 0 1px;font-size:20px;line-height:1.2;font-weight:750;text-wrap:balance}
.now span{display:block;color:var(--muted);font-size:12.5px}
.off{position:relative;flex:0 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;width:68px;min-height:60px;padding:8px 6px;border-radius:14px;border:1px solid color-mix(in srgb,var(--danger) 42%,transparent);background:color-mix(in srgb,var(--danger) 13%,transparent);font-size:12.5px;font-weight:700;cursor:pointer}
.off ha-icon{--mdc-icon-size:23px;color:var(--danger)}
.off:active{transform:scale(.96)}
.off[disabled]{cursor:default;opacity:.75}
.off.busy ha-icon{animation:ps-wait 1.1s ease-in-out infinite}
button:focus-visible{outline:2px solid var(--ps);outline-offset:2px}
.ask{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-top:10px;padding:12px 14px;border-radius:14px;border:1px solid color-mix(in srgb,var(--danger) 38%,transparent);background:color-mix(in srgb,var(--danger) 9%,transparent)}
.ask p{flex:1 1 190px;margin:0;font-size:13.5px;line-height:1.4}
.ask div{display:flex;gap:8px}
.ask button{min-height:42px;padding:0 16px;border-radius:12px;border:1px solid var(--edge);background:color-mix(in srgb,var(--text) 7%,transparent);font-size:13.5px;font-weight:700;cursor:pointer}
.ask .yes{border-color:transparent;background:var(--danger);color:#fff}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(88px,1fr));gap:8px;margin-top:10px}
.stat{padding:10px 12px;border-radius:13px;background:color-mix(in srgb,var(--text) 4.5%,transparent)}
.stat span{display:block;color:var(--muted);font-size:11.5px}
.stat b{display:block;margin-top:2px;font-size:16px;font-variant-numeric:tabular-nums;white-space:nowrap}
.title{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:18px 0 8px;font-size:14px;font-weight:700}
.title em{font-style:normal;font-weight:600;font-size:12.5px;color:var(--muted);font-variant-numeric:tabular-nums}
.strip{position:relative;height:26px;border-radius:8px;background:color-mix(in srgb,var(--text) 6%,transparent);overflow:hidden}
.strip i{position:absolute;top:0;bottom:0;border-radius:4px;background:var(--c);box-shadow:0 0 0 1px var(--strip-gap,transparent);min-width:3px}
.strip u{position:absolute;top:0;bottom:0;width:1px;background:color-mix(in srgb,var(--text) 9%,transparent)}
.strip .nowline{width:2px;background:var(--text);opacity:.75}
.hours{display:flex;justify-content:space-between;margin-top:4px;color:var(--muted);font-size:10.5px;font-variant-numeric:tabular-nums}
.games{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:10px;font-size:13px}
.games span{display:inline-flex;align-items:center;gap:7px;min-width:0}
.games i,.row i{flex:0 0 auto;width:10px;height:10px;border-radius:3px;background:var(--c)}
.games b{font-weight:600}
.games em,.row em{font-style:normal;color:var(--muted);font-variant-numeric:tabular-nums}
.week{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:6px}
.day{display:flex;flex-direction:column;align-items:center;gap:5px;padding:6px 2px;border:0;border-radius:12px;background:none;cursor:pointer;color:var(--muted);font-size:11.5px}
.day .bar{position:relative;width:100%;max-width:34px;height:74px;display:flex;align-items:flex-end}
.day .bar i{display:block;width:100%;border-radius:4px 4px 0 0;background:color-mix(in srgb,var(--ps) 48%,transparent);transition:height .5s cubic-bezier(.16,1,.3,1)}
.day:hover .bar i{background:color-mix(in srgb,var(--ps) 70%,transparent)}
.day.sel{background:color-mix(in srgb,var(--text) 6%,transparent);color:var(--text);font-weight:700}
.day.sel .bar i{background:var(--ps)}
.day b{font-size:10.5px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.rows{display:grid}
.row{display:flex;align-items:center;gap:10px;min-height:38px;border-top:1px solid color-mix(in srgb,var(--text) 7%,transparent);font-size:13.5px}
.row:first-child{border-top:0}
.row b{flex:1;min-width:0;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row em{font-size:12.5px;white-space:nowrap}
.row .dur{min-width:72px;text-align:right;color:var(--text)}
.all{width:100%;min-height:40px;margin-top:6px;border:0;border-radius:12px;background:color-mix(in srgb,var(--text) 5%,transparent);font-size:13px;font-weight:700;cursor:pointer}
.empty{padding:12px 0;color:var(--muted);font-size:13.5px}
@keyframes ps-wait{50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
@container (max-width:620px){.shapes{display:none}}
@container (max-width:380px){.now strong{font-size:18px}.hero{gap:11px;padding:13px}.logo{flex-basis:44px;height:44px}}
`;
const SHAPES = `<svg class="shapes" viewBox="0 0 190 72" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M24 18 40 48H8Z"/><circle cx="74" cy="34" r="16"/><path d="m106 20 28 28m0-28-28 28"/><rect x="154" y="20" width="28" height="28" rx="2"/></svg>`;

class HAPlaystationCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._html = {};
    this._days = [];
    this._sel = null;
    this._all = false;
    this._ask = false;
    this._off = null;
  }

  static getStubConfig() {
    return { name: "PlayStation", game: "sensor.example_ps4_game", console: "switch.example_ps4" };
  }

  static getConfigForm() {
    const entity = (domain) => ({ entity: domain ? { domain } : {} });
    const labels = {
      name: "Navn", game: "Spil lige nu (sensor)", console: "Konsol (kontakt, der kan slukke den)",
      active: "Tændt/slukket fra før spil-sensoren (binær sensor)", cost_today: "Pris i dag", power_w: "Forbrug lige nu", days: "Antal dage", embedded: "Uden kortramme",
    };
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        { name: "game", required: true, selector: entity("sensor") },
        { name: "console", selector: entity("switch") },
        { name: "active", selector: entity("binary_sensor") },
        { name: "cost_today", selector: entity("sensor") },
        { name: "power_w", selector: entity("sensor") },
        { name: "days", selector: { number: { min: 2, max: 14, mode: "box" } } },
        { name: "embedded", selector: { boolean: {} } },
      ],
      computeLabel: (s) => labels[s.name] || s.name,
    };
  }

  setConfig(config) {
    if (!config?.game) throw new Error("PlayStation-kortet mangler 'game' (sensoren med det spil, der kører)");
    this._config = { name: "PlayStation", ...config, days: Math.min(14, Math.max(2, Number(config.days) || 7)) };
    this.toggleAttribute("embedded", Boolean(config.embedded));
    this._hist = null;
    this._fetchedAt = 0;
    this._html = {};
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card><div id="hero"></div><div id="ask"></div><div id="stats"></div><div id="day"></div><div id="week"></div><div id="log"></div></ha-card>`;
    this.shadowRoot.querySelector("ha-card").addEventListener("click", (e) => this._click(e));
    this._paint();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    const c = this._config;
    const sig = [c.game, c.console, c.active, c.cost_today, c.power_w].map((id) => hass.states[id]?.state).join("|") + hass.themes?.darkMode;
    if (sig === this._sig) return;
    const game = hass.states[c.game]?.state;
    // The recorder saves every 30 s, so the history is read again a little after a change.
    if (this._game !== undefined && this._game !== game) this._later(40000);
    this._game = game;
    this._sig = sig;
    this._load();
    this._paint();
  }

  getCardSize() { return 8; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }

  connectedCallback() {
    this._tick = setInterval(() => { if (document.hidden) return; this._load(); this._paint(); }, 30000);
    if (this._config && this._hass) { this._load(); this._paint(); }
  }
  disconnectedCallback() {
    clearInterval(this._tick);
    clearTimeout(this._reload);
    this._reload = null;
  }

  _later(ms) {
    clearTimeout(this._reload);
    this._reload = setTimeout(() => { this._fetchedAt = 0; this._load(); }, ms);
  }

  async _load() {
    const now = Date.now();
    if (!this._hass || !this.isConnected || this._loading || now - this._fetchedAt < REFRESH) return;
    this._loading = true;
    this._fetchedAt = now;
    const c = this._config;
    const from = new Date(now);
    from.setHours(0, 0, 0, 0);
    from.setDate(from.getDate() - c.days + 1);
    try {
      const r = await this._hass.callWS({
        type: "history/history_during_period", start_time: from.toISOString(), end_time: new Date(now).toISOString(),
        entity_ids: [c.game, c.active].filter(Boolean), minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
      if (c !== this._config) return;
      this._hist = { from: from.getTime(), game: r?.[c.game] || [], active: r?.[c.active] || [] };
      this._failed = false;
    } catch (err) {
      console.warn("ha-playstation-card: historikken kunne ikke hentes", err);
      this._failed = true;
      this._fetchedAt = now - REFRESH + 60000; // try again in a minute
    } finally {
      this._loading = false;
      this._paint();
    }
  }

  _status() {
    const c = this._config;
    const s = this._hass?.states || {};
    const game = s[c.game];
    let name = nameOf(game?.state);
    if (name === undefined) {
      const st = s[c.console]?.state ?? s[c.active]?.state;
      name = st === "on" ? UNKNOWN_GAME : st === "off" ? null : undefined;
    }
    return { name, on: Boolean(name), rest: game?.state === "Hviletilstand" || (!game && name === null), since: Date.parse(game?.last_changed) || Date.now() };
  }

  // A game keeps its colour on every day and after a reload: the order it was first seen in is remembered.
  _colors(sessions) {
    const key = `ps-card:${this._config.game}`;
    let order = [];
    try { order = JSON.parse(localStorage.getItem(key)) || []; } catch { /* private mode */ }
    const before = order.length;
    sessions.forEach((s) => { if (s.name !== HOME && s.name !== UNKNOWN_GAME && !order.includes(s.name)) order.push(s.name); });
    if (order.length !== before) { try { localStorage.setItem(key, JSON.stringify(order.slice(0, 40))); } catch { /* private mode */ } }
    const palette = this._hass?.themes?.darkMode === false ? LIGHT : DARK;
    const inUse = order.filter((n) => sessions.some((s) => s.name === n));
    return (name) => {
      const i = order.indexOf(name);
      if (i < 0) return name === HOME ? NEUTRAL : "var(--ps-unknown)";
      if (i < palette.length) return palette[i];
      // Games beyond the palette take a free colour when an older game is no longer in the window.
      const free = palette.filter((_, k) => !inUse.includes(order[k]));
      return free[inUse.filter((n) => order.indexOf(n) >= palette.length).indexOf(name)] || NEUTRAL;
    };
  }

  _set(id, html) {
    if (this._html[id] === html) return;
    this._html[id] = html;
    const el = this.shadowRoot.getElementById(id);
    if (el) el.innerHTML = html;
  }

  _paint() {
    if (!this._config || !this._hass) return;
    const c = this._config;
    const now = Date.now();
    const st = this._status();
    if (this._off?.state === "busy") {
      if (!st.on) this._off = null;
      else if (now - this._off.at > OFF_TIMEOUT) this._off = { state: "fail" };
    } else if (this._off && !st.on) this._off = null;

    const live = this._hass.states[c.game]?.state;
    const sessions = this._hist
      ? buildSessions({ game: this._hist.game, active: this._hist.active, live, liveSince: st.since, from: this._hist.from, to: now })
      : [];
    const days = splitDays(sessions, now, c.days);
    const color = this._colors(sessions);
    const current = st.on ? [...sessions].reverse().find((s) => s.name === st.name && now - s.to < 60000) : null;
    const since = current?.from ?? st.since;
    this._paintHero(st, since, now);

    const today = days[days.length - 1];
    const watts = num(this._hass.states[c.power_w]?.state);
    const cost = num(this._hass.states[c.cost_today]?.state);
    const stats = [
      this._hist ? ["Tændt i dag", duration(today.total).replace("under 1 min", "0 min")] : null,
      Number.isFinite(cost) ? ["Strøm i dag", `${cost.toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr`] : null,
      Number.isFinite(watts) ? ["Bruger nu", `${Math.round(watts)} W`] : null,
    ].filter(Boolean);
    this._set("stats", stats.length ? `<div class="stats">${stats.map(([k, v]) => `<div class="stat"><span>${k}</span><b>${esc(v)}</b></div>`).join("")}</div>` : "");

    if (!this._hist) {
      this._set("day", `<div class="empty">${this._failed ? "Historikken kunne ikke hentes. Kortet prøver igen om lidt." : "Henter historik…"}</div>`);
      return;
    }
    const day = days.find((d) => d.start === this._sel) || today;
    this._paintDay(day, today, color, now);
    this._paintWeek(days, day);
    this._paintLog(day, color, st, now);
  }

  _paintHero(st, since, now) {
    const c = this._config;
    const playing = st.on && st.name !== HOME && st.name !== UNKNOWN_GAME;
    const label = st.on ? (playing ? "Spiller nu" : "Tændt") : st.name === undefined ? "Ingen kontakt" : "Slukket";
    const big = st.on ? (st.name === UNKNOWN_GAME ? "PlayStation er tændt" : st.name) : c.name;
    const sinceText = new Date(since).toDateString() === new Date(now).toDateString() ? `siden ${clock(since)}` : `siden ${new Date(since).toLocaleDateString("da-DK", { weekday: "long" })} ${clock(since)}`;
    const sub = st.on ? `${duration(now - since)} · ${sinceText}` : st.name === undefined ? "Home Assistant kan ikke se konsollen lige nu" : `${st.rest ? "I hvile" : "Helt slukket"} ${sinceText}`;
    const busy = this._off?.state === "busy";
    const button = c.console && st.on
      ? `<button class="off ${busy ? "busy" : ""}" data-act="ask" ${busy ? "disabled" : ""} aria-label="Sluk ${esc(c.name)}"><ha-icon icon="mdi:power"></ha-icon>${busy ? "Slukker" : "Sluk"}</button>` : "";
    this._set("hero", `<div class="hero ${st.on ? "on" : ""}">${SHAPES}<div class="logo"><ha-icon icon="mdi:sony-playstation"></ha-icon></div>
      <div class="now"><small><i class="dot"></i>${label}${st.on ? ` · ${esc(c.name)}` : ""}</small><strong>${esc(big)}</strong><span>${esc(sub)}</span></div>${button}</div>`);
    let ask = "";
    if (this._ask && st.on) {
      ask = `<div class="ask" role="alertdialog" aria-label="Sluk konsollen"><p><b>Sluk ${esc(c.name)}?</b><br>${playing ? `${esc(st.name)} kører lige nu. ` : ""}Konsollen går i hvile.</p><div><button data-act="no">Nej</button><button class="yes" data-act="yes">Ja, sluk</button></div></div>`;
    } else if (this._off?.state === "fail") {
      ask = `<div class="ask"><p>Konsollen slukkede ikke. Prøv igen. Sker det hver gang, skal den forbindes igen i appen PS5 MQTT.</p><div><button data-act="no">OK</button></div></div>`;
    }
    this._set("ask", ask);
  }

  _paintDay(day, today, color, now) {
    const span = day.end - day.start;
    const pct = (t) => ((t - day.start) / span) * 100;
    const isToday = day === today;
    const title = isToday ? "I dag" : new Date(day.start).toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "long" });
    const marks = day.sessions.map((s) => {
      const tip = `${s.name} · ${clock(s.from)}–${clock(s.to)} · ${duration(s.to - s.from)}`;
      return `<i style="--c:${color(s.name)};left:${pct(s.from).toFixed(2)}%;width:calc(${(pct(s.to) - pct(s.from)).toFixed(2)}% - 1px)" title="${esc(tip)}"></i>`;
    }).join("");
    this._set("day", `<div class="title"><span>${esc(title[0].toUpperCase() + title.slice(1))}</span><em>${day.total ? duration(day.total) : "Ikke tændt"}</em></div>
      <div class="strip" role="img" aria-label="Hvornår konsollen var tændt">${[25, 50, 75].map((p) => `<u style="left:${p}%"></u>`).join("")}${marks}${isToday ? `<u class="nowline" style="left:${pct(now).toFixed(1)}%"></u>` : ""}</div>
      <div class="hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      ${day.games.length ? `<div class="games">${day.games.map((g) => `<span><i style="--c:${color(g.name)}"></i><b>${esc(g.name)}</b><em>${duration(g.ms)}</em></span>`).join("")}</div>` : ""}`);
  }

  _paintWeek(days, day) {
    const max = Math.max(3600000, ...days.map((d) => d.total));
    const sum = days.reduce((n, d) => n + d.total, 0);
    this._set("week", `<div class="title"><span>Sidste ${days.length} dage</span><em>${duration(sum).replace("under 1 min", "0 min")} i alt</em></div>
      <div class="week" style="--n:${days.length}">${days.map((d) => {
        const wd = new Date(d.start).toLocaleDateString("da-DK", { weekday: "short" }).replace(".", "");
        const h = d.total / 3600000;
        return `<button class="day ${d === day ? "sel" : ""}" data-day="${d.start}" aria-pressed="${d === day}" title="${esc(`${wd}: ${d.total ? duration(d.total) : "ikke tændt"}`)}"><span class="bar"><i style="height:${d.total ? Math.max(4, (d.total / max) * 100).toFixed(0) : 0}%"></i></span><b>${d.total ? `${h.toLocaleString("da-DK", { maximumFractionDigits: 1 })} t` : "–"}</b><span>${esc(wd)}</span></button>`;
      }).join("")}</div>`);
  }

  _paintLog(day, color, st, now) {
    const list = [...day.sessions].reverse();
    if (!list.length) { this._set("log", ""); return; }
    const shown = this._all ? list : list.slice(0, 5);
    this._set("log", `<div class="title"><span>Hvad er der sket</span></div><div class="rows">${shown.map((s) => {
      const running = st.on && now - s.to < 60000 && s.name === st.name;
      return `<div class="row"><i style="--c:${color(s.name)}"></i><b>${esc(s.name)}</b><em>${clock(s.from)}–${running ? "nu" : clock(s.to)}</em><em class="dur">${duration(s.to - s.from)}</em></div>`;
    }).join("")}</div>${list.length > 5 ? `<button class="all" data-act="all">${this._all ? "Vis færre" : `Vis alle ${list.length}`}</button>` : ""}`);
  }

  _click(e) {
    const el = e.target.closest?.("[data-act],[data-day]");
    if (!el) return;
    if (el.dataset.day) { this._sel = Number(el.dataset.day); this._all = false; }
    else if (el.dataset.act === "all") this._all = !this._all;
    else if (el.dataset.act === "ask") { this._ask = true; this._off = null; }
    else if (el.dataset.act === "no") { this._ask = false; this._off = null; }
    else if (el.dataset.act === "yes") {
      this._ask = false;
      this._off = { state: "busy", at: Date.now() };
      const fail = () => { this._off = { state: "fail" }; this._paint(); };
      try { Promise.resolve(this._hass.callService("switch", "turn_off", { entity_id: this._config.console })).catch(fail); } catch { fail(); }
    }
    this._paint();
  }
}

if (!customElements.get("ha-playstation-card")) customElements.define("ha-playstation-card", HAPlaystationCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "ha-playstation-card")) {
  window.customCards.push({ type: "ha-playstation-card", name: "HA PlayStation Card", description: "Hvad PlayStation spiller nu, hvad der er spillet de sidste dage, og en knap der slukker den", preview: true });
}
console.info(`%c HA PLAYSTATION CARD %c v${VERSION} `, "color:white;background:#2f6bff;font-weight:700", "color:#8fb6ff;background:#161b22");
