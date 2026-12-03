// ha-power-save-card – Sparetilstand b26 "Drift og sikkerhed" (Claude AI, 2026-12-03): Sundhedstjek, Prøv i morgen and
// Kopiér opsætning. Pure HTML builders (no DOM, no hass) plus a small controller the card mixes in, so the main card only
// gets a few hooks. Everything is read from the integration (attribute `sundhed` on the parts sensor, and the services
// sundhedstjek / proev_i_morgen / eksporter_opsaetning / importer_opsaetning with return_response).

const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const MONTHS = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
const p2 = (n) => String(n).padStart(2, "0");

/** "4. december 2026 kl. 14.05" from an ISO time ("" when not a time). */
export function whenText(iso, withTime = true) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  return `${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}${withTime ? ` kl. ${p2(d.getHours())}.${p2(d.getMinutes())}` : ""}`;
}

export const HC_HELP = "Hver dag kl. 14 og igen en time før hver planlagt periode ser Sparetilstand efter, at alt det, den bruger, virker: prissensoren, alle enheder den slukker og tænder, alle målere og telefonerne. En måler, der ikke har meldt noget i over et døgn, eller som viser et tal, der ikke kan passe, kommer også på listen. Er der noget galt før en dag, hvor der skal spares, får I én besked. Tjekket slukker eller ændrer aldrig noget.";
export const TR_HELP = "Prøv i morgen regner morgendagens plan igennem med præcis de samme regler, som Sparetilstand bruger, når det bliver i morgen. Du ser hvilket niveau der bruges hvornår, hvad der slukkes, og hvad det bliver sat tilbage til. Intet bliver tændt eller slukket. Planen kan ændre sig, hvis du ændrer niveauer eller grænser, eller hvis nogen tænder noget i hånden.";
export const CP_HELP = "Gem hele opsætningen som en fil eller tekst: niveauer og grænser, rækker og celler, kategorier, egne dele, lysprofiler, advarsler og «Rør aldrig disse». Den kan bruges som sikkerhedskopi eller indlæses i en anden Home Assistant. Ved indlæsning vises de enheder, der ikke findes her, og du vælger selv, hvad de skal være – eller springer dem over. Telefoner tages kun med, hvis du siger det, og kun dem der findes her. Indlæsning kan kun ske, mens Sparetilstand er slået fra. Den gamle opsætning gemmes først, så den kan hentes igen.";

/** The summary line of the health panel. */
export function healthSub(h) {
  if (!h || !h.tid) return "Ikke tjekket endnu";
  return h.antal ? `${h.antal} ${h.antal === 1 ? "ting skal" : "ting skal"} ses efter` : "Alt klar";
}

/** A short warning at the top of the card when the last check found something (else ""). */
export function healthWarn(h) {
  if (!h || !h.tid || !h.antal) return "";
  const list = (h.problemer || []).slice(0, 3).map((p) => `<li>${esc(p.navn)} ${esc(p.tekst)}</li>`).join("");
  const more = h.antal > 3 ? `<li>og ${h.antal - 3} mere – se Sundhedstjek</li>` : "";
  return `<div class="warn" role="alert"><ha-icon icon="mdi:clipboard-alert-outline"></ha-icon><div><p><b>Sundhedstjek: ${h.antal} ting skal ses efter</b></p><ul class="wlist">${list}${more}</ul></div></div>`;
}

