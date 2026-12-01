// The top of the robot and pool cards in layout "premium", built like the energy pages' hero: the state in large type on the left,
// the battery as a ring on the right and the key figures below (Claude AI, 2026-12-02).
// The card sets --ra (main colour), --rok, --rwarn and --rbad on its host.
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Battery ring. Without a number it shows the icon only. */
export function batteryRing(pct, { charging = false, icon = "mdi:battery-unknown" } = {}) {
  const has = Number.isFinite(pct);
  const p = has ? Math.max(0, Math.min(100, pct)) : 0;
  const tone = !has ? "none" : p < 20 ? "bad" : p < 40 ? "warn" : "ok";
  return `<div class="rh-ring ${tone}" style="--p:${p}" role="img" aria-label="${has ? `Batteri ${Math.round(p)} %` : "Batteri ukendt"}"><div>${
    has ? `<b>${Math.round(p)}<em>%</em></b><small>${charging ? "Lader" : "Batteri"}</small>` : `<ha-icon icon="${esc(icon)}"></ha-icon>`}</div></div>`;
}

/** Any value as a ring: pct fills it, the text stands inside. */
export function valueRing(pct, value, small, tone = "ok") {
  const p = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
  return `<div class="rh-ring ${tone}" style="--p:${p}" role="img" aria-label="${esc(value)} ${esc(small)}"><div><b>${esc(value)}</b><small>${esc(small)}</small></div></div>`;
}

/** Wear as rows with a bar. rows: [{name, icon, pct, text, button}] */
export function wearRows(rows) {
  return `<div class="rw">${rows.map((r) => {
    const p = Math.max(0, Math.min(100, r.pct));
    const tone = p <= 10 ? "bad" : p <= 25 ? "warn" : "ok";
    return `<div class="rw-row ${tone}"><ha-icon icon="${esc(r.icon)}"></ha-icon><div class="rw-mid"><div class="rw-l"><b>${esc(r.name)}</b><span>${esc(r.text)}</span></div><div class="rw-bar"><i style="width:${p}%"></i></div></div>${r.button || ""}</div>`;
  }).join("")}</div>`;
}

/** @param {{eyebrow:string,icon:string,tone:string,pill?:string,big:string,sub?:string,ring:string,stats?:Array<[string,string,string?,string?]>}} o stats: [label, value, note, tone] */
export function robotHero(o) {
  const stats = (o.stats || []).filter((s) => s && s[1]);
  return `<div class="rh ${o.tone}"><div class="rh-top"><div class="rh-txt"><div class="rh-eye"><ha-icon icon="${esc(o.icon)}"></ha-icon><span>${esc(o.eyebrow)}</span>${
    o.pill ? `<em class="rh-pill"><i></i>${esc(o.pill)}</em>` : ""}</div><div class="rh-big">${esc(o.big)}</div>${o.sub ? `<div class="rh-sub">${esc(o.sub)}</div>` : ""}</div>${o.ring}</div>${
    stats.length ? `<div class="rh-stats n${stats.length}">${stats.map(([l, v, n, t]) => `<div class="rh-stat ${t || ""}"><small>${esc(l)}</small><b>${esc(v)}</b>${n ? `<em>${esc(n)}</em>` : ""}</div>`).join("")}</div>` : ""}</div>`;
}

