import "../ha-ai-usage-card/ha-card-list-editor.js";

const VERSION = "0.1.1";

// 0.1.0 (Claude AI, 2026-12-13; bruger: "Du skal sørge for den åbner siden med alt info om Aula så man nemt kan se,
// også med mere info"): samlet skole- og Aula-side. Viser hvad der skal huskes til i morgen, den seneste Aula-besked
// med Claudes korte forklaring (og hele teksten), ugens overblik, ugeplanen dag for dag pr. barn og kommende skolefri.
// Teksterne kommer fra en sensor (entity) med attributterne husk, uge og besked, som automationerne fylder ud.
// Ugeplan, skema og skolefri læses direkte fra kalenderne. Kortet tegnes kun om, når data ændrer sig.

const DAY = 864e5;
const WD = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];
const WD_SHORT = ["Søn", "Man", "Tir", "Ons", "Tor", "Fre", "Lør"];
const MON = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const COLORS = ["#4f8cff", "#34d399", "#f59e0b", "#ec4899"];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const parseDay = (v) => { const m = String(v || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const dayLabel = (d) => `${WD[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
const evStart = (e) => e.start?.dateTime || e.start?.date || e.start;
const evEnd = (e) => e.end?.dateTime || e.end?.date || e.end;
const isAllDay = (e) => !!(e.start?.date && !e.start?.dateTime) || /^\d{4}-\d{2}-\d{2}$/.test(String(e.start || ""));
const clock = (v) => { const d = new Date(v); return isNaN(d) ? "" : `${p2(d.getHours())}.${p2(d.getMinutes())}`; };
const lines = (t) => esc(t).replace(/\n/g, "<br>");
const plain = (t) => String(t || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;| /g, " ").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim();
const ago = (v) => {
  const d = new Date(v); if (isNaN(d)) return "";
  const days = Math.round((midnight(new Date()) - midnight(d)) / DAY);
  return days <= 0 ? `i dag kl. ${clock(v)}` : days === 1 ? `i går kl. ${clock(v)}` : `${dayLabel(d)}`;
};
const LEVEL = { skal_goeres: ["Skal gøres", "#f97316"], laes: ["Værd at læse", "#4f8cff"], stille: ["Til orientering", "#94a3b8"] };

class HAAulaCard extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._kid = 0; this._day = null; this._open = false; this._weeks = {}; this._free = null; this._sig = ""; }

  static getStubConfig() { return { title: "Skole & Aula", entity: "sensor.aula_overblik", message_entity: "", aula_url: "https://www.aula.dk", holiday_calendars: [], children: [] }; }

  static getConfigElement() {
    const e = document.createElement("ha-card-list-editor");
    e.definition = {
      roots: [
        { key: "title", label: "Titel" },
        { key: "entity", label: "Overblik-sensor (attributter husk, uge, besked)", type: "entity" },
        { key: "message_entity", label: "Aula-besked (reserve, fx binary_sensor.aula_aulamessage)", type: "entity" },
        { key: "aula_url", label: "Link til Aula" },
      ],
      collections: [
        { key: "children", label: "Børn", itemLabel: "barn", defaults: { name: "Barn", key: "", ugeplan: "", skema: "", color: "#4f8cff" },
          fields: [{ key: "name", label: "Navn" }, { key: "key", label: "Nøgle i husk/uge (fx anna)" }, { key: "ugeplan", label: "Ugeplan-kalender", type: "entity" }, { key: "skema", label: "Skema-kalender", type: "entity" }, { key: "color", label: "Farve" }] },
        { key: "holiday_calendars", label: "Skolefri-kalendere", itemLabel: "kalender", defaults: { entity: "" }, fields: [{ key: "entity", label: "Kalender", type: "entity" }] },
      ],
    };
    return e;
  }

  setConfig(config) {
    const c = { ...HAAulaCard.getStubConfig(), ...config };
    c.children = (Array.isArray(c.children) ? c.children : []).map((k, i) => ({ color: COLORS[i % COLORS.length], key: String(k.name || "").toLowerCase(), ...k }));
    c.holiday_calendars = (Array.isArray(c.holiday_calendars) ? c.holiday_calendars : []).map((h) => (typeof h === "string" ? { entity: h } : h)).filter((h) => h?.entity);
    this._config = c; this._sig = ""; this._weeks = {}; this._free = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const c = this._config; if (!c) return;
    const s = hass.states[c.entity], m = c.message_entity ? hass.states[c.message_entity] : null;
    const sig = `${s?.last_updated}|${m?.last_updated}|${new Date().getDate()}`;
    if (sig !== this._sig) { this._sig = sig; this._render(); }
    this._loadWeek(); this._loadFree();
  }

  getCardSize() { return 12; }

  connectedCallback() { this._timer = setInterval(() => { this._weeks = {}; this._free = null; this._loadWeek(); this._loadFree(); }, 30 * 60e3); }
  disconnectedCallback() { clearInterval(this._timer); }

  // 0.1.1: farvede tekster blandes med tekstfarven, så de kan læses i både lyst og mørkt tema.
  // Ugen der vises: denne uge på hverdage, næste uge i weekenden
  _weekStart() { const t = midnight(new Date()), wd = t.getDay(); const off = wd === 6 ? 2 : wd === 0 ? 1 : 1 - wd; return new Date(t.getTime() + off * DAY); }

  async _fetch(entity, start, end) {
    try { return await this._hass.callApi("GET", `calendars/${entity}?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`) || []; }
    catch (e) { return []; }
  }

  async _loadWeek() {
    const kid = this._config.children[this._kid]; if (!kid || !this._hass) return;
    const ws = this._weekStart(), key = `${this._kid}|${iso(ws)}`;
    if (this._weeks[key]) return; this._weeks[key] = "loading";
    const end = new Date(ws.getTime() + 5 * DAY);
    const [plan, skema] = await Promise.all([kid.ugeplan ? this._fetch(kid.ugeplan, ws, end) : [], kid.skema ? this._fetch(kid.skema, ws, end) : []]);
    this._weeks[key] = { plan, skema }; this._paintWeek();
  }

  async _loadFree() {
    if (this._free || !this._hass || !this._config.holiday_calendars.length) return; this._free = "loading";
    const start = midnight(new Date()), end = new Date(start.getTime() + 150 * DAY);
    const all = (await Promise.all(this._config.holiday_calendars.map((h) => this._fetch(h.entity, start, end)))).flat();
    const days = new Map();
    for (const e of all) {
      if (e.description && /mærkedag/i.test(e.description) && !/^helligdag/i.test(e.description)) continue;
      const s = parseDay(evStart(e)), x = parseDay(evEnd(e)); if (!s) continue;
      const n = Math.max(1, Math.round(((x || s) - s) / DAY));
      for (let i = 0; i < n; i++) { const d = new Date(s.getTime() + i * DAY); if (d.getDay() % 6 && d >= start && !days.has(iso(d))) days.set(iso(d), e.summary || "Skolefri"); }
    }
    // Saml dage i træk (weekender bygger bro) til perioder
    const periods = [];
    for (const k of [...days.keys()].sort()) {
      const d = parseDay(k), last = periods[periods.length - 1];
      if (last && last.name === days.get(k) && (d - last.to) / DAY <= 3) last.to = d; else periods.push({ name: days.get(k), from: d, to: d });
    }
    this._free = periods.slice(0, 4); this._paintFree();
  }

  _data() { const s = this._hass?.states[this._config.entity]; return { husk: s?.attributes?.husk || {}, uge: s?.attributes?.uge || {}, besked: s?.attributes?.besked || {} }; }

  _render() {
    const c = this._config, { husk, uge, besked } = this._data();
    const kids = c.children;
    const today = midnight(new Date());
    const hd = parseDay(husk.dato);
    const huskOld = !hd || hd < today;
    const huskTitle = hd ? (hd - today === DAY ? "I morgen" : hd.getTime() === today.getTime() ? "I dag" : `Til ${dayLabel(hd)}`) : "I morgen";
    const kidRows = (src) => kids.map((k) => { const t = String(src?.[k.key] || "").trim(); return `<div class="kid"><span class="dot" style="--c:${esc(k.color)}">${esc((k.name || "?")[0])}</span><div><b>${esc(k.name)}</b><p class="${t ? "" : "mut"}">${t ? lines(t) : "Intet særligt"}</p></div></div>`; }).join("");

    // Seneste besked: Claudes udgave, ellers rå tekst fra besked-entiteten
    const m = c.message_entity ? this._hass?.states[c.message_entity] : null;
    const raw = { emne: plain(m?.attributes?.subject), afsender: plain(m?.attributes?.sender), tekst: plain(m?.attributes?.text) };
    const msg = besked.emne || besked.tekst ? besked : raw;
    const lvl = LEVEL[msg.vigtighed];
    const fullText = plain(msg.tekst);

    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="hero"><div><div class="eyebrow">${esc(dayLabel(today))}</div><h1>${esc(c.title)}</h1></div>
        <a class="aula" href="${esc(c.aula_url)}" target="_blank" rel="noopener">Åbn Aula<ha-icon icon="mdi:open-in-new"></ha-icon></a></div>
      <div class="free-chip" id="freechip"></div>

      <section class="s husk"><div class="sh"><ha-icon icon="mdi:bag-personal"></ha-icon><h2>${esc(huskTitle)}</h2>${husk.tid ? `<span class="t">${esc(ago(husk.tid))}</span>` : ""}</div>
        ${huskOld ? `<p class="mut">Opdateres hver aften kl. 18.</p>` : `${husk.fri ? `<div class="banner free">${esc(husk.fri)}</div>` : ""}${husk.tilbage ? `<div class="banner back">${esc(husk.tilbage)}</div>` : ""}${husk.skole === false && !husk.fri && !husk.tilbage ? `<p class="mut">Ingen skole.</p>` : kidRows(husk)}`}
      </section>

      <section class="s msg"><div class="sh"><ha-icon icon="mdi:email-outline"></ha-icon><h2>Seneste Aula-besked</h2>${msg.tid ? `<span class="t">${esc(ago(msg.tid))}</span>` : ""}</div>
        ${msg.emne || fullText ? `
          ${lvl ? `<span class="lvl" style="--c:${lvl[1]}">${lvl[0]}</span>` : ""}
          <h3>${esc(msg.emne || "Besked")}</h3>${msg.afsender ? `<div class="from">fra ${esc(msg.afsender)}</div>` : ""}
          ${msg.kort ? `<p class="kort">${lines(msg.kort)}</p>` : ""}
          ${msg.handling ? `<div class="todo"><ha-icon icon="mdi:check-circle-outline"></ha-icon><div><b>Gør:</b> ${esc(msg.handling)}${msg.frist ? ` <span class="frist">${esc(msg.frist)}</span>` : ""}</div></div>` : ""}
          ${fullText ? `<button class="more" id="more">${this._open ? "Skjul beskeden" : "Vis hele beskeden"}<ha-icon icon="mdi:chevron-${this._open ? "up" : "down"}"></ha-icon></button><div class="full" ${this._open ? "" : "hidden"}>${lines(fullText)}</div>` : ""}`
        : `<p class="mut">Ingen beskeder endnu.</p>`}
      </section>

      <section class="s uge"><div class="sh"><ha-icon icon="mdi:calendar-week"></ha-icon><h2>Ugen der kommer${uge.nr ? ` · uge ${esc(uge.nr)}` : ""}</h2>${uge.tid ? `<span class="t">${esc(ago(uge.tid))}</span>` : ""}</div>
        ${uge.tid || kids.some((k) => uge[k.key]) ? `${(uge.fri || []).length ? `<div class="banner free">Skolefri: ${esc(uge.fri.join(", "))}</div>` : ""}${kidRows(uge)}` : `<p class="mut">Kommer søndag kl. 17.</p>`}
      </section>

      <section class="s plan"><div class="sh"><ha-icon icon="mdi:notebook-outline"></ha-icon><h2>Ugeplan</h2></div>
        <div class="tabs">${kids.map((k, i) => `<button class="tab${i === this._kid ? " on" : ""}" data-kid="${i}" style="--c:${esc(k.color)}">${esc(k.name)}</button>`).join("")}</div>
        <div class="days" id="days"></div><div id="lessons"><p class="mut">Henter ugeplanen …</p></div>
      </section>

      <section class="s fri"><div class="sh"><ha-icon icon="mdi:beach"></ha-icon><h2>Skolefri</h2></div><div id="free"><p class="mut">Henter …</p></div></section>
    </ha-card>`;

    const r = this.shadowRoot;
    r.getElementById("more")?.addEventListener("click", () => { this._open = !this._open; const f = r.querySelector(".full"), b = r.getElementById("more"); f.hidden = !this._open; b.innerHTML = `${this._open ? "Skjul beskeden" : "Vis hele beskeden"}<ha-icon icon="mdi:chevron-${this._open ? "up" : "down"}"></ha-icon>`; });
    r.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => { this._kid = +b.dataset.kid; r.querySelectorAll(".tab").forEach((x) => x.classList.toggle("on", x === b)); this._paintWeek(); this._loadWeek(); }));
    this._paintWeek(); this._paintFree();
  }

  _paintWeek() {
    const r = this.shadowRoot, daysEl = r.getElementById("days"), out = r.getElementById("lessons"); if (!daysEl) return;
    const ws = this._weekStart(), today = midnight(new Date());
    if (this._day === null || this._day < 0 || this._day > 4) { const i = Math.round((today - ws) / DAY); this._day = i >= 0 && i <= 4 ? i : 0; }
    daysEl.innerHTML = [0, 1, 2, 3, 4].map((i) => { const d = new Date(ws.getTime() + i * DAY); return `<button class="day${i === this._day ? " on" : ""}${d.getTime() === today.getTime() ? " today" : ""}" data-day="${i}"><span>${WD_SHORT[d.getDay()]}</span><b>${d.getDate()}</b></button>`; }).join("");
    daysEl.querySelectorAll(".day").forEach((b) => b.addEventListener("click", () => { this._day = +b.dataset.day; this._paintWeek(); }));
    const week = this._weeks[`${this._kid}|${iso(ws)}`];
    if (!week || week === "loading") { out.innerHTML = `<p class="mut">Henter ugeplanen …</p>`; return; }
    const day = iso(new Date(ws.getTime() + this._day * DAY));
    const onDay = (e) => String(evStart(e)).slice(0, 10) === day || (isAllDay(e) ? false : iso(new Date(evStart(e))) === day);
    const plan = week.plan.filter(onDay), skema = week.skema.filter(onDay);
    const allDay = plan.filter(isAllDay), timed = plan.filter((e) => !isAllDay(e)).sort((a, b) => new Date(evStart(a)) - new Date(evStart(b)));
    const sport = skema.some((e) => /^IDR\b/i.test(e.summary || ""));
    if (!timed.length && !allDay.length) { out.innerHTML = `<p class="mut">Ingen ugeplan for dagen.</p>`; return; }
    out.innerHTML = `${allDay.map((e) => `<div class="banner back">${esc(e.summary)}</div>`).join("")}${sport ? `<div class="banner sport"><ha-icon icon="mdi:run"></ha-icon>Idræt – husk idrætstøj</div>` : ""}
      <ol class="lessons">${timed.map((e) => { const d = plain(e.description); return `<li class="${d ? "has" : ""}"><span class="tm">${clock(evStart(e))}</span><div><b>${esc(e.summary)}</b>${d ? `<p>${lines(d)}</p>` : ""}</div></li>`; }).join("")}</ol>`;
  }

  _paintFree() {
    const el = this.shadowRoot.getElementById("free"), chip = this.shadowRoot.getElementById("freechip"); if (!el) return;
    if (!this._config.holiday_calendars.length) { el.innerHTML = `<p class="mut">Ingen skolefri-kalender valgt.</p>`; return; }
    if (!Array.isArray(this._free)) return;
    const today = midnight(new Date());
    if (!this._free.length) { el.innerHTML = `<p class="mut">Ingen skolefri de næste måneder.</p>`; chip.innerHTML = ""; return; }
    const fmt = (d) => `${d.getDate()}. ${MON[d.getMonth()]}`;
    el.innerHTML = this._free.map((p) => { const days = Math.round((p.from - today) / DAY); return `<div class="period"><div><b>${esc(p.name)}</b><span>${p.from.getTime() === p.to.getTime() ? `${WD[p.from.getDay()]} ${fmt(p.from)}` : `${fmt(p.from)} – ${fmt(p.to)}`}</span></div><em>${days <= 0 ? "nu" : days === 1 ? "i morgen" : `om ${days} dage`}</em></div>`; }).join("");
    const n = this._free[0], d = Math.round((n.from - today) / DAY);
    chip.innerHTML = `<ha-icon icon="mdi:beach"></ha-icon>${d <= 0 ? `${esc(n.name)} – skolefri nu` : `${esc(n.name)} ${d === 1 ? "i morgen" : `om ${d} dage`}`}`;
  }
}

