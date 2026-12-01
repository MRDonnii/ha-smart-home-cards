// The top of the two price pages, built like the Energi tabs' hero: the figure on the left, the ring on the right, key
// figures inside the same card (Claude AI, 2026-12-01; user: "også ind under pris … bygges lige så lækkert").
// Goes after the card's own style. --xa is the card's main colour.
export const PRICE_HERO_STYLE = `
.hero,.panel{border-radius:20px}
.hero,.eo .hero,.gs .hero{display:grid;grid-template-columns:minmax(0,1fr);justify-items:stretch;text-align:left;gap:18px;padding:20px;background:linear-gradient(160deg,color-mix(in srgb,var(--xa) 14%,transparent),color-mix(in srgb,var(--primary-text-color) 4%,transparent) 45%,rgba(51,140,237,.12)),var(--s)}
.xtop{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:center;min-width:0}.xeye{display:flex;flex-wrap:wrap;align-items:center;gap:10px;font-size:17px;font-weight:850}
.xpill{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:750;padding:4px 10px;border-radius:999px;border:1px solid color-mix(in srgb,var(--xa) 65%,transparent);background:color-mix(in srgb,var(--primary-text-color) 6%,transparent)}.xpill i{width:8px;height:8px;border-radius:50%;background:var(--xa)}
.xmega{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;margin-top:10px}.xmega b{font-size:clamp(42px,10.5vw,62px);line-height:1;font-weight:850;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.xmega span{font-size:19px;font-weight:750;color:var(--secondary-text-color)}
.xsub{margin-top:6px;font-size:13px;line-height:1.4;color:var(--secondary-text-color)}.xmeta{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:12px}.xmeta small{display:block;font-size:11.5px;color:var(--secondary-text-color)}.xmeta b{font-size:15px;font-variant-numeric:tabular-nums}
.xstats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.xstat{min-width:0;padding:12px 14px;border-radius:15px;background:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);border:1px solid var(--l)}.xstat.ok{border-color:color-mix(in srgb,var(--ok) 65%,transparent)}.xstat.bad{border-color:color-mix(in srgb,var(--bad) 65%,transparent)}
.xstat small{display:block;font-size:12px;color:var(--secondary-text-color)}.xstat b{display:block;margin:3px 0 2px;font-size:21px;font-weight:850;line-height:1.2;font-variant-numeric:tabular-nums}.xstat em{display:block;font-style:normal;font-size:12px;line-height:1.35;color:var(--secondary-text-color)}
.ring .arc{filter:none!important}.hero .fl{margin:0}
.head h3{font-size:17px;font-weight:850}
@media(max-width:720px){.hero,.eo .hero,.gs .hero{grid-template-columns:minmax(0,1fr);justify-items:stretch;text-align:left;padding:16px}.xstats{grid-template-columns:repeat(2,minmax(0,1fr))}.hero .ring{width:132px;height:132px}.duel{grid-template-columns:repeat(2,minmax(0,1fr))!important}.duel>.vs{display:none}.dt b{font-size:22px!important}.scen{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:8px}}
@media(max-width:470px){.hero .ring{width:112px;height:112px}.ring-in b{font-size:22px!important}.ring-in small{font-size:9px!important;max-width:78px!important}.hero .wire em{display:none}.xstat{padding:10px}.xstat b{font-size:18px}.scen,.duel{grid-template-columns:minmax(0,1fr)!important}}
`;