export const ROBOT_HERO_STYLE = `
.rh{--rt:var(--ra);display:grid;gap:16px;padding:20px;border-radius:20px;border:1px solid color-mix(in srgb,var(--rt) 28%,var(--divider-color,rgba(255,255,255,.12)));background:linear-gradient(160deg,color-mix(in srgb,var(--rt) 16%,transparent),color-mix(in srgb,var(--primary-text-color) 4%,transparent) 48%,color-mix(in srgb,var(--ra) 10%,transparent))}
.rh.ok{--rt:var(--rok)}.rh.warn{--rt:var(--rwarn)}.rh.bad{--rt:var(--rbad)}.rh.rest{--rt:var(--secondary-text-color)}
.rh-top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:center}.rh-txt{min-width:0}
.rh-eye{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;font-size:17px;font-weight:850}.rh-eye ha-icon{--mdc-icon-size:22px;color:var(--rt)}
.rh-pill{display:inline-flex;align-items:center;gap:7px;padding:4px 10px;border-radius:999px;border:1px solid color-mix(in srgb,var(--rt) 60%,transparent);background:color-mix(in srgb,var(--primary-text-color) 6%,transparent);font-style:normal;font-size:12px;font-weight:750}.rh-pill i{width:8px;height:8px;border-radius:50%;background:var(--rt)}
.rh-big{margin-top:10px;font-size:clamp(28px,7cqw,44px);line-height:1.08;font-weight:850;letter-spacing:-.02em;overflow-wrap:anywhere}
.rh-sub{margin-top:6px;font-size:14px;line-height:1.4;color:var(--secondary-text-color)}
.rh-ring{--rc:var(--rok);flex:none;width:118px;height:118px;padding:9px;border-radius:50%;background:conic-gradient(var(--rc) calc(var(--p)*1%),color-mix(in srgb,var(--primary-text-color) 10%,transparent) 0)}
.rh-ring.warn{--rc:var(--rwarn)}.rh-ring.bad{--rc:var(--rbad)}
.rh-ring>div{display:grid;place-content:center;justify-items:center;width:100%;height:100%;border-radius:50%;text-align:center;background:var(--card-background-color,#141b24)}
.rh-ring b{font-size:32px;font-weight:850;line-height:1;font-variant-numeric:tabular-nums}.rh-ring b em{font-style:normal;font-size:15px;margin-left:2px}.rh-ring small{margin-top:4px;font-size:12px;color:var(--secondary-text-color)}.rh-ring ha-icon{--mdc-icon-size:46px;color:var(--secondary-text-color)}
.rh-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}
@container(min-width:480px){.rh-stats.n3{grid-template-columns:repeat(3,minmax(0,1fr))}}
.rh-stat{min-width:0;padding:12px 14px;border-radius:15px;background:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);border:1px solid var(--divider-color,rgba(255,255,255,.12))}
.rh-stat.ok{border-color:color-mix(in srgb,var(--rok) 60%,transparent)}.rh-stat.warn{border-color:color-mix(in srgb,var(--rwarn) 65%,transparent)}.rh-stat.bad{border-color:color-mix(in srgb,var(--rbad) 65%,transparent)}
.rh-stat small{display:block;font-size:12px;color:var(--secondary-text-color)}.rh-stat b{display:block;margin:3px 0 1px;font-size:18px;font-weight:800;line-height:1.2;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.rh-stat em{display:block;font-style:normal;font-size:12px;color:var(--secondary-text-color)}
.rw{display:grid;gap:4px}.rw-row{--rt:var(--rok);display:flex;align-items:center;gap:14px;padding:10px 0;border-top:1px solid var(--divider-color,rgba(255,255,255,.1))}.rw-row:first-child{border-top:0}.rw-row.warn{--rt:var(--rwarn)}.rw-row.bad{--rt:var(--rbad)}.rw-row>ha-icon{flex:none;--mdc-icon-size:24px;color:var(--rt)}.rw-mid{flex:1;min-width:0}
.rw-l{display:flex;justify-content:space-between;gap:10px;font-size:14px}.rw-l b{font-weight:700}.rw-l span{color:var(--secondary-text-color);font-size:13px;white-space:nowrap;font-variant-numeric:tabular-nums}.rw-bar{height:8px;margin-top:7px;border-radius:8px;overflow:hidden;background:color-mix(in srgb,var(--primary-text-color) 10%,transparent)}.rw-bar i{display:block;height:100%;border-radius:8px;background:var(--rt)}
@media(max-width:470px){.rh{padding:16px}.rh-ring{width:96px;height:96px;padding:8px}.rh-ring b{font-size:26px}.rh-ring small{font-size:11px}.rh-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