/** The health panel's body. */
export function healthHtml(h, st = {}) {
  const run = `<div class="le-b"><button class="btn sm" data-act="hc-run" ${st.busy ? "disabled" : ""}><ha-icon icon="mdi:clipboard-check-outline"></ha-icon>${st.busy ? "Tjekker …" : "Tjek nu"}</button></div>`;
  const msg = st.msg ? `<p class="it">${esc(st.msg)}</p>` : "";
  if (!h || !h.tid) return `<p class="lead">Der er ikke tjekket endnu. Det sker hver dag kl. 14.</p>${msg}${run}`;
  const when = `<p class="lead">Sidst tjekket ${esc(whenText(h.tid))}${h.tjekket ? ` – ${esc(String(h.tjekket))} ting set efter` : ""}.</p>`;
  if (!h.antal) return `<p class="hc-ok"><ha-icon icon="mdi:check-circle-outline"></ha-icon><b>Alt klar</b></p>${when}${msg}${run}`;
  const rows = (h.problemer || []).map((p) => `<li><b>${esc(p.navn)}</b> ${esc(p.tekst)}${p.entity_id && p.entity_id !== p.navn ? `<br><small>${esc(p.entity_id)}</small>` : ""}</li>`).join("");
  const sent = h.besked_sendt_for ? `<p class="lead">Der er sendt besked om det til telefonerne.</p>` : "";
  return `<ul class="wlist hc-l">${rows}</ul>${when}${sent}${msg}${run}`;
}

const KIND_ICON = { forbered: "mdi:snowflake-thermometer", start: "mdi:play-circle-outline", niveau: "mdi:stairs", til: "mdi:power-plug-off-outline", tilbage: "mdi:restore", slut: "mdi:flag-checkered" };

/** "Prøv i morgen": the result of the service (or a hint when there is none yet). */
export function tryHtml(r, st = {}) {
  const btn = `<div class="le-b"><button class="btn sm pri" data-act="tr-run" ${st.busy ? "disabled" : ""}><ha-icon icon="mdi:calendar-search"></ha-icon>${st.busy ? "Regner …" : r ? "Prøv igen" : "Prøv i morgen"}</button>${r && !r.priser && !st.today ? `<button class="btn sm" data-act="tr-today">Prøv resten af i dag</button>` : ""}</div>`;
  const err = st.msg ? `<p class="it">${esc(st.msg)}</p>` : "";
  if (!r) return `<p class="lead">Se hvad Sparetilstand vil gøre i morgen – uden at noget bliver tændt eller slukket.</p>${err}${btn}`;
  const notes = (r.noter || []).map((n) => `<p class="lead">${esc(n)}</p>`).join("");
  const head = `<h4 class="sg-h">${esc(r.dato_tekst || r.dag || "")}</h4>`;
  const periods = (r.perioder || []).map((p) => {
    const lv = (p.niveauer || []).map((x) => `<span class="chip info">${esc(x.navn)} fra ${esc(x.fra)}</span>`).join("");
    return `<div class="tr-p"><b>kl. ${esc(p.fra)}–${esc(p.til)}</b>${p.koerer ? `<div class="tr-lv">${lv}</div>` : `<small>${esc(p.grund || "Kører ikke")}</small>`}</div>`;
  }).join("");
  const line = (x) => `<li class="tr-${esc(x.slags)}"><span class="tr-t">${esc(x.tid)}</span><ha-icon icon="${KIND_ICON[x.slags] || "mdi:circle-small"}"></ha-icon><span>${x.navn ? `<b>${esc(x.navn)}:</b> ` : ""}${esc(x.tekst)}</span></li>`;
  const tl = (r.tidslinje || []).length ? `<h4 class="sg-h">Hvad sker der hvornår</h4><ul class="tr-tl">${r.tidslinje.map(line).join("")}</ul>` : "";
  const parts = (r.dele || []).length ? `<h4 class="sg-h">Det der slukkes</h4><div class="sg-t"><table><thead><tr><th>Del</th><th>Hvornår</th><th>Hvad</th></tr></thead><tbody>${r.dele.map((d) => `<tr><th>${esc(d.navn)}</th><td>${(d.gange || []).map((g) => `${esc(g.fra)}–${esc(g.til || "")}`).join("<br>")}</td><td>${esc(d.gange?.[0]?.gor || "")}${d.gange?.[0]?.enheder?.length > 1 ? `<br><small>${esc(d.gange[0].enheder.join(", "))}</small>` : ""}</td></tr>`).join("")}</tbody></table></div>` : "";
  const prep = (r.forbered || []).length ? `<h4 class="sg-h">Forberedes før perioden</h4><div class="sg-t"><table><thead><tr><th>Enhed</th><th>Hvornår</th><th>Hvad</th></tr></thead><tbody>${r.forbered.map((x) => `<tr><th>${esc(x.navn)}</th><td>${esc(x.fra)}–${esc(x.til)}</td><td>${esc(x.tekst)}</td></tr>`).join("")}</tbody></table></div><p class="lead">Kun hvis enheden kører på det tidspunkt. Bagefter sættes den tilbage, som den var før.</p>` : "";
  const calc = r.beregnet ? `<p class="lead">Regnet ud ${esc(whenText(r.beregnet))}.</p>` : "";
  return head + notes + periods + tl + parts + prep + calc + err + btn;
}

