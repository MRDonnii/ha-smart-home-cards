// Person popup (Claude AI, 2026-12-05): a compact sheet on document.body with the presence ring, where the person is,
// the trip home, battery, today's timeline and quick actions. hass-more-info from inside is forwarded to
// <home-assistant> (a body-level popup is outside it, so the event would otherwise be lost). Opens with a short
// fade/rise, none for reduced motion. The card calls update() on every hass change while it is open.
import { animOn, EASE, countText } from "../../shared/entry-anim.js";

const CSS = `.ppo-back{position:fixed;inset:0;z-index:999999;display:grid;place-items:center;padding:16px;background:rgba(6,10,16,.46);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);font-family:var(--paper-font-body1_-_font-family,inherit)}
.ppo{--pc:#37e69a;position:relative;width:min(380px,100%);max-height:calc(100dvh - 32px);overflow:auto;padding:18px 16px 14px;border-radius:24px;color:var(--primary-text-color,#e8eef5);background:radial-gradient(120% 70% at 0% 0%,color-mix(in srgb,var(--pc) 16%,transparent),transparent 60%),var(--card-background-color,var(--surface-solid,#172536));box-shadow:0 24px 60px -12px rgba(0,0,0,.55),inset 0 0 0 1px color-mix(in srgb,var(--pc) 22%,transparent)}
.ppo *{box-sizing:border-box}.ppo button{font:inherit;color:inherit}
.ppo .x:focus{outline:none}.ppo .x:focus-visible{outline:2px solid var(--pc)}.ppo .x{position:absolute;top:10px;right:10px;width:32px;height:32px;border:0;border-radius:50%;background:color-mix(in srgb,var(--primary-text-color,#fff) 8%,transparent);cursor:pointer;display:grid;place-items:center}.ppo .x ha-icon{--mdc-icon-size:18px}
.ppo .hd{display:flex;align-items:center;gap:14px;padding-right:34px}
.ppo .pav{position:relative;flex:none;width:64px;height:64px;border-radius:50%;background:center 18%/cover no-repeat color-mix(in srgb,var(--pc) 18%,#111);display:grid;place-items:center;font-size:24px;font-weight:800;color:var(--pc)}
.ppo .pav .rg{position:absolute;inset:-6px;border-radius:50%;background:conic-gradient(var(--pc) calc(var(--ppr,100) * 1%),color-mix(in srgb,var(--pc) 20%,transparent) 0);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px));mask:radial-gradient(farthest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px))}
.ppo .nm{min-width:0;display:flex;flex-direction:column;gap:4px}.ppo .nm b{font-size:20px;font-weight:800;line-height:1.1}
.ppo .chip{display:inline-flex;align-items:center;gap:6px;width:max-content;max-width:100%;padding:3px 10px 3px 8px;border-radius:999px;font-size:12px;font-weight:800;color:var(--pc);background:color-mix(in srgb,var(--pc) 15%,transparent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ppo .chip i{flex:none;width:7px;height:7px;border-radius:50%;background:var(--pc);box-shadow:0 0 8px var(--pc)}
.ppo .nm small{font-size:12px;color:var(--secondary-text-color,#a7b2c2)}
.ppo .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:16px}
.ppo .st{display:flex;flex-direction:column;gap:3px;padding:10px;border-radius:16px;background:color-mix(in srgb,var(--primary-text-color,#fff) 5%,transparent);min-width:0}
.ppo .st span{font-size:10.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--secondary-text-color,#a7b2c2)}
.ppo .st b{font-size:17px;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ppo .st small{font-size:11px;color:var(--secondary-text-color,#a7b2c2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ppo .st.bt b{color:var(--bc)}
.ppo h4{margin:16px 0 8px;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--secondary-text-color,#a7b2c2)}
.ppo .tl{position:relative;height:12px;border-radius:999px;overflow:hidden;background:color-mix(in srgb,var(--primary-text-color,#fff) 7%,transparent)}
.ppo .tl i{position:absolute;top:0;bottom:0;border-radius:2px}
.ppo .ax{display:flex;justify-content:space-between;margin-top:4px;font-size:10px;color:var(--secondary-text-color,#a7b2c2)}
.ppo .ev{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}.ppo .ev li{display:flex;gap:10px;font-size:12.5px}.ppo .ev time{flex:none;width:40px;font-weight:800;font-variant-numeric:tabular-nums;color:var(--secondary-text-color,#a7b2c2)}
.ppo .none{font-size:12px;color:var(--secondary-text-color,#a7b2c2)}
.ppo .acts{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:8px;margin-top:16px}
.ppo .acts button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;border:0;border-radius:14px;cursor:pointer;font-size:11.5px;font-weight:700;background:color-mix(in srgb,var(--pc) 12%,transparent)}
.ppo .acts button:hover{background:color-mix(in srgb,var(--pc) 22%,transparent)}.ppo .acts ha-icon{--mdc-icon-size:20px;color:var(--pc)}
.ppo .tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin:14px 0 12px;padding:4px;border-radius:14px;background:color-mix(in srgb,var(--primary-text-color,#fff) 6%,transparent)}.ppo .tabs button{display:flex;align-items:center;justify-content:center;gap:6px;padding:8px;border:0;border-radius:11px;background:none;font-size:13px;font-weight:800;cursor:pointer;color:var(--secondary-text-color,#a7b2c2)}.ppo .tabs button[aria-selected="true"]{background:color-mix(in srgb,var(--primary-text-color,#fff) 13%,transparent);color:var(--primary-text-color,#fff)}.ppo .tabs ha-icon{--mdc-icon-size:17px}
@media(prefers-reduced-motion:reduce){.ppo-back,.ppo{transition:none!important;animation:none!important}}`;

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const STATE_COLOR = { home: "var(--presence-home,#37e69a)", not_home: "var(--presence-away,#ffb347)", zone: "var(--presence-zone,#58b9ff)" };