const CSS = `
:host{display:block}
ha-card{padding:18px 16px 20px;overflow:hidden;background:var(--ha-card-background,var(--card-background-color));color:var(--primary-text-color);border-radius:var(--ha-card-border-radius,22px)}
.hero{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.eyebrow{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--secondary-text-color);font-weight:700}
h1{margin:4px 0 0;font-size:26px;font-weight:700;letter-spacing:-.02em}
.aula{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:999px;background:color-mix(in srgb,#4f8cff 18%,transparent);color:color-mix(in srgb,#3b82f6 62%,var(--primary-text-color));font-size:13px;font-weight:600;text-decoration:none;white-space:nowrap}
.aula ha-icon{--mdc-icon-size:15px}
.free-chip:not(:empty){display:inline-flex;align-items:center;gap:6px;margin-top:12px;padding:6px 11px;border-radius:999px;background:color-mix(in srgb,#34d399 16%,transparent);color:color-mix(in srgb,#10b981 62%,var(--primary-text-color));font-size:12.5px;font-weight:600}
.free-chip ha-icon{--mdc-icon-size:15px}
.s{margin-top:14px;padding:14px;border-radius:18px;background:color-mix(in srgb,var(--primary-text-color) 5%,transparent);border:1px solid color-mix(in srgb,var(--primary-text-color) 8%,transparent)}
.sh{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.sh ha-icon{--mdc-icon-size:19px;color:var(--secondary-text-color)}
h2{margin:0;font-size:15px;font-weight:700;flex:1}
.t{font-size:11.5px;color:var(--secondary-text-color);white-space:nowrap}
.mut{margin:0;color:var(--secondary-text-color);font-size:13.5px}
.kid{display:flex;gap:11px;align-items:flex-start;padding:8px 0}
.kid+.kid{border-top:1px solid color-mix(in srgb,var(--primary-text-color) 8%,transparent)}
.dot{flex:0 0 30px;height:30px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--c) 22%,transparent);color:var(--c);font-weight:800;font-size:14px}
.kid b{font-size:13px;color:var(--secondary-text-color);font-weight:600}
.kid p{margin:2px 0 0;font-size:15px;line-height:1.4}
.kid p.mut{font-size:14px}
.banner{display:flex;align-items:center;gap:7px;margin:0 0 10px;padding:9px 12px;border-radius:12px;font-size:14px;font-weight:600;line-height:1.35}
.banner.free{background:color-mix(in srgb,#34d399 15%,transparent);color:color-mix(in srgb,#10b981 62%,var(--primary-text-color))}
.banner.back{background:color-mix(in srgb,#f59e0b 15%,transparent);color:color-mix(in srgb,#d97706 62%,var(--primary-text-color))}
.banner.sport{background:color-mix(in srgb,#4f8cff 15%,transparent);color:color-mix(in srgb,#3b82f6 62%,var(--primary-text-color))}
.banner ha-icon{--mdc-icon-size:17px}
.lvl{display:inline-block;padding:3px 9px;border-radius:999px;background:color-mix(in srgb,var(--c) 18%,transparent);color:var(--c);font-size:11.5px;font-weight:700}
h3{margin:8px 0 2px;font-size:17px;line-height:1.3}
.from{font-size:12.5px;color:var(--secondary-text-color)}
.kort{margin:10px 0 0;font-size:15px;line-height:1.45}
.todo{display:flex;gap:8px;margin-top:10px;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,#f97316 13%,transparent);font-size:14px;line-height:1.4}
.todo ha-icon{--mdc-icon-size:18px;color:color-mix(in srgb,#ea580c 62%,var(--primary-text-color));flex:0 0 auto}
.frist{display:inline-block;margin-left:4px;padding:1px 7px;border-radius:999px;background:color-mix(in srgb,#f97316 22%,transparent);color:color-mix(in srgb,#ea580c 62%,var(--primary-text-color));font-size:12px;font-weight:700}
.more{display:inline-flex;align-items:center;gap:4px;margin-top:12px;padding:7px 12px;border:0;border-radius:999px;background:color-mix(in srgb,var(--primary-text-color) 9%,transparent);color:var(--primary-text-color);font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.more ha-icon{--mdc-icon-size:17px}
.full{margin-top:10px;padding:12px;border-radius:12px;background:color-mix(in srgb,var(--primary-text-color) 4%,transparent);font-size:14px;line-height:1.5;color:var(--primary-text-color);overflow-wrap:anywhere}
.full[hidden]{display:none}
.tabs{display:flex;gap:8px;margin-bottom:10px}
.tab{flex:1;padding:9px;border-radius:12px;border:1px solid color-mix(in srgb,var(--primary-text-color) 10%,transparent);background:none;color:var(--secondary-text-color);font:inherit;font-size:14px;font-weight:700;cursor:pointer}
.tab.on{background:color-mix(in srgb,var(--c) 20%,transparent);border-color:color-mix(in srgb,var(--c) 45%,transparent);color:var(--primary-text-color)}
.days{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:12px}
.day{display:flex;flex-direction:column;align-items:center;padding:7px 0;border-radius:12px;border:0;background:color-mix(in srgb,var(--primary-text-color) 5%,transparent);color:var(--secondary-text-color);font:inherit;cursor:pointer}
.day span{font-size:11px;font-weight:600}
.day b{font-size:17px;color:var(--primary-text-color)}
.day.today span{color:color-mix(in srgb,#3b82f6 62%,var(--primary-text-color))}
.day.on{background:#4f8cff;color:#fff}
.day.on b,.day.on span{color:#fff}
.lessons{list-style:none;margin:0;padding:0}
.lessons li{display:flex;gap:12px;padding:8px 0}
.lessons li+li{border-top:1px solid color-mix(in srgb,var(--primary-text-color) 7%,transparent)}
.tm{flex:0 0 42px;font-size:13px;font-variant-numeric:tabular-nums;color:var(--secondary-text-color);padding-top:1px}
.lessons b{font-size:14.5px;font-weight:600}
.lessons li:not(.has) b{color:var(--secondary-text-color);font-weight:500}
.lessons p{margin:3px 0 0;font-size:13.5px;line-height:1.4;color:var(--primary-text-color);opacity:.85}
.period{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0}
.period+.period{border-top:1px solid color-mix(in srgb,var(--primary-text-color) 8%,transparent)}
.period b{display:block;font-size:14.5px}
.period span{font-size:12.5px;color:var(--secondary-text-color)}
.period em{font-style:normal;font-size:12.5px;font-weight:700;color:color-mix(in srgb,#10b981 62%,var(--primary-text-color));white-space:nowrap}
`;

if (!customElements.get("ha-aula-card")) customElements.define("ha-aula-card", HAAulaCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "ha-aula-card", name: "HA Aula Card", description: "Skole og Aula samlet: husk til i morgen, seneste besked, ugens overblik, ugeplan og skolefri", preview: false });
console.info(`%c HA AULA CARD %c v${VERSION} `, "background:#4f8cff;color:#fff;font-weight:700", "");