/** The mapping row for one device or room the file names that this Home Assistant does not have. */
function mapRow(m, opts, chosen) {
  const id = m.entity_id || m.id;
  const sug = (m.forslag || []).map((x) => `<option value="${esc(x)}" ${chosen === x ? "selected" : ""}>${esc(opts.names?.[x] || x)} (forslag)</option>`).join("");
  const other = (opts.others?.(id) || []).filter((x) => !(m.forslag || []).includes(x.id)).map((x) => `<option value="${esc(x.id)}" ${chosen === x.id ? "selected" : ""}>${esc(x.name)}</option>`).join("");
  const keep = m.kun_roer_aldrig ? `<small>Står kun under «Rør aldrig disse» – beholdes, hvis du ikke vælger noget</small>` : "";
  return `<div class="cp-m"><div><b>${esc(id)}</b>${keep}</div><select data-cpmap="${esc(id)}" aria-label="Hvad skal ${esc(id)} være her?">
    <option value="" ${chosen == null ? "selected" : ""}>Vælg …</option><option value="__skip" ${chosen === "" ? "selected" : ""}>Spring over</option>${sug}${other ? `<optgroup label="Andre">${other}</optgroup>` : ""}</select></div>`;
}

/** Kopiér opsætning: export buttons, the text box, the check result with the mapping, and the import button. */
export function copyHtml(st = {}, opts = {}) {
  const busy = !!st.busy;
  const exp = `<h4 class="sg-h">Gem opsætningen</h4><div class="le-b"><button class="btn sm" data-act="cp-file" ${busy ? "disabled" : ""}><ha-icon icon="mdi:download"></ha-icon>Hent som fil</button><button class="btn sm" data-act="cp-copy" ${busy ? "disabled" : ""}><ha-icon icon="mdi:content-copy"></ha-icon>Kopiér som tekst</button><button class="btn sm" data-act="cp-backup" ${busy ? "disabled" : ""}><ha-icon icon="mdi:history"></ha-icon>Hent kopien fra før sidste indlæsning</button></div>`;
  const imp = `<h4 class="sg-h">Indlæs en opsætning</h4><p class="lead">Vælg en fil, eller sæt teksten ind herunder.</p>
    <div class="le-b"><label class="btn sm cp-up"><ha-icon icon="mdi:upload"></ha-icon>Vælg fil<input type="file" id="cpUp" accept=".json,application/json,text/plain" hidden></label></div>
    <textarea id="cpTxt" class="cp-t" rows="4" placeholder="Sæt opsætningen ind her" aria-label="Opsætning som tekst"></textarea>
    <div class="le-b"><button class="btn sm" data-act="cp-check" ${busy ? "disabled" : ""}><ha-icon icon="mdi:magnify"></ha-icon>Tjek opsætningen</button></div>`;
  let res = "";
  const r = st.check;
  if (r) {
    const miss = [...(r.mangler || []), ...(r.rum_mangler || []).map((a) => ({ ...a, rum: true }))];
    const map = st.map || {};
    const head = `<p class="lead">Opsætningen er fra ${esc(whenText(r.lavet) || "en anden Home Assistant")}${r.fra_version ? ` (version ${esc(r.fra_version)})` : ""}. Den nævner ${esc(String(r.enheder_i_alt || 0))} enheder.</p>`;
    const list = miss.length ? `<p class="lead"><b>${miss.length} ${miss.length === 1 ? "findes" : "findes"} ikke her.</b> Vælg hvad de skal være, eller spring dem over:</p>${miss.map((m) => mapRow(m, opts, Object.hasOwn(map, m.entity_id || m.id) ? map[m.entity_id || m.id] : null)).join("")}` : `<p class="lead"><ha-icon class="okc" icon="mdi:check-circle-outline"></ha-icon> Alle enheder findes her.</p>`;
    const notes = (r.noter || []).length ? `<ul class="wlist">${r.noter.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : "";
    const phones = (r.telefoner_i_filen || []).length ? `<label class="cp-ph"><input type="checkbox" id="cpPh" ${st.phones ? "checked" : ""}> Tag også telefonerne fra filen med (kun dem, der findes her)</label>` : "";
    const block = r.spaerret ? `<p class="it">${esc(r.spaerret)}.</p>` : "";
    const ready = canApply(r, map);
    res = head + list + notes + phones + block + `<div class="le-b"><button class="btn sm pri" data-act="cp-apply" ${busy || !ready ? "disabled" : ""}><ha-icon icon="mdi:check"></ha-icon>Indlæs opsætningen</button><button class="btn sm" data-act="cp-cancel">Annullér</button></div>`;
  }
  const msg = st.msg ? `<p class="it" role="status">${esc(st.msg)}</p>` : "";
  return exp + imp + msg + res;
}

/** Every device the file needs is chosen or skipped, and nothing blocks the import. */
export function canApply(r, map = {}) {
  if (!r || r.spaerret) return false;
  const need = [...(r.mangler || []).filter((m) => !m.kun_roer_aldrig).map((m) => m.entity_id), ...(r.rum_mangler || []).map((a) => a.id)];
  return need.every((k) => Object.hasOwn(map, k));
}

/** The mapping the service wants: chosen ids, "" for skipped; unchosen entries are left out. */
export function mapForService(map = {}) {
  const out = {};
  for (const [k, v] of Object.entries(map)) if (v != null) out[k] = v;
  return out;
}

export const DRIFT_CSS = `
.hc-ok{display:flex;align-items:center;gap:8px;margin:0;font-size:15px}.hc-ok ha-icon{color:var(--rok)}.hc-l li{margin:2px 0}.hc-l small{opacity:.7}
.tr-p{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:8px 0;border-top:1px solid var(--l)}.tr-p small{color:var(--m)}.tr-lv{display:flex;flex-wrap:wrap;gap:6px}
.tr-tl{list-style:none;margin:4px 0 0;padding:0}.tr-tl li{display:grid;grid-template-columns:44px 20px 1fr;gap:6px;align-items:start;padding:5px 0;border-top:1px solid var(--l);font-size:13px;line-height:1.4}.tr-tl ha-icon{--mdc-icon-size:18px;color:var(--m)}.tr-t{font-variant-numeric:tabular-nums;font-weight:700}
.tr-tl .tr-til ha-icon{color:var(--rwarn)}.tr-tl .tr-forbered ha-icon{color:var(--rinfo,#3b82f6)}.tr-tl .tr-tilbage ha-icon,.tr-tl .tr-slut ha-icon{color:var(--rok)}
.cp-t{box-sizing:border-box;width:100%;margin-top:8px;padding:10px;border-radius:12px;border:1px solid var(--l);background:var(--in);color:var(--primary-text-color);font:12px/1.4 ui-monospace,monospace;resize:vertical}
.cp-up{position:relative}.cp-m{display:grid;grid-template-columns:1fr minmax(140px,48%);gap:8px;align-items:center;padding:8px 0;border-top:1px solid var(--l);font-size:13px}.cp-m small{display:block;color:var(--m)}.cp-m b{overflow-wrap:anywhere}
.cp-m select{min-height:40px;border-radius:10px;border:1px solid var(--l);background:var(--in);color:var(--primary-text-color);padding:0 8px;max-width:100%}
.cp-ph{display:flex;gap:8px;align-items:center;margin-top:10px;font-size:13.5px}
@container (max-width:420px){.cp-m{grid-template-columns:1fr}}
`;

/** The controller: the card calls these with itself as `card` (it has _hass, shadowRoot, _patch, _update). */
export const Drift = {
  async ws(card, service, data = {}) {
    const r = await card._hass.callWS({ type: "call_service", domain: "sparetilstand", service, service_data: data, return_response: true });
    return r?.response;
  },
  render(card, parts) {
    const h = parts?.attributes?.sundhed;
    const root = card.shadowRoot;
    const hc = root.getElementById("hc"); if (hc) hc.hidden = !h;
    if (h) { card._patch("hcb", `<div class="hrow">${card._infoBtn("hc", "Hvad tjekkes der?")}</div>${card._infoText("hc", HC_HELP)}${healthHtml(h, card._hc || {})}`); card._patch("hcSub", healthSub(h)); }
    const live = !!parts?.attributes; // only with the integration (the YAML version has no services for this)
    const tr = root.getElementById("tr"); if (tr) tr.hidden = !h || !live;
    const cp = root.getElementById("cp"); if (cp) cp.hidden = !h || !live;
    if (h) card._patch("trb", `<div class="hrow">${card._infoBtn("tr", "Hvordan regnes det ud?")}</div>${card._infoText("tr", TR_HELP)}${tryHtml(card._tr?.res, card._tr || {})}`);
    if (h) {
      card._patch("cpb", `<div class="hrow">${card._infoBtn("cp", "Hvad kommer med?")}</div>${card._infoText("cp", CP_HELP)}${copyHtml(card._cp || {}, this.opts(card))}`);
      const t = root.getElementById("cpTxt"); if (t && t.value !== (card._cp?.text || "")) t.value = card._cp?.text || "";
    }
  },
  opts(card) {
    const states = card._hass?.states || {}, areas = card._hass?.areas || {};
    const names = {}; for (const [id, s] of Object.entries(states)) names[id] = s?.attributes?.friendly_name || id;
    for (const [id, a] of Object.entries(areas)) names[id] = a?.name || id;
    return {
      names,
      others: (id) => {
        if (!String(id).includes(".")) return Object.entries(areas).map(([k, a]) => ({ id: k, name: a?.name || k })).sort((a, b) => a.name.localeCompare(b.name, "da"));
        const dom = String(id).split(".")[0];
        return Object.keys(states).filter((e) => e.startsWith(`${dom}.`)).map((e) => ({ id: e, name: `${names[e]} (${e})` })).sort((a, b) => a.name.localeCompare(b.name, "da"));
      },
    };
  },
  async health(card) {
    card._hc = { busy: true }; card._update();
    try { await this.ws(card, "sundhedstjek"); card._hc = {}; } catch (err) { card._hc = { msg: `Det lykkedes ikke: ${err?.message || err}` }; }
    card._update();
  },
  async tryDay(card, today = false) {
    card._tr = { ...(card._tr || {}), busy: true, msg: null, today }; card._update();
    try {
      const d = new Date();
      const res = await this.ws(card, "proev_i_morgen", today ? { dato: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` } : {});
      card._tr = { res, today };
    } catch (err) { card._tr = { ...(card._tr || {}), busy: false, msg: `Det lykkedes ikke: ${err?.message || err}` }; }
    card._update();
  },
  async exportSetup(card, how) {
    card._cp = { ...(card._cp || {}), busy: true, msg: null }; card._update();
    try {
      const r = await this.ws(card, "eksporter_opsaetning", how === "backup" ? { fra_backup: true } : {});
      const txt = JSON.stringify(r?.opsaetning ?? {}, null, 2);
      let msg;
      if (how === "copy") {
        try { await navigator.clipboard.writeText(txt); msg = "Kopieret – sæt den ind i den anden Home Assistant."; }
        catch (e) { card._cp.text = txt; msg = "Kunne ikke kopiere automatisk – teksten står i feltet herunder."; }
      } else {
        const d = new Date(), name = `sparetilstand-opsaetning-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}${how === "backup" ? "-foer-indlaesning" : ""}.json`;
        try {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(new Blob([txt], { type: "application/json" })); a.download = name;
          card.shadowRoot.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
          msg = `Gemt som ${name}.`;
        } catch (e) { card._cp.text = txt; msg = "Filen kunne ikke gemmes her – teksten står i feltet herunder."; }
      }
      card._cp = { ...(card._cp || {}), busy: false, msg };
    } catch (err) { card._cp = { ...(card._cp || {}), busy: false, msg: `Det lykkedes ikke: ${err?.message || err}` }; }
    card._update();
  },
  async check(card) {
    const text = (card._cp?.text || "").trim();
    if (!text) { card._cp = { ...(card._cp || {}), msg: "Vælg en fil eller sæt teksten ind først." }; card._update(); return; }
    card._cp = { ...(card._cp || {}), busy: true, msg: null, check: null }; card._update();
    try {
      const check = await this.ws(card, "importer_opsaetning", { opsaetning: text });
      card._cp = { ...(card._cp || {}), busy: false, check, map: {} };
    } catch (err) { card._cp = { ...(card._cp || {}), busy: false, msg: `Det kan ikke bruges: ${err?.message || err}` }; }
    card._update();
  },
  async apply(card) {
    const st = card._cp || {};
    if (!canApply(st.check, st.map)) return;
    card._cp = { ...st, busy: true, msg: null }; card._update();
    try {
      await this.ws(card, "importer_opsaetning", { opsaetning: st.text, kort: mapForService(st.map), anvend: true, med_telefoner: !!st.phones });
      card._cp = { msg: "Opsætningen er indlæst. Sparetilstand starter forfra med den nye opsætning. Den gamle kan hentes igen med «Hent kopien fra før sidste indlæsning»." };
    } catch (err) { card._cp = { ...st, busy: false, msg: `Det lykkedes ikke: ${err?.message || err}` }; }
    card._update();
  },
  /** Taps; true when handled. */
  click(card, a, el) {
    if (a === "hc-run") this.health(card);
    else if (a === "tr-run") this.tryDay(card, false);
    else if (a === "tr-today") this.tryDay(card, true);
    else if (a === "cp-file") this.exportSetup(card, "file");
    else if (a === "cp-copy") this.exportSetup(card, "copy");
    else if (a === "cp-backup") this.exportSetup(card, "backup");
    else if (a === "cp-check") this.check(card);
    else if (a === "cp-apply") this.apply(card);
    else if (a === "cp-cancel") { card._cp = { text: card._cp?.text || "" }; card._update(); }
    else return false;
    return true;
  },
  /** Typing, a chosen file, a mapping or the phones box; true when handled. */
  input(card, el) {
    if (el?.id === "cpTxt") { card._cp = { ...(card._cp || {}), text: el.value }; return true; }
    return false;
  },
  change(card, el) {
    if (el?.id === "cpUp" && el.files?.[0]) {
      const f = el.files[0];
      f.text().then((t) => { card._cp = { ...(card._cp || {}), text: t, check: null, msg: `Valgt: ${f.name}` }; card._update(); this.check(card); });
      return true;
    }
    if (el?.dataset?.cpmap != null) {
      const map = { ...(card._cp?.map || {}) }, k = el.dataset.cpmap;
      if (el.value === "") delete map[k]; else map[k] = el.value === "__skip" ? "" : el.value;
      card._cp = { ...(card._cp || {}), map }; card._update(); return true;
    }
    if (el?.id === "cpPh") { card._cp = { ...(card._cp || {}), phones: !!el.checked }; card._update(); return true; }
    return false;
  },
};