/** v: the card's view model for one person (see card._model). `medicine` is an optional element shown in its own tab,
 *  which opens first. Returns { update(v), close() }. */
export function openPersonPopup(v, { onClose, onNavigate, themeFrom, medicine } = {}) {
  let tab = medicine ? "med" : "info", last = v;
  const back = document.createElement("div"); back.className = "ppo-back";
  // document.body is outside the themed <home-assistant>, so carry the card's colours over.
  if (themeFrom) {
    try {
      // Theme variables often point at other variables (var(--gray800)), so resolve each through a probe in the card.
      const probe = document.createElement("span"); probe.style.display = "none"; themeFrom.appendChild(probe);
      for (const k of ["--primary-text-color", "--secondary-text-color", "--card-background-color", "--surface-solid", "--presence-home", "--presence-away", "--presence-zone", "--presence-unknown", "--battery-critical", "--battery-low", "--battery-good"]) {
        probe.style.color = ""; probe.style.color = `var(${k})`; const val = probe.style.color && getComputedStyle(probe).color;
        if (val && getComputedStyle(themeFrom).getPropertyValue(k).trim()) back.style.setProperty(k, val);
      }
      back.style.fontFamily = getComputedStyle(themeFrom).fontFamily; probe.remove();
    } catch (e) { /* keep defaults */ }
  }
  const style = document.createElement("style"); style.textContent = CSS;
  const sheet = document.createElement("div"); sheet.className = "ppo"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
  back.append(style, sheet);
  let closed = false;
  const close = () => {
    if (closed) return; closed = true; document.removeEventListener("keydown", key);
    const done = () => { back.remove(); onClose?.(); };
    if (animOn() && back.animate) { back.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: "ease-in" }).onfinish = done; } else done();
  };
  const key = (e) => { if (e.key === "Escape") close(); };
  back.addEventListener("click", (e) => {
    if (e.target === back) return close();
    const b = e.target.closest?.("[data-act]"); if (!b) return;
    const act = b.dataset.act;
    if (act === "close") return close();
    if (act === "tab") { tab = b.dataset.tab; draw(last, false); return; }
    if (act === "more") { back.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: b.dataset.id } })); return; }
    if (act === "nav") { close(); onNavigate?.(b.dataset.path); }
  });
  back.addEventListener("hass-more-info", (e) => {
    const app = document.querySelector("home-assistant"); if (!app || e.target === app) return;
    e.stopPropagation(); app.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: e.detail }));
  });
  document.addEventListener("keydown", key);
  const draw = (m, first) => {
    last = m;
    sheet.style.setProperty("--pc", m.color); sheet.style.setProperty("--bc", m.bColor);
    const segs = m.timeline.map((x) => `<i style="left:${(x.from * 100).toFixed(2)}%;width:${(Math.max(0.004, x.to - x.from) * 100).toFixed(2)}%;background:${x.s === "home" ? STATE_COLOR.home : x.s === "not_home" ? STATE_COLOR.not_home : STATE_COLOR.zone}"></i>`).join("");
    const acts = [
      m.entity ? `<button data-act="more" data-id="${esc(m.entity)}"><ha-icon icon="mdi:map-marker-radius"></ha-icon>Kort</button>` : "",
      m.batteryId ? `<button data-act="more" data-id="${esc(m.batteryId)}"><ha-icon icon="mdi:cellphone"></ha-icon>Telefon</button>` : "",
      m.path ? `<button data-act="nav" data-path="${esc(m.path)}"><ha-icon icon="mdi:account-details"></ha-icon>Personside</button>` : "",
    ].join("");
    sheet.innerHTML = `<button class="x" data-act="close" aria-label="Luk"><ha-icon icon="mdi:close"></ha-icon></button>
      <div class="hd"><span class="pav"${m.pic ? ` style="background-image:url('${esc(m.pic.replaceAll("'", "%27"))}')"` : ""}><i class="rg" style="--ppr:${m.ring}"></i>${m.pic ? "" : esc(m.name[0] || "?")}</span>
      <span class="nm"><b>${esc(m.name)}</b><span class="chip"><i></i>${esc(m.status)}</span><small>${esc([m.placeLine, m.sinceText].filter(Boolean).join(" · "))}</small></span></div>
      ${medicine ? `<div class="tabs" role="tablist">${[["med", "mdi:pill", "Medicin"], ["info", "mdi:account", "Oversigt"]].map(([id, ic, label]) => `<button role="tab" data-act="tab" data-tab="${id}" aria-selected="${tab === id}"><ha-icon icon="${ic}"></ha-icon>${label}</button>`).join("")}</div>` : ""}
      ${tab === "med" ? `<div class="medslot"></div>` : `<div class="stats">
        <div class="st"><span>Hjem om</span><b>${esc(m.kind === "home" ? "Hjemme" : m.travelText || "–")}</b><small>${esc(m.kind === "home" ? "" : m.onWay ? "På vej hjem" : m.dirText)}</small></div>
        <div class="st"><span>Afstand</span><b>${esc(m.kind === "home" ? "0 m" : m.kmText || "–")}</b><small>${esc(m.kind === "home" ? "Hjemme" : "fra hjem")}</small></div>
        <div class="st bt"><span>Batteri</span><b>${m.battery == null ? "–" : `${Math.round(m.battery)} %`}</b><small>${m.charging ? "Lader" : m.battery != null && m.battery < 20 ? "Lavt" : ""}</small></div>
      </div>
      <h4>I dag</h4>
      ${m.timeline.length ? `<div class="tl">${segs}</div><div class="ax"><span>00</span><span>06</span><span>12</span><span>18</span><span>Nu</span></div>` : `<div class="none">${m.historyLoaded ? "Ingen historik i dag" : "Henter historik …"}</div>`}
      ${m.events.length ? `<ul class="ev">${m.events.slice(0, 4).map((x) => `<li><time>${esc(x.time)}</time><span>${esc(x.text)}</span></li>`).join("")}</ul>` : m.historyLoaded && m.timeline.length ? `<div class="none" style="margin-top:8px">Ingen ture i dag</div>` : ""}
      ${acts ? `<div class="acts">${acts}</div>` : ""}`}`;
    // The same element is moved into each redraw, so the chosen day and month survive.
    sheet.querySelector(".medslot")?.appendChild(medicine);
    // The 0-24 axis: the timeline covers midnight→now, so place the hour labels at their true share of the day so far.
    const ax = sheet.querySelector(".ax");
    if (ax) { const n = new Date(), s0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(), span = Math.max(1, n - s0); ax.style.cssText = "position:relative;height:14px"; [...ax.children].forEach((el, i) => { const f = i === 4 ? 1 : Math.min(1, (i * 6 * 36e5) / span); el.style.cssText = `position:absolute;left:${(f * 100).toFixed(1)}%;transform:translateX(${i === 0 ? 0 : i === 4 ? -100 : -50}%)`; if (i > 0 && i < 4 && f > 0.9) el.remove(); }); }
    if (first && animOn()) {
      back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
      sheet.animate([{ opacity: 0, transform: "translateY(14px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: EASE });
      sheet.querySelector(".rg")?.animate([{ "--ppr": 0 }, { "--ppr": m.ring }], { duration: 900, delay: 120, easing: EASE });
      sheet.querySelectorAll(".tl i").forEach((el, i) => el.animate([{ transform: "scaleX(0)", transformOrigin: "left" }, { transform: "none", transformOrigin: "left" }], { duration: 700, delay: 160 + i * 40, easing: EASE, fill: "backwards" }));
      sheet.querySelectorAll(".st b").forEach((b, i) => countText(b, { delay: 140 + i * 60 }));
    }
  };
  draw(v, true);
  document.body.appendChild(back);
  sheet.querySelector(".x")?.focus?.({ preventScroll: true });
  return { update: (m) => { if (!closed) draw(m, false); }, close, el: back };
}
