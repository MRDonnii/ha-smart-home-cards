/* TH elpris – Strømligning med 24 t / 48 t / 7 dage, linje/søjler, prissammensætning, billigste vindue og bilens ladeplan
 * type: custom:th-electricity-price-card
 * style: new | classic  – nyt kort eller det klassiske (custom:ha-electricity-price-card), valgt i kortets opsætning
 * style_entity (eller switch_entity): input_boolean der vælger mellem dette kort (til) og det klassiske kort (fra)
 * classic: konfiguration til custom:ha-electricity-price-card
 * days: false  – uden dagsgennemsnit i bunden (de vises aldrig på mobil)
 * advice: false  – prisbadget kan ikke trykkes. Ellers åbner et tryk på badget en popup med anbefalinger: hvornår vaskemaskine, tørretumbler, opvasker, bil og huset i det hele taget bør køre ud fra de kommende priser
 * advice: { devices: [{ name, icon: wash|dry|dish|car|bolt|heat, entity, running, kwh, minutes, hours: [fra, til] }] }  – egne enheder i stedet for standardlisten.
 *   entity = sensor med attributterne kwh_pr_koersel og varighed_min (som HA WashData-prisfølerne), running = binary_sensor, hours = tidsrum som hele kørslen skal ligge inden for
 * levels: { cheap, dear, very_dear, extreme }  – faste prisniveauer i kr/kWh (tal eller entity, fx input_number): billig under cheap, dyrt fra dear,
 *   meget dyrt fra very_dear, ekstremt dyrt fra extreme. Standard 1.50 / 3.00 / 3.75 / 5.00. Se README.md i kortets mappe.
 * charge: { plan, mode, cost, energy, cable, tracker, charger_mode, soc, target, name }  – vises kun når ladeplanen er aktiv og bilen er sat i laderen derhjemme
 * planned: true  – planlagte store forbrugere i grafen: bilens ladeplan (charge.plan) som et svagt bånd med et lille ikon, også før bilen er sat til
 *   (så er den svagere). planned: [{ entity, name, icon: car|bolt|wash|dry|dish|heat }]  – andre rigtige planer med attributten blocks ([{start, end}]); bilen kommer med, når charge.plan er sat
 * next_cheap: true  – en linje over grafen: "Næste billige periode kl. 02–05" (næste sammenhængende stykke på mindst en time i det billigste prisniveau de næste 24 timer)
 * Bruger temaets variabler: --dashboard-accent/success/warning/danger, --dashboard-left-accent-width, --dashboard-card-highlight m.fl.
 */
import { isNewLook, lookFormSchema, LOOK_LABELS } from '../../shared/look.js';
import { smilPause } from '../../shared/smil-pause.js';
import { levelName as psName, levelNames, levelColors } from '../shared/power-save.js';

const TEP_VER = '1.21.0';
const LEVEL_NAME = ['Billig', 'Normal pris', 'Dyrt', 'Meget dyrt', 'Ekstremt dyrt'], LEVEL_COL = ['var(--good)', 'var(--warn)', 'var(--bad)', 'var(--bad)', 'var(--xbad,#ff4d8d)'];

const tn = (v, d = 2) => (Number.isFinite(v) ? v : 0).toLocaleString('da-DK', { minimumFractionDigits: d, maximumFractionDigits: d });
const tt = d => `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
/** Level parts of a sparetilstand plan (attribute perioder[].niveauer) → [{ t, e, n }] in ms; [] when there are none. */
export function planLevels(perioder) {
  if (!Array.isArray(perioder)) return [];
  const out = [];
  for (const p of perioder) for (const x of Array.isArray(p?.niveauer) ? p.niveauer : []) {
    const t = Date.parse(x?.start), e = Date.parse(x?.slut);
    if (Number.isFinite(t) && Number.isFinite(e) && e > t && x.niveau) out.push({ t, e, n: String(x.niveau) });
  }
  return out.sort((a, b) => a.t - b.t);
}
/** One run [a, z) cut into level pieces; parts without a level keep n = null (the plan's own colour). */
export function runPieces(a, z, lv) {
  const out = []; let c = a;
  for (const x of lv || []) { if (x.e <= c || x.t >= z) continue; if (x.t > c) out.push({ t: c, e: x.t, n: null }); const e = Math.min(x.e, z); out.push({ t: Math.max(x.t, c), e, n: x.n }); c = e; if (c >= z) break; }
  if (c < z) out.push({ t: c, e: z, n: null });
  return out;
}
const TI = {
  bolt: '<path d="M13 2.5 5.5 13.5H11L9.8 21.5 18.5 9.5H13l1-7Z"/>', line: '<path d="M3 17l5-6 4 3 6-8 3 3"/>', bars: '<path d="M5 20v-7M10 20V8M15 20v-5M20 20V5"/>',
  car: '<path d="M5 16.5V12l2-5.2A2 2 0 0 1 8.9 5.5h6.2a2 2 0 0 1 1.9 1.3l2 5.2v4.5"/><path d="M3.5 16.5h17v2.5a1 1 0 0 1-1 1H18a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1Z"/><path d="M5 12h14M7.5 14.5h1M15.5 14.5h1"/>',
  plug: '<path d="M8 3v5M16 3v5M6 8h12v3a6 6 0 0 1-12 0Z"/><path d="M12 17v4"/>',
  wash: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><circle cx="12" cy="13.5" r="4.3"/><path d="M7.5 6.5h2M13 6.5h3.5"/>',
  dry: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><circle cx="12" cy="13.5" r="4.3"/><path d="M9.7 13.8c.8-1.4 1.6-1.4 2.3 0s1.6 1.4 2.3 0"/><path d="M7.5 6.5h2M13 6.5h3.5"/>',
  dish: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M4 8h16M7.5 5.5h.01M10.5 5.5h.01"/><circle cx="12" cy="14.5" r="3.4"/>',
  heat: '<path d="M12 3.5c1 3-3.5 4.6-3.5 9a3.5 3.5 0 0 0 7 0c0-1.7-.7-2.7-1.4-3.7-.3 1-.9 1.6-1.6 1.7.5-2.5-.1-5-.5-7Z"/><path d="M8 20.5h8"/>',
  tip: '<path d="M12 3.5a6 6 0 0 0-3.5 10.9c.7.6 1 1.3 1 2.1h5c0-.8.3-1.5 1-2.1A6 6 0 0 0 12 3.5Z"/><path d="M9.8 19.5h4.4M10.6 21.5h2.8"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', chev: '<path d="M6.5 9.5l5.5 5.5 5.5-5.5"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  leaf: '<path d="M5 19c0-8 5-13.5 14.5-14.5C18.5 14 13 19 5 19Z"/><path d="M5 19c3-4 6-7 9.5-9"/>',
  peak: '<path d="M12 3.5 21 19.5H3Z"/><path d="M12 10v4.5M12 17.2v.01"/>', leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19c3-5 6-7.5 10-9"/>',
};
const ti = (k, s = 16, sw = 1.7) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none" aria-hidden="true">${TI[k] || ''}</svg>`;
const tm = m => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)} t${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
// Standardenhederne i anbefalingerne: vises kun når deres pris-/kørselsføler eller running-sensor findes i HA. entity = sensor med kwh_pr_koersel og varighed_min som attributter.
const TEP_DEV = [
  { name: 'Vaskemaskine', icon: 'wash', entity: 'sensor.vaskemaskine_estimeret_pris', running: 'binary_sensor.washing_machine_running', kwh: 1, minutes: 130, hours: [6, 23] },
  { name: 'Tørretumbler', icon: 'dry', entity: 'sensor.torretumbler_estimeret_pris', running: 'binary_sensor.torrertrumler_running', kwh: 2, minutes: 125, hours: [7, 22] },
  { name: 'Opvaskemaskine', icon: 'dish', entity: 'sensor.opvaskemaskine_estimeret_pris', running: 'binary_sensor.opvaskemaskine_running', kwh: 1.3, minutes: 160 },
];

const TEP_CSS = `
:host{display:block;--acc:var(--dashboard-accent,#e8c37e);--good:var(--dashboard-success,#6be3a8);--warn:var(--dashboard-warning,#e8c37e);--bad:var(--dashboard-danger,#ff9e7a);
  --ev:var(--dashboard-ev,#b7a4ff);--ink:var(--primary-text-color,#f4f1ea);--mut:var(--secondary-text-color,rgba(244,241,234,.58));--hair:var(--dashboard-border-neutral,rgba(127,145,165,.18));
  color:var(--ink);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
:host([fill]){height:100%}
*{box-sizing:border-box}button{font:inherit;color:inherit}
/* Rammen er et rigtigt ha-card, så baggrund, kant, skygge og hover er temaets – ens med alle de andre kort (Claude AI, 2026-10-12) */
.c{position:relative;overflow:hidden;isolation:isolate;display:flex;flex-direction:column;height:100%;padding:14px 16px 12px;
  border-left:calc(var(--dashboard-left-accent-width,0) * 4px) solid var(--acc)}
@keyframes gl{50%{transform:translate(-24px,18px) scale(1.08)}}
@keyframes tin{from{opacity:0;transform:translateY(12px)}}
.hd{display:flex;align-items:center;gap:10px}
.ic{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;color:var(--acc);background:color-mix(in srgb,var(--acc) 14%,transparent);flex:none}
.ic svg{animation:zap 4s ease-in-out infinite}@keyframes zap{0%,86%,100%{opacity:1}88%,92%{opacity:.35}}
.ttl b{display:block;font-size:17px;font-weight:700;letter-spacing:-.01em;line-height:1.1}.ttl small{display:flex;align-items:center;gap:6px;font-size:10.5px;color:var(--mut);margin-top:2px}
.ttl small i{width:6px;height:6px;border-radius:50%;background:var(--good);box-shadow:0 0 8px var(--good);animation:bl 2s infinite}.ttl small.off i{background:var(--mut);box-shadow:none;animation:none}
@keyframes bl{50%{opacity:.35}}
.sp{flex:1}
.seg{display:inline-flex;gap:2px;padding:3px;border-radius:12px;background:color-mix(in srgb,var(--ink) 5%,transparent);box-shadow:inset 0 0 0 1px var(--hair);flex:none}
.seg button{appearance:none;border:0;cursor:pointer;position:relative;display:grid;place-items:center;min-width:34px;padding:6px 10px;border-radius:9px;background:transparent;color:var(--mut);font-size:12px;font-weight:700;transition:transform .25s cubic-bezier(.2,1.4,.4,1),background .3s,box-shadow .3s,color .3s}
.seg button:active{transform:scale(.9);transition-duration:.08s}
.seg button:hover{color:var(--ink)}
/* Navbarens look på den aktive knap (Claude AI, 2026-10-13): glas i temaets lux-accent, lysende streg og et tyggegummi-squash når den vælges */
.seg button.on{background:linear-gradient(180deg,color-mix(in srgb,var(--lux-accent,var(--dashboard-accent,#e8c37e)) 28%,transparent),color-mix(in srgb,var(--lux-accent,var(--dashboard-accent,#e8c37e)) 7%,transparent));color:color-mix(in srgb,var(--lux-accent,var(--dashboard-accent,#e8c37e)) 70%,#fff);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--lux-accent,var(--dashboard-accent,#e8c37e)) 45%,transparent),inset 0 1px 0 rgba(255,255,255,.12),0 8px 24px -8px color-mix(in srgb,var(--lux-accent,var(--dashboard-accent,#e8c37e)) 60%,transparent);animation:luxGum .7s ease-out}
.seg button.on::after{content:"";position:absolute;left:50%;bottom:2px;width:14px;height:2px;border-radius:2px;transform:translateX(-50%);background:var(--lux-accent,var(--dashboard-accent,#e8c37e));box-shadow:0 0 10px var(--lux-accent,var(--dashboard-accent,#e8c37e));pointer-events:none}
@keyframes luxGum{0%{transform:none}25%{transform:scale(1.12,.86)}50%{transform:scale(.93,1.08)}70%{transform:scale(1.04,.97)}100%{transform:none}}
.seg button.on svg{color:color-mix(in srgb,var(--lux-accent,var(--dashboard-accent,#e8c37e)) 80%,#fff);filter:drop-shadow(0 0 6px color-mix(in srgb,var(--lux-accent,var(--dashboard-accent,#e8c37e)) 60%,transparent))}
.pt{container:tep-pt/inline-size;display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:'chip . ctl' 'big comp comp';gap:6px 20px;align-items:end}
.pt .chip{grid-area:chip;justify-self:start;align-self:center}.pt .ctl{grid-area:ctl;display:flex;gap:6px;align-self:start}.pt .big{grid-area:big}.pt .comp{grid-area:comp}
.lv{display:inline-block;width:7px;height:7px;border-radius:50%;margin-left:8px;vertical-align:.55em;background:var(--good);box-shadow:0 0 8px var(--good);animation:bl 2s infinite}.lv.off{background:var(--mut);box-shadow:none;animation:none}
.chip{appearance:none;border:0;cursor:pointer;min-width:0;display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:99px;font-size:11.5px;font-weight:700;color:var(--c);background:color-mix(in srgb,var(--c) 14%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 28%,transparent);transition:background .2s,box-shadow .2s}
.chip i{width:6px;height:6px;border-radius:50%;background:currentColor;animation:bl 1.6s infinite;flex:none}
.chip .ct{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.chip .ct .s{display:none}
@container tep-pt (max-width:430px){.chip .ct .l{display:none}.chip .ct .s{display:inline}}.chip .chv{opacity:.75;transition:transform .25s}
.chip:hover,.chip.open{background:color-mix(in srgb,var(--c) 22%,transparent)}.chip.open .chv{transform:rotate(180deg)}
.chip:focus-visible{outline:2px solid var(--c);outline-offset:2px}.chip.nb{cursor:default;pointer-events:none}.chip.nb .chv{display:none}
.big{font-size:40px;font-weight:300;letter-spacing:-.045em;line-height:1;white-space:nowrap}.big small{font-size:14px;font-weight:600;letter-spacing:0;color:var(--mut);margin-left:5px}
.comp{min-width:0;margin-bottom:4px}
.comp .bar{display:flex;height:7px;border-radius:7px;overflow:hidden;gap:2px}
/* Tarif-bjælken står stille – den voksede ind igen ved hver ændring og så ud som et hop (Claude AI, 2026-10-12) */
.comp .bar b{display:block;height:100%;min-width:4px;border-radius:2px;transition:width .6s ease}
@keyframes grow{from{transform:scaleX(0)}}
.comp .lg{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:7px;font-size:11px;color:var(--mut)}
.comp .lg span{display:inline-flex;align-items:center;gap:5px}.comp .lg i{width:8px;height:8px;border-radius:2.5px;flex:none}
/* ladeplan */
.ev{display:none;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:center;margin-top:12px;padding:10px 12px;border-radius:15px;
  background:linear-gradient(100deg,color-mix(in srgb,var(--ev) 16%,transparent),color-mix(in srgb,var(--ev) 4%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ev) 32%,transparent);animation:tin .7s cubic-bezier(.16,1,.3,1) both}
.ev.on{display:grid}
.ev .hold{grid-column:1/-1;margin-top:-4px}
.hold{display:flex;align-items:center;gap:10px;min-width:0;font-size:11px;color:var(--mut)}.hold>span{flex:1;min-width:0}.hold b{color:var(--ink);font-weight:700}
.hold.on>span{color:color-mix(in srgb,var(--warn) 78%,var(--ink))}.hold.on b{color:var(--warn)}
.any{flex:none;font:inherit;font-size:11.5px;font-weight:800;padding:6px 12px;border-radius:99px;border:0;cursor:pointer;color:#141018;background:var(--ev);box-shadow:0 0 14px -4px var(--ev)}
.any.wait{background:color-mix(in srgb,var(--warn) 85%,#fff);box-shadow:0 0 14px -4px var(--warn)}
.any.armed{background:var(--warn);box-shadow:0 0 0 2px color-mix(in srgb,var(--warn) 45%,transparent)}
.adv .ar .hold{grid-column:1/-1;padding-top:6px;border-top:1px solid var(--hair)}
.pc .chg.x{--ev:var(--bad)}
.pc .chg.lbl::after{display:none}
.pc .band.hot{pointer-events:none;border-radius:0;background:linear-gradient(to top,color-mix(in srgb,var(--bad) 16%,transparent),transparent 55%);box-shadow:none}
.pc .band.hot span{display:inline-flex;align-items:center;gap:3px;font-size:9px;letter-spacing:.08em;padding:1px 6px;border-radius:99px;color:#fff;background:color-mix(in srgb,var(--bad) 75%,rgba(10,12,18,.6));box-shadow:0 0 12px -2px var(--bad);animation:hotp 1.4s ease-in-out infinite}
@keyframes hotp{50%{box-shadow:0 0 18px 1px var(--bad);transform:translateX(-50%) scale(1.06)}}
.pc .band.hot.xt span{background:color-mix(in srgb,var(--xbad,#ff4d8d) 80%,rgba(10,12,18,.6));box-shadow:0 0 14px -2px var(--xbad,#ff4d8d)}
@media (prefers-reduced-motion:reduce){.pc .band.hot span{animation:none}}
.pc .band.cheaper{pointer-events:none;border-radius:0;background:linear-gradient(to top,color-mix(in srgb,var(--good) 20%,transparent),transparent 60%);box-shadow:none}
.pc .band.cheaper::after{content:"";position:absolute;left:8%;right:8%;bottom:0;height:3px;border-radius:3px;background:var(--good);box-shadow:0 0 10px 1px color-mix(in srgb,var(--good) 55%,transparent);opacity:.85}
.pc .band.cheaper span{font-size:9px;letter-spacing:.06em;padding:1px 6px;border-radius:99px;background:color-mix(in srgb,var(--good) 14%,rgba(10,12,18,.6))}
.ev .car{position:relative;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;color:var(--ev);background:color-mix(in srgb,var(--ev) 16%,transparent)}
.ev .car em{position:absolute;right:-4px;top:-4px;width:18px;height:18px;border-radius:50%;display:grid;place-items:center;background:var(--ev);color:#141018;animation:pz 2s ease-in-out infinite}
@keyframes pz{50%{transform:scale(1.15);box-shadow:0 0 14px var(--ev)}}
.ev .t{font-size:13px;font-weight:700}.ev .t span{font-weight:500;color:var(--mut)}
.ev .soc{position:relative;height:6px;border-radius:6px;background:color-mix(in srgb,var(--ink) 8%,transparent);margin-top:7px;overflow:hidden}
.ev .soc i{position:absolute;left:0;top:0;bottom:0;border-radius:6px;background:var(--ev);opacity:.9}
.ev .soc u{position:absolute;top:0;bottom:0;border-radius:6px;background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--ev) 55%,transparent) 0 6px,transparent 6px 10px);animation:fl 1.2s linear infinite;text-decoration:none}
@keyframes fl{to{background-position:10px 0}}
.ev .m{display:flex;gap:16px;flex-wrap:wrap;justify-content:flex-end;text-align:right}
.ev .m div{font-size:10px;color:var(--mut);white-space:nowrap}.ev .m b{display:block;font-size:14px;font-weight:600;color:var(--ink)}.ev .m b.g{color:var(--good)}
/* graf */
.pc{position:relative;flex:1;min-height:90px;margin-top:10px}
/* Bundstriben under grafen (--gb) = kortets sidemargen; dagsnavnet står midt i den, og uden dagsfirkanter er striben kortets bundmargen (Claude AI, 2026-10-12) */
/* På mobil vokser grafen ned til navbaren med forsidens --front-mobile-fill, som det klassiske kort */
.pc{--gb:16px;min-height:max(60px,calc(90px + var(--front-mobile-fill,0px)))}.pc>svg{position:absolute;inset:0 0 var(--gb) 0;width:100%;height:calc(100% - var(--gb));overflow:visible}
.pc .dl{position:absolute;bottom:calc((var(--gb) - 10px) / 2);line-height:10px;font-size:10px;color:var(--mut);transform:translateX(4px);white-space:nowrap;text-transform:capitalize}
.pc .now{position:absolute;top:0;bottom:var(--gb);width:1px;background:color-mix(in srgb,var(--ink) 40%,transparent)}
.pc .nd{position:absolute;width:10px;height:10px;border-radius:50%;background:var(--ink);transform:translate(-50%,-50%);animation:pu 2s infinite}
@keyframes pu{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--acc) 60%,transparent)}70%{box-shadow:0 0 0 11px transparent}}
.pc .band{position:absolute;top:0;bottom:var(--gb);border-radius:10px;background:color-mix(in srgb,var(--good) 9%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--good) 35%,transparent)}
.pc .band span{position:absolute;top:4px;left:50%;transform:translateX(-50%);font-size:9.5px;font-weight:800;letter-spacing:.14em;color:var(--good);white-space:nowrap}
/* Ladetiden som et blødt, flydende lilla skær (Claude AI, 2026-10-13; brugeren: "noget flydende rart for øjnene") */
/* next_cheap + planned (Claude AI, 2026-12-02): en rolig linje over grafen og svage bånd for planlagte forbrugere – ingen animation */
.nx{display:none;align-items:center;gap:5px 16px;flex-wrap:wrap;margin-top:10px;font-size:11px;line-height:14px;color:var(--mut);min-width:0}
.nx.on{display:flex}
.nx>span{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:100%;white-space:nowrap}.nx>span>span{overflow:hidden;text-overflow:ellipsis}.nx svg{flex:none}
.nx .nc svg{color:var(--c)}.nx .nc>span{color:var(--ink);font-weight:600}.nx .nc b{font-weight:700;color:var(--c);font-variant-numeric:tabular-nums}
.nx .pl svg{color:var(--ev)}.nx .pl b{font-weight:700}.nx .pl.wait svg{opacity:.55}.nx .pl.wait{opacity:.8;border-style:dashed}
.pc .pln{position:absolute;z-index:1;top:0;bottom:var(--gb);pointer-events:none;background:linear-gradient(to top,color-mix(in srgb,var(--ev) 22%,transparent),transparent 28%)}
.pc .pln::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:3px;border-radius:3px;background:var(--ev);box-shadow:0 0 8px color-mix(in srgb,var(--ev) 60%,transparent)}
.pc .pln.wait{background:linear-gradient(to top,color-mix(in srgb,var(--ev) 14%,transparent),transparent 22%)}
.pc .pln.wait::after{background:repeating-linear-gradient(90deg,var(--ev) 0 5px,transparent 5px 8px);box-shadow:none}
.pc .pln span{position:absolute;bottom:-8px;left:50%;transform:translateX(-50%);display:grid;place-items:center;width:16px;height:16px;border-radius:50%;color:var(--ev);background:color-mix(in srgb,var(--ev) 22%,var(--surface,#0e1218));box-shadow:0 0 0 1.5px color-mix(in srgb,var(--ev) 70%,transparent),0 2px 6px rgba(0,0,0,.4)}
.pc .pln span svg{width:10px;height:10px}
.pc .pln.pslv::after{border-radius:0;background:var(--lvc);box-shadow:0 0 8px color-mix(in srgb,var(--lvc) 60%,transparent)}
.nx .plv{display:inline-flex;flex:none;gap:1px;width:38px;height:6px;border-radius:3px;overflow:hidden}.nx .plv i{display:block;min-width:2px}
.pc .tip em.pt2{color:var(--ev)}
.pc .chg{position:absolute;top:0;bottom:var(--gb);pointer-events:none}
.pc .chg::after{content:"";position:absolute;left:12%;right:12%;bottom:0;height:3px;border-radius:3px;background:var(--ev);box-shadow:0 0 10px 1px color-mix(in srgb,var(--ev) 60%,transparent);opacity:.8}
.pc .chg span{position:absolute;top:4px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:3px;padding:2px 6px;border-radius:99px;font-size:9px;font-weight:800;letter-spacing:.06em;color:var(--ev);background:color-mix(in srgb,var(--ev) 16%,rgba(10,12,18,.6));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ev) 40%,transparent);backdrop-filter:blur(4px);white-space:nowrap}
/* Planmærker ovenpå søjlerne (Claude AI, 2026-12-03; bruger: "Det skal jo næsten ligge ovenpå og have en farve, som passer, så det kan ses på alle grafer"):
   alle bånd, linjer og ikoner ligger over søjlerne; ikonet har fuld planfarve med lys ring og mørk kant, så det kan ses på røde, blå og grønne søjler i både mørkt og lyst tema */
.pc .pln,.pc .chg,.pc .band{z-index:3}
.pc .pln::after{height:4px;bottom:0;box-shadow:0 0 0 1px rgba(10,12,18,.55),0 0 8px color-mix(in srgb,var(--ev) 60%,transparent)}
.pc .pln.pslv::after{box-shadow:0 0 0 1px rgba(10,12,18,.55),0 0 8px color-mix(in srgb,var(--lvc) 60%,transparent)}
.pc .chg::after{height:4px;opacity:1;box-shadow:0 0 0 1px rgba(10,12,18,.55),0 0 10px 1px color-mix(in srgb,var(--ev) 60%,transparent)}
.pc .band.cheaper::after{height:4px;box-shadow:0 0 0 1px rgba(10,12,18,.55),0 0 10px 1px color-mix(in srgb,var(--good) 55%,transparent)}
.pc .pln span{bottom:5px;width:19px;height:19px;color:#10131a;background:var(--ev);box-shadow:0 0 0 2px rgba(255,255,255,.92),0 0 0 3px rgba(10,12,18,.55),0 2px 8px rgba(0,0,0,.5)}
.pc .pln.pslv span{background:var(--lvc,var(--ev))}
.pc .pln span svg{width:11px;height:11px}
.pc .plm{position:absolute;z-index:4;bottom:5px;transform:translateX(-50%);pointer-events:none;transition:left 1.2s linear,opacity .6s;width:19px;height:19px}
.pc .plm span{display:grid;place-items:center;width:19px;height:19px;border-radius:50%;color:#10131a;background:var(--lvc,var(--ev));box-shadow:0 0 0 2px rgba(255,255,255,.92),0 0 0 3px rgba(10,12,18,.55),0 2px 8px rgba(0,0,0,.5)}
.pc .plm span svg{width:11px;height:11px}
.pc .plpast{position:absolute;z-index:3;bottom:0;height:4px;pointer-events:none;background:color-mix(in srgb,var(--surface,#0e1218) 45%,transparent);transition:width 1.2s linear}
.pc .chg span{color:#fff;background:color-mix(in srgb,var(--ev) 55%,rgba(10,12,18,.85));box-shadow:0 0 0 1px rgba(255,255,255,.55),0 2px 8px rgba(0,0,0,.45)}
.pc .band.cheaper span{color:#fff;background:color-mix(in srgb,var(--good) 45%,rgba(10,12,18,.85));box-shadow:0 0 0 1px rgba(255,255,255,.55),0 2px 8px rgba(0,0,0,.45)}
.pc .tip{position:absolute;top:0;padding:7px 10px;border-radius:11px;background:var(--surface,rgba(14,16,24,.95));box-shadow:0 10px 30px -8px rgba(0,0,0,.6),inset 0 0 0 1px var(--hair);font-size:11px;color:var(--mut);white-space:nowrap;pointer-events:none;opacity:0;transform:translate(-50%,-110%);transition:opacity .15s;z-index:3}
.pc .tip b{font-size:14px;color:var(--ink)}.pc .tip em{font-style:normal;color:var(--ev);font-weight:700}
/* Anbefalinger: modal <dialog> i browserens top-lag, centreret midt på skærmen (ligger over navbar og uden for kortets afklipning) */
dialog.adv{position:fixed;inset:0;margin:auto;padding:0;border:0;width:min(540px,calc(100vw - 20px));height:fit-content;max-height:min(700px,calc(100vh - 36px));max-height:min(700px,calc(100dvh - 36px));
  flex-direction:column;border-radius:20px;overflow:hidden;isolation:isolate;color:var(--ink);font:inherit;
  background:var(--popupBG,var(--card-background-color,#14161e));box-shadow:0 30px 80px -16px rgba(0,0,0,.8),inset 0 0 0 1px var(--hair)}
dialog.adv[open]{display:flex;animation:advin .22s cubic-bezier(.16,1,.3,1) both}
dialog.adv::backdrop{background:rgba(4,8,14,.62);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);animation:advfade .22s ease both}
.adv::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--surface,none);pointer-events:none}
@keyframes advin{from{opacity:0;transform:translateY(10px) scale(.97)}}@keyframes advfade{from{opacity:0}}
.adv .ah{display:flex;align-items:center;gap:10px;padding:11px 10px 8px 14px;flex:none}.adv .ahl{flex:1;min-width:0}
.adv .ah b{display:block;font-size:14px;font-weight:700}.adv .ah small{display:block;font-size:10.5px;color:var(--mut);margin-top:2px}
.adv .x{appearance:none;border:0;cursor:pointer;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--ink) 7%,transparent);color:var(--mut);flex:none}
.adv .x:hover{color:var(--ink);background:color-mix(in srgb,var(--ink) 12%,transparent)}
.adv .ab{overflow:auto;padding:0 12px 12px;display:flex;flex-direction:column;gap:8px;overscroll-behavior:contain;min-height:0}
.adv .sm{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;align-items:center;padding:10px 12px;border-radius:13px;font-size:12.5px;font-weight:600;line-height:1.35;
  color:var(--ink);background:color-mix(in srgb,var(--c) 12%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 30%,transparent)}.adv .sm svg{color:var(--c)}
.adv .sm small{display:block;font-weight:500;font-size:11px;color:var(--mut);margin-top:2px}
.adv .win{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.adv .w{padding:8px 10px;border-radius:13px;background:color-mix(in srgb,var(--ink) 3.5%,transparent);box-shadow:inset 0 0 0 1px var(--hair);min-width:0}
.adv .w small{display:block;font-size:10px;color:var(--mut)}.adv .w b{display:block;font-size:14px;font-weight:700;color:var(--c);margin-top:2px;white-space:nowrap}.adv .w span{display:block;font-size:10.5px;color:var(--mut);margin-top:1px}
.adv .sl{font-size:9.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--mut);margin:4px 2px 0}
.adv .ar{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 10px;border-radius:13px;background:color-mix(in srgb,var(--ink) 3.5%,transparent);box-shadow:inset 0 0 0 1px var(--hair)}
.adv .ai{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;color:var(--c,var(--acc));background:color-mix(in srgb,var(--c,var(--acc)) 14%,transparent)}
.adv .at{min-width:0}.adv .at b{display:block;font-size:13px;font-weight:700}.adv .at small{display:block;font-size:10.5px;color:var(--mut);margin-top:2px}
.adv .av{text-align:right;white-space:nowrap}.adv .av b{display:block;font-size:12.5px;font-weight:800;color:var(--c)}.adv .av small{display:block;font-size:10.5px;color:var(--mut);margin-top:2px}
.adv .tp{display:grid;grid-template-columns:auto minmax(0,1fr);gap:9px;align-items:start;font-size:11.5px;line-height:1.4;color:var(--mut);padding:1px 4px}.adv .tp svg{margin-top:1px;color:var(--c,var(--acc))}.adv .tp b{color:var(--ink);font-weight:700}
.adv .af{font-size:10px;color:var(--mut);padding:0 4px;line-height:1.4}
/* ---- Nyt popup-design (Claude AI, 2026-11-24) ---- */
dialog.adv{width:min(620px,calc(100vw - 20px));max-height:min(820px,calc(100dvh - 36px))}
.adv::after{content:"";position:absolute;inset:-30%;z-index:-1;pointer-events:none;background:radial-gradient(40% 30% at 15% 10%,color-mix(in srgb,var(--good) 14%,transparent),transparent 70%),radial-gradient(35% 28% at 90% 20%,color-mix(in srgb,var(--acc) 12%,transparent),transparent 70%);animation:advau 16s ease-in-out infinite alternate}
@keyframes advau{to{transform:translate(4%,3%) rotate(6deg)}}
.adv .ah{padding:14px 12px 10px 16px}.adv .ah b{font-size:16px;letter-spacing:-.01em}
.adv .ab{gap:10px;padding:0 14px 14px}
.adv .sl{margin:8px 2px -2px}
.nowc{display:grid;grid-template-columns:150px minmax(0,1fr);gap:14px;align-items:center;padding:12px 14px;border-radius:18px;background:linear-gradient(135deg,color-mix(in srgb,var(--c) 16%,transparent),color-mix(in srgb,var(--c) 4%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 32%,transparent)}
.gauge{position:relative;width:150px;height:118px}.gauge svg{width:150px;height:88px;overflow:visible}
.gauge .gt{fill:none;stroke:color-mix(in srgb,var(--ink) 9%,transparent);stroke-width:9;stroke-linecap:round}
.gauge .gv{fill:none;stroke-width:9;stroke-linecap:round;filter:drop-shadow(0 0 6px color-mix(in srgb,var(--c) 45%,transparent))}
.gauge .nd{transform-origin:60px 62px;transform:rotate(var(--a));transition:transform 1s cubic-bezier(.3,1.4,.5,1)}.gauge .nd line{stroke:var(--ink);stroke-width:3;stroke-linecap:round}.gauge .nd circle{fill:var(--c);stroke:var(--ink);stroke-width:2}
.gn{position:absolute;left:0;right:0;top:82px;text-align:center;line-height:1}.gn b{display:block;font-size:22px;font-weight:850;letter-spacing:-.02em}.gn small{font-size:9.5px;font-weight:700;color:var(--mut);text-transform:uppercase;letter-spacing:.08em}
.gl{position:absolute;left:6px;right:6px;top:88px;display:flex;justify-content:space-between;font-size:9.5px;font-weight:700;color:var(--mut)}
.nt{min-width:0;display:flex;flex-direction:column;gap:6px}.nt b{font-size:17px;font-weight:800;letter-spacing:-.01em;color:color-mix(in srgb,var(--c) 70%,var(--ink))}.nt small{font-size:11.5px;line-height:1.4;color:var(--mut)}
.cdc{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:999px;font-size:12px;font-weight:700;background:color-mix(in srgb,var(--ink) 7%,transparent);box-shadow:inset 0 0 0 1px var(--hair)}.cdc b{font-size:13px;font-weight:850;letter-spacing:.02em;color:var(--good);font-variant-numeric:tabular-nums}
.cdc.go{color:var(--good);background:color-mix(in srgb,var(--good) 15%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--good) 45%,transparent);animation:glowp 2.4s ease-in-out infinite}@keyframes glowp{50%{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--good) 45%,transparent),0 0 18px color-mix(in srgb,var(--good) 35%,transparent)}}
.tl{position:relative;padding:4px 2px 0}
.pins{position:relative;height:40px}.pin{position:absolute;bottom:calc(var(--l) * 22px);transform:translateX(-50%);width:24px;height:24px;border-radius:8px 8px 8px 2px;display:grid;place-items:center;color:#111;background:var(--warn);box-shadow:0 4px 12px -2px color-mix(in srgb,var(--warn) 60%,transparent)}
.pin.go{background:var(--good);box-shadow:0 4px 12px -2px color-mix(in srgb,var(--good) 60%,transparent)}.pin::after{content:"";position:absolute;left:0;bottom:-6px;width:2px;height:calc(6px + var(--l) * 22px);background:currentColor;opacity:.0}
.pin{animation:pinb 3s ease-in-out infinite;animation-delay:calc(var(--l) * .4s)}@keyframes pinb{50%{transform:translate(-50%,-3px)}}
.rib{position:relative;height:56px;border-radius:12px;background:color-mix(in srgb,var(--ink) 4%,transparent);overflow:hidden}
.rib i{position:absolute;bottom:0;border-radius:2px 2px 0 0;transform-origin:bottom}
.rib .br{position:absolute;top:0;bottom:0;border-radius:10px;animation:brb 3s ease-in-out infinite}.rib .br{z-index:1}.rib .br.good{background:color-mix(in srgb,var(--good) 16%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--good) 55%,transparent)}.rib .br.bad{background:color-mix(in srgb,var(--bad) 13%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--bad) 45%,transparent);animation-delay:1.5s}@keyframes brb{50%{opacity:.5}}
.rib .nowl{position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--ink);box-shadow:0 0 12px var(--ink);border-radius:2px;animation:bl 1.6s infinite}
.evl{position:relative;height:6px;margin-top:4px}.evl i{position:absolute;top:0;bottom:0;border-radius:3px;background:var(--ev);box-shadow:0 0 8px color-mix(in srgb,var(--ev) 60%,transparent)}
.tx{position:relative;height:16px;margin-top:4px}.tx span{position:absolute;transform:translateX(-50%);font-size:10px;font-weight:700;color:var(--mut)}
.win2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.w2{position:relative;overflow:hidden;padding:11px 12px;border-radius:16px;background:linear-gradient(160deg,color-mix(in srgb,var(--c) 13%,transparent),color-mix(in srgb,var(--c) 3%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 30%,transparent)}
.w2 small{display:flex;align-items:center;gap:5px;font-size:10.5px;font-weight:700;color:var(--mut)}.w2 small svg{color:var(--c)}.w2 b{display:block;font-size:19px;font-weight:850;color:var(--c);margin-top:3px;letter-spacing:-.01em}.w2 span{display:block;font-size:11px;color:var(--mut);margin-top:1px}
.w2 em{display:inline-block;margin-top:7px;font-style:normal;font-size:11px;font-weight:700;color:var(--mut)}.w2 em i{font-style:normal;font-weight:850;color:var(--ink);font-variant-numeric:tabular-nums;letter-spacing:.02em}
.dvs-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.dv{position:relative;overflow:hidden;display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:18px;background:linear-gradient(160deg,color-mix(in srgb,var(--c) 11%,transparent),color-mix(in srgb,var(--ink) 3%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 28%,transparent)}
.dv.car{grid-column:1/-1}
.dvh{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center}
.dvi{position:relative;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 13%,transparent)}
.dvr{position:absolute;inset:0;width:46px;height:46px}.dvr circle{fill:none;stroke:var(--c);stroke-width:2;opacity:.55}
.wait .dvr circle{stroke-dasharray:6 7;animation:dspin 9s linear infinite;transform-origin:24px 24px}@keyframes dspin{to{transform:rotate(360deg)}}
.go .dvi{animation:gpulse 2.2s ease-out infinite}@keyframes gpulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--c) 55%,transparent)}100%{box-shadow:0 0 0 12px transparent}}
.run .dvr circle,.charging .dvr circle{stroke-dasharray:30 102;stroke-width:3;opacity:1;animation:dspin 1.4s linear infinite;transform-origin:24px 24px}
.run .dvi svg:last-child{animation:drum 1.2s linear infinite}@keyframes drum{to{transform:rotate(360deg)}}
.dvt{min-width:0}.dvt b{display:block;font-size:14px;font-weight:800}.dvt small{display:block;font-size:10.5px;color:var(--mut);margin-top:2px}
.dvs{padding:4px 9px;border-radius:999px;font-size:10.5px;font-weight:850;letter-spacing:.04em;text-transform:uppercase;color:var(--c);background:color-mix(in srgb,var(--c) 15%,transparent)}
.dvc{display:flex;flex-direction:column;gap:1px}.dvc span{font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--mut)}.dvc b{font-size:28px;font-weight:850;letter-spacing:-.01em;color:var(--c);font-variant-numeric:tabular-nums;line-height:1.1}.dvc small{font-size:11px;color:var(--mut)}
.wait .dvc b{text-shadow:0 0 18px color-mix(in srgb,var(--c) 40%,transparent)}
.dvb{display:grid;gap:5px}.dvb>div{display:grid;grid-template-columns:40px minmax(0,1fr) 58px;gap:8px;align-items:center;font-size:11px}.dvb span{color:var(--mut);font-weight:700}.dvb b{text-align:right;font-weight:800}
.bb{height:8px;border-radius:4px;background:color-mix(in srgb,var(--ink) 6%,transparent);overflow:hidden}.bb i{display:block;height:100%;border-radius:4px}.bb i.n{background:var(--warn)}.bb i.b{background:var(--good)}
.spar{position:absolute;right:10px;bottom:10px;display:none}
.wait .spar{position:static;align-self:flex-start;display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:850;color:#0b1a12;background:var(--good);box-shadow:0 6px 16px -4px color-mix(in srgb,var(--good) 60%,transparent)}
.runbar{height:6px;border-radius:3px;background:color-mix(in srgb,var(--c) 15%,transparent);overflow:hidden}.runbar i{display:block;width:35%;height:100%;border-radius:3px;background:var(--c);animation:runb 1.6s ease-in-out infinite}@keyframes runb{from{transform:translateX(-100%)}to{transform:translateX(300%)}}
.socb{position:relative;height:18px;border-radius:9px;background:color-mix(in srgb,var(--ev) 12%,transparent);overflow:hidden}.socb i{position:absolute;left:0;top:0;bottom:0;border-radius:9px;background:linear-gradient(90deg,color-mix(in srgb,var(--ev) 60%,transparent),var(--ev))}.socb u{position:absolute;top:0;bottom:0;background:repeating-linear-gradient(45deg,color-mix(in srgb,var(--ev) 35%,transparent) 0 5px,transparent 5px 10px)}
.charging .socb i::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);animation:runb 1.8s linear infinite}
.socb span{position:absolute;right:8px;top:0;bottom:0;display:flex;align-items:center;font-size:10.5px;font-weight:850}
.tps{display:grid;gap:8px}.tp2{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;align-items:start;padding:10px 12px;border-radius:14px;font-size:11.5px;line-height:1.45;color:var(--mut);background:color-mix(in srgb,var(--c) 7%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 22%,transparent)}.tp2>span{width:28px;height:28px;border-radius:9px;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 15%,transparent)}.tp2 b{color:var(--ink)}
/* indgang: kun lige efter åbning */
.adv.intro .nowc,.adv.intro .tl,.adv.intro .win2,.adv.intro .dv,.adv.intro .tp2{animation:advup .55s cubic-bezier(.16,1,.3,1) both}
.adv.intro .tl{animation-delay:.08s}.adv.intro .win2{animation-delay:.14s}.adv.intro .dv{animation-delay:calc(.2s + var(--i) * .07s)}.adv.intro .tp2{animation-delay:calc(.45s + var(--i) * .06s)}
@keyframes advup{from{opacity:0;transform:translateY(14px) scale(.98)}}
.adv.intro .gauge .gv{stroke-dasharray:100;animation:gdraw 1.2s cubic-bezier(.4,.1,.2,1) both}@keyframes gdraw{from{stroke-dashoffset:100}}
.adv.intro .gauge .nd{animation:ndl 1.4s cubic-bezier(.3,1.5,.5,1) .2s both}@keyframes ndl{from{transform:rotate(-90deg)}}
.adv.intro .rib i{animation:barin .7s cubic-bezier(.2,.8,.2,1) both}
.adv.intro .pin{animation:pindrop .6s cubic-bezier(.3,1.6,.5,1) both,pinb 3s ease-in-out 1s infinite}@keyframes pindrop{from{transform:translate(-50%,-30px);opacity:0}}
.adv.intro .bb i{animation:bbg .9s cubic-bezier(.2,.8,.2,1) .3s both}@keyframes bbg{from{width:0}}
@media(max-width:560px){.nowc{grid-template-columns:1fr;justify-items:center;text-align:center}.cdc{align-self:center}.dvc b{font-size:26px}}
@media(max-width:680px){.dvs-grid{grid-template-columns:1fr}}
.dvt b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(prefers-reduced-motion:reduce){.adv *{animation:none!important}}
@keyframes barin{from{transform:scaleY(0)}}.pc>svg.still *,.days.still .day,.days.still b{animation:none!important;stroke-dashoffset:0}.pc>svg.still .fadein{opacity:1}
.draw{stroke-dasharray:3000;stroke-dashoffset:3000;animation:drw 2s cubic-bezier(.65,0,.35,1) forwards}@keyframes drw{to{stroke-dashoffset:0}}
.fadein{opacity:0;animation:fi 1.1s .3s forwards}@keyframes fi{to{opacity:1}}
/* dage */
.days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin-top:10px;flex:none}
.day{display:flex;flex-direction:column;align-items:center;gap:3px;padding:5px 4px 6px;border-radius:13px;font-size:11px;color:var(--mut);background:color-mix(in srgb,var(--ink) 3.5%,transparent);box-shadow:inset 0 0 0 1px var(--hair);
  transition:transform .3s cubic-bezier(.16,1,.3,1);animation:tin .6s cubic-bezier(.16,1,.3,1) both}
.day:hover{transform:translateY(calc(var(--dashboard-card-highlight,1) * -2px))}
.day span{text-transform:capitalize}.day strong{font-size:13px;color:var(--ink);font-weight:600}
.day .col{width:100%;height:4px;border-radius:4px;background:color-mix(in srgb,var(--ink) 7%,transparent);overflow:hidden;order:3}
.day .col b{display:block;height:100%;border-radius:4px;transform-origin:left;animation:grow 1.2s cubic-bezier(.16,1,.3,1) both}
.day.best{background:color-mix(in srgb,var(--good) 10%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--good) 35%,transparent)}.day.best strong{color:var(--good)}
.day.fc{opacity:.8}
/* Dagsgennemsnittene kun på store skærme; på mobil ligger de under navbaren (Claude AI, 2026-10-12). days: false fjerner dem helt. */
:host([nodays]) .days{display:none}:host([nodays]) .c{padding-bottom:0}
.empty{display:grid;place-items:center;flex:1;color:var(--mut);font-size:13px}
@media(max-width:700px){.days{display:none}.c{padding-bottom:0!important}.pc{min-height:max(90px,calc(190px + var(--front-mobile-fill,0px)));--gb:12px}.c{padding:13px 12px 12px}.pt{grid-template-columns:auto minmax(0,1fr);grid-template-areas:'ctl ctl' 'big chip' 'comp comp'}.pt .chip{justify-self:end;align-self:center;max-width:100%}dialog.adv{width:calc(100vw - 20px)}.pt .ctl{width:100%}.seg.m{flex:1}.seg.m button{flex:1}.big{font-size:34px}
  .ev{grid-template-columns:auto minmax(0,1fr)}.ev .m{grid-column:span 2;justify-content:space-between;text-align:left}.days{gap:4px}.day{padding:6px 2px}.day strong{font-size:12px}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

class ThElectricityPriceCard extends HTMLElement {
  static getStubConfig() { return { style: 'new', charge: {} }; }
  // Part of Smart Home Cards since 1.7.0 (Claude AI, 2026-10-14): new/classic like the other cards' looks.
  static getConfigForm() {
    return {
      schema: [...lookFormSchema(), { name: 'days', selector: { boolean: {} } }, { name: 'advice', selector: { boolean: {} } }, { name: 'fill_height', selector: { boolean: {} } },
        { name: 'levels', type: 'expandable', title: 'Prisniveauer (kr/kWh)', schema: ['cheap', 'dear', 'very_dear', 'extreme'].map((name) => ({ name, selector: { entity: { domain: ['input_number', 'number', 'sensor'] } } })) }],
      computeLabel: (s) => ({ ...LOOK_LABELS, days: 'Dagsgennemsnit i bunden (kun store skærme)', advice: 'Anbefalinger når man trykker på prisbadget', fill_height: 'Fyld højden', cheap: 'Billig under', dear: 'Dyrt fra', very_dear: 'Meget dyrt fra', extreme: 'Ekstremt dyrt fra' })[s.name] || s.name,
    };
  }
  setConfig(c) {
    this.cfg = { current: 'sensor.stromligning_current_price_vat', tomorrow: 'binary_sensor.stromligning_tomorrow_available_vat', forecast: 'sensor.stromligning_forecasts_vat', mean: 'sensor.stromligning_today_mean_vat', ...c };
    this.toggleAttribute('fill', c.fill_height !== false); this.toggleAttribute('nodays', c.days === false);
    this._mode = null;
  }
  getCardSize() { return 6; }
  // Faste prisniveauer (Claude AI, 2026-10-25; bruger: "defineret hvad der er dyrt, meget dyrt, ekstremt dyrt … når strømmen er
  // over en tærskel"): billig under cheap, dyrt fra dear, meget dyrt fra very_dear, ekstremt fra extreme (kr/kWh inkl. alt).
  // levels: {cheap, dear, very_dear, extreme} – tal eller en entity (fx input_number), ellers standarden 1,50/3,00/3,75/5,00.
  levels() {
    const L = this.cfg.levels || {}, d = { cheap: 1.5, dear: 3, very_dear: 3.75, extreme: 5 }, o = {};
    for (const k of Object.keys(d)) { const v = L[k]; const n = typeof v === 'string' && v.includes('.') && Number.isNaN(Number(v)) ? this.n(v) : Number(v); o[k] = Number.isFinite(n) && n > 0 ? n : d[k]; }
    return o;
  }
  level(p) { const L = this.levels(); return p >= L.extreme ? 4 : p >= L.very_dear ? 3 : p >= L.dear ? 2 : p < L.cheap ? 0 : 1; }
  getGridOptions() { return { columns: 12, rows: 6, min_columns: 6 }; }
  set hass(h) {
    this._h = h; const mode = isNewLook(h, this.cfg, { entity: this.cfg.style_entity ? 'style_entity' : 'switch_entity', fallback: true }) ? 'new' : 'classic';
    if (mode !== this._mode) { this._mode = mode; this.mount(); }
    if (mode === 'classic') { if (this._cl) this._cl.hass = h; return; }
    const t = Date.now(); if (!this._t || t - this._t > 900) { this._t = t; this.update(); }
    else if (!this._q) this._q = setTimeout(() => { this._q = null; this._t = Date.now(); this.update(); }, 900);
  }
  mount() {
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const r = this.shadowRoot; this._pk = this._ck = this._ek = null;
    if (this._mode === 'classic') {
      r.innerHTML = '<style>:host{display:block}:host([fill]){height:100%}</style>';
      this._cl = document.createElement('ha-electricity-price-card');
      try { this._cl.setConfig(this.cfg.classic || {}); } catch (e) { r.innerHTML += `<div style="padding:16px">Klassisk elpriskort mangler: ${e.message}</div>`; return; }
      if (this.hasAttribute('fill')) this._cl.style.height = '100%';
      r.appendChild(this._cl); if (this._h) this._cl.hass = this._h; return;
    }
    this._cl = null;
    r.innerHTML = `<style>${TEP_CSS}</style><ha-card class="c">
      <div class="pt"><button type="button" class="chip" id="chip" aria-haspopup="dialog" aria-expanded="false"><i></i><span class="ct">–</span>${ti('chev', 12, 2.4).replace('<svg ', '<svg class="chv" ')}</button>
        <div class="ctl"><div class="seg" id="st"><button data-s="line" title="Linje" aria-label="Linje">${ti('line', 15)}</button><button data-s="bar" title="Søjler" aria-label="Søjler">${ti('bars', 15)}</button></div>
          <div class="seg m" id="md"><button data-m="24">24 t</button><button data-m="48">48 t</button><button data-m="7">7 dage</button></div></div>
        <div class="big"><span id="now">–</span><i class="lv" id="live" title="Strømligning"></i></div><div class="comp"><div class="bar" id="cbar"></div><div class="lg" id="clg"></div></div></div>
      <div class="ev" id="ev"></div><div class="nx" id="nx"></div>
      <div class="pc" id="pc"><svg id="svg" preserveAspectRatio="none"></svg><div id="ov"></div><div class="tip" id="tip"></div></div>
      <div class="days" id="days"></div>
      <dialog class="adv" id="adv" aria-label="Anbefalinger ud fra elprisen"></dialog></ha-card>`;
    this.closeAdvice();
    const chip = r.getElementById('chip'); chip.classList.toggle('nb', this.cfg.advice === false); chip.tabIndex = this.cfg.advice === false ? -1 : 0;
    chip.onclick = () => (this._adv ? this.closeAdvice() : this.openAdvice());
    r.querySelector('ha-card').addEventListener('click', e => { const w = e.target.closest?.('[data-wait]'); if (w) { e.stopPropagation(); this.chooseWait(w.dataset.wait === 'on'); } });
    const adv = r.getElementById('adv');
    adv.addEventListener('click', e => { if (e.target.closest?.('[data-wait]') || (e.detail === 0 && !e.target.closest?.('.x'))) return; const b = adv.getBoundingClientRect(); if (e.target.closest('.x') || e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) this.closeAdvice(); });
    adv.addEventListener('cancel', e => { e.preventDefault(); this.closeAdvice(); });
    try { this._ps = localStorage.getItem('th-price-style') || this.cfg.style || 'bar'; this._pm = localStorage.getItem('th-price-range') || '24'; } catch (e) { this._ps = 'bar'; this._pm = '24'; }
    const sync = () => { r.querySelectorAll('#st button').forEach(b => b.classList.toggle('on', b.dataset.s === this._ps)); r.querySelectorAll('#md button').forEach(b => b.classList.toggle('on', b.dataset.m === this._pm)); };
    sync();
    r.querySelectorAll('#st button').forEach(b => b.onclick = () => { this._ps = b.dataset.s; try { localStorage.setItem('th-price-style', this._ps); } catch (e) {} sync(); this._pk = null; this.update(); });
    r.querySelectorAll('#md button').forEach(b => b.onclick = () => { this._pm = b.dataset.m; try { localStorage.setItem('th-price-range', this._pm); } catch (e) {} sync(); this._pk = null; this.update(); });
    if (!this._ro) { this._ro = new ResizeObserver(() => { this._pk = null; this.update(); }); }
    this._ro.disconnect(); this._ro.observe(r.getElementById('pc'));
  }
  // The chart's SVG animations (sweeps, rings, bubbles, glow) run only while the card can be seen and someone uses the
  // screen (Claude AI, 2026-10-27; optimisation round: they cost layout and paint every frame and never rested).
  disconnectedCallback() { clearInterval(this._mkT); this._mkT = null; this._ro?.disconnect(); this.closeAdvice(); this._smil?.disconnect(); }
  connectedCallback() { if (this._ro && this.shadowRoot?.getElementById('pc')) this._ro.observe(this.shadowRoot.getElementById('pc')); (this._smil ||= smilPause(this, () => this.shadowRoot)).connect(); }
  $(id) { return this.shadowRoot.getElementById(id); }
  set(id, h) { const e = this.$(id); if (e && e._v !== h) { e.innerHTML = h; e._v = h; } }
  s(e) { const x = this._h?.states[e]; return x && !['unknown', 'unavailable'].includes(x.state) ? x : null; }
  n(e) { const v = parseFloat(this.s(e)?.state); return Number.isFinite(v) ? v : NaN; }
  A(e, k) { return this.s(e)?.attributes?.[k]; }

  charge() {
    const c = this.cfg.charge; if (!c || !this._h) return null; const st = id => id ? this._h.states[id]?.state : undefined;
    const plan = this._h.states[c.plan]; const blocks = (plan?.attributes?.blocks || []).map(b => ({ t: new Date(b.start).getTime(), e: new Date(b.end).getTime(), kwh: b.kwh, cost: b.cost, est: b.estimated })).filter(b => b.e > Date.now());
    const mode = st(c.mode) || plan?.attributes?.mode, cm = st(c.charger_mode);
    // Et ukendt kabel-sensor (Tesla Fleet efter genstart) overlader det til laderen (Claude AI, 2026-10-15)
    const cmOk = !!cm && !['disconnected', 'unavailable', 'unknown'].includes(cm), cs = st(c.cable);
    // Kun en lader der siger "disconnected" underkender kablet; en utilgængelig lader (skyen tabt efter en netværksgenstart,
    // 19. okt 2026) overlader det til kabel-sensoren (EV Ledgers "Sat til") (Claude AI)
    const plugged = (cs === 'on' || (cs !== 'off' && !!c.charger_mode && cmOk)) && (!c.tracker || st(c.tracker) === 'home') && (!c.charger_mode || cm !== 'disconnected');
    // EV Ledgers prisgrænse i Billigst: hvad den holder tilbage over grænsen (Claude AI, 2026-10-15; bruger: "illustrer hvad der sker med ladning ud fra disse settings")
    const pa = plan?.attributes || {}, lp = pa.price_limit == null ? NaN : Number(pa.price_limit), above = Number(pa.above_limit_kwh) || 0;
    // EV Ledger 0.8: the plan charges to the target; with the answer "Vent med resten" (switch) only below the limit
    const ws = this._h.states[this.waitId()];
    const ask = pa.limit_ask == null ? true : pa.limit_ask === true, wt = ws?.state === 'on';
    const limit = mode === 'smart' && Number.isFinite(lp) ? { price: lp, above, over: above >= .5 && (ask || wt), wait: wt, canWait: !!ws && ws.state !== 'unavailable',
      held: above >= .5 && wt, goal: pa.deadline_target == null ? NaN : Number(pa.deadline_target), saving: Number(pa.limit_saving), use: Number(pa.daily_use_kwh), overCost: Number(pa.above_limit_cost), reach: pa.limit_soc == null ? NaN : Number(pa.limit_soc), floor: pa.price_limit_floor == null ? NaN : Number(pa.price_limit_floor),
      cheaper: Array.isArray(pa.limit_cheaper) ? pa.limit_cheaper.map(w => ({ ...w, t: Date.parse(w.start), e: Date.parse(w.end) })).filter(w => Number.isFinite(w.t)) : null } : null;
    const active = mode && !['off', 'manual'].includes(mode) && (blocks.length > 0 || !!limit?.held);
    if (!(c.force || (plugged && active))) return null;
    const kwh = this.n(c.energy), cost = this.n(c.cost), alt = this.A(c.cost, 'alternatives') || {}, now = alt.now?.cost;
    return { blocks, mode, kwh: Number.isFinite(kwh) ? kwh : blocks.reduce((a, b) => a + (b.kwh || 0), 0), cost: Number.isFinite(cost) ? cost : blocks.reduce((a, b) => a + (b.cost || 0), 0),
      save: Number.isFinite(now) && Number.isFinite(cost) && blocks.length && !limit?.held ? now - cost : NaN, nowCost: Number.isFinite(now) ? now : NaN, limit,
      soc: this.n(c.soc), target: this.n(c.target), deadline: pa.deadline, charging: cm && !['unknown', 'unavailable'].includes(cm) ? /(^|_)charging$/.test(cm) : ['on', 'charging', 'starting'].includes(st(c.charging)), name: c.name || 'Bilen' };
  }
  // Kontakten findes ved siden af planens select i entity-registret (alle sprog), ellers ud fra det engelske id
  waitId() { const c = this.cfg.charge || {}; if (c.limit_wait) return c.limit_wait;
    const reg = this._h?.entities, own = reg?.[c.mode];
    if (own?.device_id) { const hit = Object.values(reg).find(e => e.device_id === own.device_id && e.platform === own.platform && e.translation_key === 'price_limit_wait'); if (hit) return hit.entity_id; }
    return typeof c.mode === 'string' && c.mode.endsWith('_charge_mode') ? c.mode.replace(/^select\./, 'switch.').replace(/_charge_mode$/, '_wait_above_the_price_limit') : ''; }
  // Stikket (Claude AI, 2026-12-03; bruger: "den skal kun vise, at den er planlagt, hvis bilen er sat til laderen"): kablet læses fra
  // charge.cable, ellers findes EV Ledgers "<bil>_plugged_in" ved siden af planen (samme enhed i registret, ellers ud fra id'et).
  // Ukendt/utilgængeligt tæller som ikke sat til.
  plugId() { const c = this.cfg.charge || {}; if (c.cable) return c.cable;
    const reg = this._h?.entities, own = reg?.[c.plan] || reg?.[c.mode];
    if (own?.device_id) { const hit = Object.values(reg).find(e => e.device_id === own.device_id && e.platform === own.platform && /^binary_sensor\..*_plugged_in$/.test(e.entity_id)); if (hit) return hit.entity_id; }
    const m = /^(?:sensor|select)\.(.+?)_(?:next_charge_start|charge_mode)$/.exec(c.plan || '') || /^select\.(.+)_charge_mode$/.exec(c.mode || '');
    return m ? `binary_sensor.${m[1]}_plugged_in` : ''; }
  plugOn(ch) { const id = this.plugId(); return id && this._h?.states[id] ? this._h.states[id].state === 'on' : !!ch; }
  armed() { return !!this._armAt && Date.now() - this._armAt < 4000; }
  // Svaret på EV Ledgers prisspørgsmål (bruger, 2026-10-15): vent med resten eller lad til målet; første tryk gør klar, andet sender
  chooseWait(on) {
    const id = this.waitId(); if (!id || !this._h) return; clearTimeout(this._armT);
    if (!this.armed()) { this._armAt = Date.now(); this._armT = setTimeout(() => { this._armAt = 0; this.paintArm(); }, 4000); this.paintArm(); return; }
    this._armAt = 0; this.paintArm(); this._h.callService('switch', on ? 'turn_on' : 'turn_off', { entity_id: id });
  }
  paintArm() { const a = this.armed(); this.shadowRoot?.querySelectorAll('[data-wait]').forEach(b => { b.classList.toggle('armed', a); b.textContent = a ? 'Tryk igen' : b.dataset.label; }); }
  // Knappen siger, hvad den lader til i nat (bruger, 2026-10-15: "Vent med resten" skal vise det)
  waitLabel(ch, on) { const L = ch.limit, goal = Number.isFinite(L.goal) ? L.goal : ch.target;
    if (!on) return Number.isFinite(goal) ? `Lad til ${Math.round(goal)} %` : 'Lad til målet';
    return !Number.isFinite(L.reach) ? 'Vent med resten' : Number.isFinite(ch.soc) && L.reach <= ch.soc + .5 ? 'Lad ikke i nat' : `Lad kun til ${Math.round(L.reach)} %`; }
  holdText(ch) { const L = ch.limit; if (!L?.over) return '';
    const best = (L.cheaper || []).reduce((m, w) => (!m || Number(w.saving) > Number(m.saving) ? w : m), null);
    const drive = Number.isFinite(L.use) && L.use > 0 ? ` · I kører ca. ${tn(L.use, 1)} kWh om dagen` : '';
    if (L.wait) return `Venter med <b>${tn(L.above, 1)} kWh</b>${ch.blocks.length && Number.isFinite(L.reach) ? ` · lader til ca. ${Math.round(L.reach)} % i nat` : ''}${best ? ` · resten ${tt(new Date(best.t))}${this.dayWord(best.t, Date.now())}` : ''}${drive}`;
    return `<b>${tn(L.above, 1)} kWh</b> kan lades billigere senere${best ? ` · vent til ${tt(new Date(best.t))}${this.dayWord(best.t, Date.now())} og spar ca. <b>${tn(Number(best.saving), 0)} kr</b>` : ''}${drive}`; }
  waitBtn(ch) { const a = this.armed(), on = !ch.limit.wait; return `<button type="button" class="any${a ? ' armed' : ''}${on ? ' wait' : ''}" data-wait="${on ? 'on' : 'off'}" data-label="${this.waitLabel(ch, on)}">${a ? 'Tryk igen' : this.waitLabel(ch, on)}</button>`; }
  holdRow(ch) { const hold = this.holdText(ch); return hold && !ch.charging ? `<div class="hold on"><span>${hold}</span>${ch.limit.canWait ? this.waitBtn(ch) : ''}</div>` : ''; }
  update() {
    if (this._mode !== 'new' || !this._h || !this.$('pc')) return;
    const C = this.cfg, cur = this.n(C.current), mean = this.n(C.mean);
    const live = this.s(C.current) && Date.now() - new Date(this.s(C.current).last_updated) < 2 * 36e5; const lv = this.$('live'); lv.classList.toggle('off', !live); lv.title = live ? 'Strømligning live' : 'Strømligning ikke live';
    const rel = mean ? cur / mean : 1, lv0 = this.level(cur), col = LEVEL_COL[lv0];
    this.$('chip').style.setProperty('--c', col);
    // the level in two lengths: the long one where there is room, the short one on a narrow card (phone, Kontrolrum) – the
    // long text was cut off there ("Normal pris · +1…"); the long one stays the chip's tooltip (Claude AI, 2026-11-12)
    const pct = `${rel >= 1 ? '+' : '−'}${Math.abs(Math.round((rel - 1) * 100))} %`;
    const long = `${lv0 === 1 ? 'Normal pris' : `${LEVEL_NAME[lv0]} nu`} · ${pct} ift. snit`;
    const ct = this.shadowRoot.querySelector('#chip .ct');
    ct.innerHTML = `<span class="l">${long}</span><span class="s">${lv0 === 1 ? 'Normal' : LEVEL_NAME[lv0]} · ${pct}</span>`;
    this.$('chip').title = long;
    this.set('now', `${tn(cur, 2)}<small>kr/kWh</small>`);
    // Hver del sin egen tydelige farve – tre blå nuancer var svære at skelne (Claude AI, 2026-10-16; bruger: "det skal dels mere op i
    // farver der kan differentieres"). Nabofarverne i bjælken ligger langt fra hinanden; temaer kan sætte --tep-<del>.
    const parts = [['Spotpris', 'sensor.stromligning_spotprice_vat', 'var(--tep-spot,#3d8bff)'], ['Nettarif', 'sensor.stromligning_distribution_vat', 'var(--tep-net,#ffb547)'], ['Systemtarif', 'sensor.stromligning_systemtariff_vat', 'var(--tep-system,#c084fc)'],
      ['Transport', 'sensor.stromligning_nettariff_vat', 'var(--tep-transport,#2dd4bf)'], ['Tillæg', 'sensor.stromligning_surcharge_vat', 'var(--tep-surcharge,#ff6b81)'], ['Elafgift', 'sensor.stromligning_electricity_tax_vat', 'var(--tep-tax,#a3e635)']]
      .map(([n, e, c]) => [n, this.n(e), c]).filter(x => Number.isFinite(x[1]) && x[1] > 0);
    const sum = parts.reduce((a, b) => a + b[1], 0) || 1, ck = parts.map(x => x[1].toFixed(3)).join();
    if (ck !== this._ck) { this._ck = ck;
      this.$('cbar').innerHTML = parts.map(([n, v, c]) => `<b title="${n} ${tn(v)} kr" style="width:${v / sum * 100}%;background:${c}"></b>`).join('');
      this.$('clg').innerHTML = parts.map(([n, v, c]) => `<span><i style="background:${c}"></i>${n} ${tn(v)}</span>`).join(''); }
    // ladeplan
    const ch = this.charge(), ev = this.$('ev'), ek = ch ? JSON.stringify([ch.kwh, ch.cost, ch.blocks.length, ch.soc, ch.target, ch.charging, ch.mode, ch.limit, ch.nowCost]) : '';
    if (ek !== this._ek) { this._ek = ek; this._pk = null; ev.classList.toggle('on', !!ch && this.cfg.charge_panel !== false); /* charge_panel: false – planen vises på Tesla-kortet i stedet (Claude AI, 2026-10-13) */
      if (ch) { const avg = ch.kwh ? ch.cost / ch.kwh : NaN, st = ch.blocks[0], soc = Number.isFinite(ch.soc) ? ch.soc : 0, tg = Number.isFinite(ch.target) ? ch.target : 100;
        const MODE = { smart: 'Smart', fixed: 'Fast tid', now: 'Lad nu', price_cap: 'Prisloft' };
        ev.innerHTML = `<div class="car">${ti('car', 22)}<em>${ti('bolt', 11, 2.2)}</em></div>
          <div style="min-width:0"><div class="t">${ch.charging ? 'Lader nu' : 'Ladeplan aktiv'} <span>· ${this.esc(ch.name)} · ${MODE[ch.mode] || ch.mode}</span></div>
            <div class="soc"><i style="width:${soc}%"></i><u style="left:${soc}%;width:${Math.max(0, tg - soc)}%"></u></div>
            <div style="font-size:10.5px;color:var(--mut);margin-top:5px">${Math.round(soc)} % → ${ch.limit?.held && ch.blocks.length && Number.isFinite(ch.limit.reach) ? `${Math.round(ch.limit.reach)} % · mål ${Math.round(tg)} %` : `${Math.round(tg)} %`}${ch.deadline ? ` · klar ${new Date(ch.deadline).toLocaleDateString('da-DK', { weekday: 'short' })} ${tt(new Date(ch.deadline))}` : ''}</div></div>
          <div class="m">${st ? `<div>Ladepris<b>${tn(avg)} kr/kWh</b></div><div>${tn(ch.kwh, 1)} kWh<b>${tn(ch.cost)} kr</b></div><div>${st.t <= Date.now() ? 'I gang' : 'Start'}<b>${st.t <= Date.now() ? 'nu' : tt(new Date(st.t))}</b></div>` : `<div>Venter<b>over ${tn(ch.limit.price)} kr</b></div>`}${Number.isFinite(ch.save) && ch.save > .5 ? `<div>Sparer<b class="g">${tn(ch.save)} kr</b></div>` : ''}</div>
          ${this.holdRow(ch)}`; } }
    this.chart(ch);
    if (this._adv) this.renderAdvice(ch);
  }
  esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  slots() {
    const C = this.cfg, toP = (p, f) => ({ t: new Date(p.start).getTime(), e: new Date(p.end || new Date(p.start).getTime() + 36e5).getTime(), p: p.price, f });
    // Strømligning laver kun prognoser pr. time, men mærker hvert punkt som et kvarter (00:00–00:15), så søjlerne blev smalle
    // med 45 min hul. Et punkt strækkes til det næste (højst en time): én søjle pr. time. Det gælder både prognose-sensoren og
    // morgendagens priser, før de officielle kommer ved 13-tiden – indtil da er de også prognose (forecast_data)
    // (Claude AI, 2026-11-02/03; bruger: "Min graf er ikke rettet det er stadig 15min søjler … hvor det stadig er forcast")
    const fill = list => { list.sort((a, b) => a.t - b.t); list.forEach((p, i) => { const step = list[i + 1] ? list[i + 1].t - p.t : i ? p.t - list[i - 1].t : 0; if (step > p.e - p.t && step <= 36e5) p.e = p.t + step; }); return list; };
    const tomFc = this.s(C.tomorrow)?.attributes?.forecast_data === true, tom = this.A(C.tomorrow, 'prices') || [];
    const act = fill([...(this.A(C.current, 'prices') || []), ...(tomFc ? [] : tom)].map(p => toP(p, false)));
    const lastA = act.length ? act[act.length - 1].e : 0, seen = new Set();
    const fc = fill([...(tomFc ? tom : []), ...(this.A(C.forecast, 'prices') || [])].map(p => toP(p, true)).filter(p => !seen.has(p.t) && seen.add(p.t)))
      .filter(p => p.t >= lastA);
    return { act, lastA, fc, all: [...act, ...fc] };
  }
  // ---- Anbefalinger (Claude AI, 2026-10-15): tryk på prisbadget åbner en popup inde i kortet ----
  openAdvice() {
    const adv = this.$('adv'), chip = this.$('chip'); if (!adv || this.cfg.advice === false || this._mode !== 'new') return;
    this._adv = true; chip.classList.add('open'); chip.setAttribute('aria-expanded', 'true');
    adv._v = null; this.renderAdvice();
    // Indgangsanimationerne kører kun lige efter åbning (popuppen tegnes om hvert minut); nedtællingerne tikker hvert sekund.
    adv.classList.add('intro'); clearTimeout(this._advIntro); this._advIntro = setTimeout(() => adv.classList.remove('intro'), 2600);
    clearInterval(this._advTick); this.advTick(); this._advTick = setInterval(() => this.advTick(), 1000);
    if (!adv.open) { if (adv.showModal) adv.showModal(); else adv.setAttribute('open', ''); }
  }
  advTick() {
    const adv = this.shadowRoot?.getElementById("adv"); if (!adv?.open) return;
    const t = Date.now();
    adv.querySelectorAll("[data-at]").forEach((el) => {
      const sec = Math.max(0, Math.round((Number(el.dataset.at) - t) / 1e3)), H2 = Math.floor(sec / 3600), M2 = Math.floor((sec % 3600) / 60), S2 = sec % 60;
      const txt = sec <= 0 ? "nu" : `${String(H2).padStart(2, "0")}:${String(M2).padStart(2, "0")}:${String(S2).padStart(2, "0")}`;
      if (el.textContent !== txt) el.textContent = txt;
    });
  }
  closeAdvice() {
    this._adv = false; clearInterval(this._advTick);
    const adv = this.shadowRoot?.getElementById('adv'), chip = this.shadowRoot?.getElementById('chip');
    if (adv) { if (adv.open) { if (adv.close) adv.close(); else adv.removeAttribute('open'); } adv._v = null; }
    if (chip) { chip.classList.remove('open'); chip.setAttribute('aria-expanded', 'false'); }
  }
  // Gennemsnitspris over [s, s+dur], vægtet efter hvor meget af kørslen der ligger i hver prisperiode; null når priserne ikke dækker hele kørslen
  avgOver(all, s, dur) {
    const e = s + dur; let sum = 0, cov = 0, fc = false;
    for (const p of all) { if (p.e <= s) continue; if (p.t >= e) break; const ov = Math.min(e, p.e) - Math.max(s, p.t); if (ov > 0) { sum += ov * p.p; cov += ov; fc = fc || p.f; } }
    return cov >= dur * .98 ? { avg: sum / cov, fc } : null;
  }
  // Alle mulige starttidspunkter de næste 24 t. Prisen er stykvis lineær i starttidspunktet, så det billigste ligger altid hvor kørslens start eller slutning rammer en periodegrænse
  scan(all, dur, now, ok = () => true, hours = 24) {
    const hor = now + hours * 36e5, c = new Set([now]);
    for (const p of all) { if (p.t > now && p.t < hor) c.add(p.t); const x = p.e - dur; if (x > now && x < hor) c.add(Math.ceil(x / 3e5) * 3e5); }
    const out = [];
    for (const s of c) { if (!ok(s, dur)) continue; const a = this.avgOver(all, s, dur); if (a) out.push({ s, e: s + dur, ...a }); }
    return out;
  }
  dayWord(s, now) { const d = new Date(s), dd = Math.round((new Date(s).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
    return dd <= 0 ? '' : dd === 1 ? (d.getHours() < 6 ? ' i nat' : ' i morgen') : ' ' + d.toLocaleDateString('da-DK', { weekday: 'short' }); }
  renderAdvice(chIn) {
    const adv = this.$('adv'); if (!adv || !this._h) return;
    const C = this.cfg, now = Math.floor(Date.now() / 6e4) * 6e4, ch = chIn === undefined ? this.charge() : chIn, S = this.slots(), all = [...S.all].sort((a, b) => a.t - b.t);
    const cur = this.n(C.current), mean = this.n(C.mean), rel = mean ? cur / mean : 1, lvN = this.level(cur), col = LEVEL_COL[lvN];
    const W = (s) => `${tt(new Date(s))}${this.dayWord(s, now)}`, pct = (v) => { const r = mean ? Math.round((v / mean - 1) * 100) : 0; return `${r >= 0 ? '+' : '−'}${Math.abs(r)} %`; };
    const frame = (inner, sub) => `<div class="ah"><div class="ahl"><b>Hvornår er det smart?</b><small>${sub}</small></div><button type="button" class="x" aria-label="Luk">${ti('x', 14, 2)}</button></div><div class="ab">${inner}</div>`;
    const put = (h) => { const ab = adv.querySelector('.ab'), st = ab ? ab.scrollTop : 0; this.set('adv', h); if (st) adv.querySelector('.ab').scrollTop = st; };
    if (!Number.isFinite(cur) || !all.some(p => p.e > now)) { put(frame('<div class="af" style="padding:8px 4px 4px">Ingen prisdata endnu – anbefalingerne kommer, så snart Strømligning har sendt priserne.</div>', 'Venter på priser')); return; }
    const le = new Date(S.lastA), sub = S.lastA ? `Faktiske priser til ${le.getHours() === 0 && le.getMinutes() === 0 ? `midnat${this.dayWord(S.lastA - 6e4, now)}` : W(S.lastA)}${S.fc.length ? ' · derefter prognose' : ''}` : 'Prognose';
    const win = this.scan(all, 3 * 36e5, now), best = win.reduce((m, c) => (!m || c.avg < m.avg ? c : m), null), worst = win.reduce((m, c) => (!m || c.avg > m.avg ? c : m), null);
    // overblik
    const nb = win.filter(c => c.s > now + 9e5 && c.s <= now + 8 * 36e5 && c.avg < cur * .85).sort((a, b) => a.avg - b.avg)[0], soon = !!nb;
    const sm = lvN === 0 ? ['Billig strøm lige nu', `${tn(cur)} kr/kWh er ${Math.abs(Math.round((rel - 1) * 100))} % under dagens snit – kør gerne de store forbrugere nu.${best && best.s - now > 9e5 && best.s <= now + 12 * 36e5 && best.avg < cur * .85 ? ` Billigst bliver det ${W(best.s)} (Ø ${tn(best.avg)} kr).` : ''}`]
      : lvN >= 2 ? [`${LEVEL_NAME[lvN]} lige nu`, `${tn(cur)} kr/kWh er ${Math.round((rel - 1) * 100)} % over dagens snit – udskyd det, du kan.${nb ? ` Billigst bliver det ${W(nb.s)} (Ø ${tn(nb.avg)} kr).` : ''}`]
      : ['Normal pris', `${tn(cur)} kr/kWh er ${pct(cur)} ift. dagens snit. ${soon ? `Kan det vente, er det op til ca. ${Math.round((1 - nb.avg / cur) * 100)} % billigere ved ${W(nb.s)}.` : 'Ingen markant billigere tid de næste timer – kør som du plejer.'}`];
    // ---- Nyt design (Claude AI, 2026-11-24; bruger: "redesigne den pop-up … rigtig lækker med noget animation og nogle flotte
    // kort, som der viser flot, hvordan og hvornår man skal bruge strømmen, og hvor lang tid der er til, man skal gå i gang"):
    // en måler for prisen lige nu, en 24-timers tidslinje med maskinernes starttider og bilens ladning, et kort pr. maskine
    // med nedtælling (tikker hvert sekund, se advTick) og pris nu mod bedst, og tips som kort.
    const cdTxt = (ts) => { const sec = Math.max(0, Math.round((ts - now) / 1e3)), H2 = Math.floor(sec / 3600), M2 = Math.floor((sec % 3600) / 60); return `${String(H2).padStart(2, "0")}:${String(M2).padStart(2, "0")}:00`; };
    const t0 = now, t1 = now + 24 * 36e5, span = t1 - t0, X = (t) => Math.max(0, Math.min(100, ((t - t0) / span) * 100));
    const view = all.filter((p) => p.e > t0 && p.t < t1), vals = view.map((p) => p.p), vmin = Math.min(...vals), vmax = Math.max(...vals);
    const gpos = vmax > vmin ? Math.max(0, Math.min(1, (cur - vmin) / (vmax - vmin))) : 0.5;
    const inBest = best && best.s <= now + 9e5;
    let h = "";
    // A) Lige nu: måler + besked + nedtælling til næste billige periode.
    h += `<div class="nowc" style="--c:${col}">
      <div class="gauge"><svg viewBox="0 0 120 70" aria-hidden="true"><defs><linearGradient id="tepg" x1="0" x2="1"><stop offset="0" stop-color="var(--good)"/><stop offset=".55" stop-color="var(--warn)"/><stop offset="1" stop-color="var(--bad)"/></linearGradient></defs>
        <path class="gt" d="M10 62 A50 50 0 0 1 110 62"/><path class="gv" d="M10 62 A50 50 0 0 1 110 62" stroke="url(#tepg)" pathLength="100"/>
        <g class="nd" style="--a:${(-90 + gpos * 180).toFixed(1)}deg"><line x1="60" y1="62" x2="60" y2="22"/><circle cx="60" cy="62" r="6"/></g></svg>
        <div class="gn"><b>${tn(cur)}</b><small>kr/kWh</small></div><div class="gl"><span>${tn(vmin)}</span><span>${tn(vmax)}</span></div></div>
      <div class="nt"><b>${sm[0]}</b><small>${sm[1]}</small>
        ${best ? (inBest ? `<span class="cdc go">${ti("leaf", 14, 2)}Billigste timer er i gang nu · til ${tt(new Date(best.e))}</span>` : `<span class="cdc">${ti("clock", 14, 2)}Billigst om <b data-at="${best.s}">${cdTxt(best.s)}</b> · kl. ${W(best.s)}</span>`) : ""}</div></div>`;
    // B) Tidslinje 24 t.
    const hrOk = (hrs) => (s, dur) => {
      if (!hrs) return true;
      const d0 = new Date(s).setHours(0, 0, 0, 0), a = d0 + hrs[0] * 36e5, b = d0 + hrs[1] * 36e5;
      return hrs[0] <= hrs[1] ? s >= a && s + dur <= b : s >= a || s + dur <= b;
    };
    const cfgDev = Array.isArray(C.advice?.devices), devs = (cfgDev ? C.advice.devices : TEP_DEV).filter((d) => cfgDev || this._h.states[d.entity] || this._h.states[d.running]);
    const plans = [];
    for (const d of devs) {
      const kwh = parseFloat(this.A(d.entity, "kwh_pr_koersel")) || d.kwh || 1, min = parseFloat(this.A(d.entity, "varighed_min")) || d.minutes || 120, dur = min * 6e4;
      const base = { d, kwh, min, dur, icon: TI[d.icon] ? d.icon : "bolt", nm: this.esc(d.name || d.entity) };
      if (d.running && this._h.states[d.running]?.state === "on") { plans.push({ ...base, st: "run" }); continue; }
      const b0 = this.avgOver(all, now, dur), cands = this.scan(all, dur, now, hrOk(d.hours)), bst = cands.reduce((m, c) => !m || c.avg < m.avg - 1e-9 ? c : m, null);
      if (!b0 || !bst) { plans.push({ ...base, st: "none" }); continue; }
      const nowOk = hrOk(d.hours)(now, dur), cNow = b0.avg * kwh, cBest = bst.avg * kwh, save = cNow - cBest;
      const wait = bst.s - now > 9e5 && (!nowOk || save >= Math.max(0.3, cNow * 0.06));
      plans.push({ ...base, st: wait ? "wait" : "go", cNow, cBest, save, bst, nowOk, hrs: d.hours });
    }
    const waits = plans.filter((x) => x.st === "wait").length;
    const pins = plans.filter((x) => x.st === "wait" || x.st === "go").map((x) => ({ x: X(x.st === "go" ? now : x.bst.s), w: X((x.st === "go" ? now : x.bst.s) + x.dur) - X(x.st === "go" ? now : x.bst.s), icon: x.icon, st: x.st }));
    pins.sort((a, b) => a.x - b.x); const lanes = []; pins.forEach((p) => { let l = 0; while (lanes[l] != null && p.x - lanes[l] < 9) l++; lanes[l] = p.x; p.l = l; });
    const lo = vmin - (vmax - vmin) * 0.35, hgt = (v) => Math.max(12, Math.min(100, ((v - lo) / (vmax - lo || 1)) * 100));
    const ticks = []; for (let k = Math.ceil(t0 / 36e5) * 36e5; k < t1; k += 36e5) { const hr = new Date(k).getHours(); if (hr % 3 === 0) ticks.push(`<span style="left:${X(k).toFixed(2)}%">${String(hr).padStart(2, "0")}</span>`); }
    const bracket = (w, cls) => (w ? `<div class="br ${cls}" style="left:${X(w.s).toFixed(2)}%;width:${(X(w.e) - X(w.s)).toFixed(2)}%"></div>` : "");
    const chBlocks = ch ? ch.blocks.filter((b2) => b2.e > t0 && b2.t < t1).map((b2) => `<i style="left:${X(b2.t).toFixed(2)}%;width:${Math.max(0.6, X(b2.e) - X(b2.t)).toFixed(2)}%"></i>`).join("") : "";
    h += `<div class="sl">De næste 24 timer</div><div class="tl">
      ${pins.length ? "" : "<style>.tl .pins{height:6px}</style>"}<div class="pins">${pins.map((p) => `<span class="pin ${p.st}" style="left:${p.x.toFixed(2)}%;--l:${p.l}">${ti(p.icon, 13, 1.9)}</span>`).join("")}</div>
      <div class="rib">${view.map((p) => `<i style="left:${X(p.t).toFixed(2)}%;width:${Math.max(0.2, X(p.e) - X(p.t)).toFixed(2)}%;height:${hgt(p.p).toFixed(0)}%;background:${LEVEL_COL[this.level(p.p)]}${p.f ? ";opacity:.55" : ""}"></i>`).join("")}${bracket(best, "good")}${bracket(worst, "bad")}<b class="nowl"></b></div>
      ${chBlocks ? `<div class="evl">${chBlocks}</div>` : ""}
      <div class="tx">${ticks.join("")}</div></div>`;
    // C) Billigste / dyreste 3 timer med nedtælling.
    if (best && worst) h += `<div class="win2">
      <div class="w2" style="--c:var(--good)"><small>${ti("leaf", 13, 2)}Billigste 3 timer${this.dayWord(best.s, now)}</small><b>${tt(new Date(best.s))}–${tt(new Date(best.e))}</b><span>Ø ${tn(best.avg)} kr · ${pct(best.avg)}</span>${best.s > now ? `<em>om <i data-at="${best.s}">${cdTxt(best.s)}</i></em>` : "<em>i gang nu</em>"}</div>
      <div class="w2" style="--c:var(--bad)"><small>${ti("peak", 13, 2)}Dyreste 3 timer${this.dayWord(worst.s, now)}</small><b>${tt(new Date(worst.s))}–${tt(new Date(worst.e))}</b><span>Ø ${tn(worst.avg)} kr · ${pct(worst.avg)}</span>${worst.s > now ? `<em>om <i data-at="${worst.s}">${cdTxt(worst.s)}</i></em>` : "<em>i gang nu</em>"}</div></div>`;
    // D) Et kort pr. maskine.
    const cards = plans.map((x, i) => {
      const facts = `${tn(x.kwh, 1)} kWh · ${tm(x.min)}`, ic = ti(x.icon, 22, 1.7);
      const head = (badge) => `<div class="dvh"><div class="dvi"><svg class="dvr" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21"/></svg>${ic}</div><div class="dvt"><b>${x.nm}</b><small>${facts}</small></div><span class="dvs">${badge}</span></div>`;
      if (x.st === "run") return `<div class="dv run" style="--c:var(--acc);--i:${i}">${head("Kører")}<div class="dvc"><span>Kører nu</span><b>I gang</b></div><div class="runbar"><i></i></div></div>`;
      if (x.st === "none") return `<div class="dv none" style="--c:var(--mut);--i:${i}">${head("–")}<div class="dvc"><span>Priser mangler</span></div></div>`;
      const mx = Math.max(x.cNow, x.cBest, 0.01);
      const cmp = `<div class="dvb"><div><span>Nu</span><div class="bb"><i class="n" style="width:${((x.cNow / mx) * 100).toFixed(1)}%"></i></div><b>${tn(x.cNow)} kr</b></div><div><span>${x.st === "go" ? "Bedst" : tt(new Date(x.bst.s))}</span><div class="bb"><i class="b" style="width:${((x.cBest / mx) * 100).toFixed(1)}%"></i></div><b>${tn(x.cBest)} kr</b></div></div>`;
      if (x.st === "go") return `<div class="dv go" style="--c:var(--good);--i:${i}">${head("Start nu")}<div class="dvc"><span>Godt tidspunkt</span><b>Start nu</b><small>færdig ca. kl. ${tt(new Date(now + x.dur))}</small></div>${cmp}</div>`;
      return `<div class="dv wait" style="--c:var(--warn);--i:${i}">${head("Vent")}<div class="dvc"><span>Start om</span><b data-at="${x.bst.s}">${cdTxt(x.bst.s)}</b><small>kl. ${W(x.bst.s)} · færdig ${tt(new Date(x.bst.e))}${x.bst.fc ? " · prognose" : ""}${!x.nowOk && x.hrs ? ` · må køre kl. ${String(x.hrs[0]).padStart(2, "0")}–${String(x.hrs[1]).padStart(2, "0")}` : ""}</small></div>${cmp}${x.save > 0.05 ? `<span class="spar">${ti("leaf", 12, 2.2)}spar ${tn(x.save)} kr</span>` : ""}</div>`;
    });
    if (ch) {
      const first = ch.blocks[0], lastB = ch.blocks[ch.blocks.length - 1], hold = this.holdText(ch);
      const soc = Number.isFinite(ch.soc) ? ch.soc : NaN, tg = Number.isFinite(ch.target) ? ch.target : NaN;
      cards.push(`<div class="dv car${ch.charging ? " charging" : ""}" style="--c:${hold && !first ? "var(--warn)" : "var(--ev)"};--i:${cards.length}">
        <div class="dvh"><div class="dvi"><svg class="dvr" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21"/></svg>${ti("car", 22, 1.7)}</div><div class="dvt"><b>${this.esc(ch.name)}</b><small>${first ? `${tn(ch.kwh, 1)} kWh · ${tn(ch.cost)} kr` : `ingen kvarterer under ${tn(ch.limit?.price)} kr`}</small></div><span class="dvs">${ch.charging ? "Lader" : first ? "Plan" : "Venter"}</span></div>
        <div class="dvc"><span>${ch.charging ? "Lader nu" : first ? "Lader om" : "Venter"}</span><b ${!ch.charging && first && first.t > now ? `data-at="${first.t}"` : ""}>${ch.charging ? "I gang" : first ? (first.t > now ? cdTxt(first.t) : "nu") : "–"}</b><small>${first ? `kl. ${tt(new Date(first.t))}–${tt(new Date(lastB.e))}${this.dayWord(first.t, now)}` : "over prisgrænsen"}${Number.isFinite(ch.save) && ch.save > 0.5 ? ` · spar ${tn(ch.save)} kr` : ""}</small></div>
        ${Number.isFinite(soc) ? `<div class="socb"><i style="width:${Math.max(0, Math.min(100, soc))}%"></i>${Number.isFinite(tg) ? `<u style="left:${Math.max(0, Math.min(100, soc))}%;width:${Math.max(0, tg - soc)}%"></u>` : ""}<span>${Math.round(soc)} %${Number.isFinite(tg) ? ` → ${Math.round(tg)} %` : ""}</span></div>` : ""}
        ${this.holdRow(ch)}</div>`);
    }
    if (cards.length) h += `<div class="sl">Dine enheder</div><div class="dvs-grid">${cards.join("")}</div>`;
    // huset
    const tips = [];
    if (worst && (worst.avg > mean * 1.15 || worst.avg > (best?.avg || 0) * 1.4)) tips.push(['peak', 'var(--bad)', `<b>Undgå ${tt(new Date(worst.s))}–${tt(new Date(worst.e))}${this.dayWord(worst.s, now)}</b> (${tn(worst.avg)} kr/kWh). Udskyd ovn, kogeplade, varmtvand og anden tung brug.`]);
    else tips.push(['leaf', 'var(--good)', '<b>Ingen markante prispidser</b> de næste 24 timer – brug strøm som du plejer.']);
    if (best && worst && (best.avg < mean * .9 || best.avg < worst.avg * .75)) tips.push(['heat', 'var(--acc)', `<b>Varme og varmtvand:</b> lad varmepumper, gulvvarme og varmtvandsbeholder varme op ${tt(new Date(best.s))}–${tt(new Date(best.e))}${this.dayWord(best.s, now)}, og skru ned i de dyre timer.`]);
    if (C.charge && !ch && best) tips.push(['car', 'var(--ev)', `<b>Elbil:</b> lad ${tt(new Date(best.s))}–${tt(new Date(best.e))}${this.dayWord(best.s, now)}, hvor strømmen er billigst – eller slå ladeplanen til.`]);
    if (waits) tips.push(['clock', 'var(--warn)', '<b>Udskudt start:</b> sæt maskinerne til at starte senere (eller lav en automation), så kører de selv, når strømmen er billigst.']);
    h += `<div class="sl">Tip til huset</div><div class="tps">${tips.map((t, i) => `<div class="tp2" style="--c:${t[1]};--i:${i}"><span>${ti(t[0], 17)}</span><div>${t[2]}</div></div>`).join('')}</div>`;
    h += `<div class="af">Beregnet ud fra hver enheds typiske forbrug og kørselstid, fordelt jævnt over kørslen.${this.s(C.tomorrow)?.state === 'off' ? ' Morgendagens priser er ikke offentliggjort endnu (kommer typisk omkring kl. 13) – kom tilbage så for flere billige timer.' : ''}</div>`;
    put(frame(h, sub));
  }
  // Planlagte store forbrugere (Claude AI, 2026-12-02; bruger: "marker i grafen, hvornår bilen og andre store planlagte forbrugere
  // kører"). Bilens plan fra EV Ledger (charge.plan) vises også før bilen er sat til – så er den svagere; andre forbrugere kun med
  // en rigtig plan (attributten blocks), aldrig gættet. Blokke med under 20 min imellem tegnes som ét bånd.
  planned(ch) {
    const P = this.cfg.planned; if (!this._h) return [];
    const out = [], now = Date.now();
    // Sparetilstand (Claude AI, 2026-12-03): its plan is shown by default when the integration is there (power_save: false hides it,
    // power_save: <entity> picks another plan sensor).
    const add = (id, name, icon, extra = {}) => {
      const bl = this._h.states[id]?.attributes?.blocks; if (!Array.isArray(bl)) return;
      const blocks = bl.map(b => ({ t: Date.parse(b.start), e: Date.parse(b.end) })).filter(b => Number.isFinite(b.t) && Number.isFinite(b.e) && b.e > now).sort((a, b) => a.t - b.t);
      const runs = []; for (const b of blocks) { const l = runs[runs.length - 1]; if (l && b.t - l.e < 20 * 6e4) l.e = Math.max(l.e, b.e); else runs.push({ ...b }); }
      // Sparetilstand (Claude AI, 2026-12-03): perioder[].niveauer = niveauet i hver del af perioden → båndet farves pr. niveau
      const lv = planLevels(this._h.states[id]?.attributes?.perioder), base = id.replace(/^sensor\./, '').replace(/_plan$/, '');
      const da = this._h.states[`sensor.${base}_dele`]?.attributes || {};
      const col = { ...levelColors(levelNames(this._h.states[id]?.attributes?.niveauer, da.niveauer)), ...(da.niveau_farver || {}) };
      const lvName = (n) => da.niveau_navne?.[n] || psName(n);
      if (runs.length) out.push({ id, name, icon, blocks, runs, lv, col, lvName, ...extra });
    };
    const ps = this.cfg.power_save === false ? null : typeof this.cfg.power_save === 'string' ? this.cfg.power_save : 'sensor.sparetilstand_plan';
    const psOn = ps && this._h.states[ps]?.attributes?.perioder && !(Array.isArray(P) && P.some(x => x?.entity === ps));
    if (!P && !psOn) return [];
    const c = this.cfg.charge;
    if (P && c?.plan) { const mode = (c.mode && this._h.states[c.mode]?.state) || this._h.states[c.plan]?.attributes?.mode;
      if (!!ch && this.plugOn(ch) && mode && !['off', 'manual', 'unknown', 'unavailable'].includes(mode)) add(c.plan, c.name || 'Bilen', 'car', { car: true, live: !!ch && this.plugOn(ch) }); }
    if (Array.isArray(P)) for (const x of P) if (x?.entity && x.entity !== c?.plan) add(x.entity, x.name || this._h.states[x.entity]?.attributes?.friendly_name || 'Plan', TI[x.icon] ? x.icon : 'bolt');
    if (psOn) add(ps, 'Sparetilstand', 'leaf');
    return out;
  }
  // "Næste billige periode" (Claude AI, 2026-12-02): det næste sammenhængende stykke på mindst en time med de billigste priser de
  // næste 24 timer (hver pris med sin egen længde – kvarter eller time). Billigst = i det laveste prisniveau og højst 10 % (mindst
  // 15 øre) over den laveste pris; findes der ikke en hel time dér, vides grænsen lidt ad gangen op til niveauets loft. Er man
  // allerede i stykket, står der, hvor længe det varer.
  nextCheap(all, now) {
    const fut = all.filter(p => p.e > now && p.t < now + 24 * 36e5).sort((a, b) => a.t - b.t); if (!fut.length) return null;
    const L = Math.min(...fut.map(p => this.level(p.p))), inL = fut.filter(p => this.level(p.p) === L), lo = Math.min(...inL.map(p => p.p)), top = Math.max(...inL.map(p => p.p));
    const long = r => r && r.e - r.t >= 36e5 - 1000, fin = r => ({ ...r, L, avg: r.s / r.d, f: fut.some(q => q.f && q.t < r.e && q.e > r.t) });
    for (let k = 0; k < 40; k++) {
      const lim = Math.min(top, lo + Math.max(.15, lo * .1) * (1 + k * .5)); let run = null;
      for (const p of fut) {
        const a = Math.max(p.t, now), d = p.e - a;
        if (this.level(p.p) !== L || p.p > lim + 1e-9) { if (long(run)) return fin(run); run = null; continue; }
        if (run && p.t - run.e < 1000) { run.e = p.e; run.s += p.p * d; run.d += d; continue; }
        if (long(run)) return fin(run);
        run = { t: a, e: p.e, s: p.p * d, d };
      }
      if (long(run)) return fin(run);
      if (lim >= top) break;
    }
    return null;
  }
  mkTick() {
    const tw = this._tw, el = this.$('ov'); if (!tw || !el || !this._mk) return;
    const now = Date.now(), pos = t => Math.max(0, Math.min(100, (t - tw.t0) / (tw.t1 - tw.t0) * 100));
    this._mk.forEach((m, i) => { const c = Math.max(m.a, Math.min(m.z, now)), pm = el.querySelector(`.plm[data-i="${i}"]`), pp = el.querySelector(`.plpast[data-i="${i}"]`);
      if (pm) { const pc2 = m.pieces.find(x => x.n && c >= x.t && c < x.e) || m.pieces.find(x => x.n && x.e >= c) || m.pieces.find(x => x.n);
        pm.style.left = `${Math.max(1.5, Math.min(98.5, pos(c)))}%`; pm.style.opacity = now >= m.z ? 0 : 1; if (pc2?.n) pm.style.setProperty('--lvc', m.col[pc2.n] || 'var(--ev)'); }
      if (pp) { const l = pos(m.a); pp.style.left = `${l}%`; pp.style.width = `${Math.max(0, pos(Math.min(now, m.z)) - l)}%`; } });
  }
  nxRow(all, plans, now) {
    const el = this.$('nx'); if (!el) return;
    const hm = d => (d.getMinutes() ? tt(d) : String(d.getHours()).padStart(2, '0'));
    let h = '';
    if (this.cfg.next_cheap) { const w = this.nextCheap(all, now);
      if (w) { const a = new Date(w.t), b = new Date(w.e);
        const txt = w.t <= now + 6e4 ? `Billigste strøm nu – til kl. ${hm(b)}` : `Næste billige periode${this.dayWord(w.t, now)} kl. ${hm(a)}–${hm(b)}`;
        h += `<span class="nc" style="--c:${LEVEL_COL[w.L]}" title="${LEVEL_NAME[w.L]} · snit ${tn(w.avg)} kr/kWh${w.f ? ' · prognose' : ''}">${ti('leaf', 12, 2)}<span>${txt}</span><b>${tn(w.avg)} kr</b></span>`; } }
    for (const p of plans) { const r = p.runs.find(x => x.e > now); if (!r) continue; const last = p.runs.filter(x => x.t < r.t + 24 * 36e5).pop();
      const when = `${r.t <= now ? 'nu' : `${this.dayWord(r.t, now).trim() ? this.dayWord(r.t, now).trim() + ' ' : ''}${tt(new Date(r.t))}`}–${tt(new Date(last.e))}`;
      const segs = runPieces(Math.max(r.t, now), last.e, p.lv).filter(x => x.n), lvTxt = segs.map(x => `${p.lvName(x.n).toLowerCase()} ${tt(new Date(x.t))}–${tt(new Date(x.e))}`).join(', ');
      const bar = segs.length ? `<i class="plv" aria-hidden="true">${segs.map(x => `<i style="flex:${x.e - x.t};background:${p.col[x.n] || 'var(--ev)'}"></i>`).join('')}</i>` : '';
      const lv0 = segs[0]?.n, lvB = lv0 ? ` <b style="color:${p.col[lv0] || 'var(--ev)'}">${this.esc(p.lvName(lv0).toLowerCase())}</b>` : '';
      const idle = p.car && !p.live, nm = idle ? 'Billigst at lade' : p.name;
      h += `<span class="pl${idle ? ' wait' : ''}${segs.length ? ' lvl' : ''}" title="${idle ? `${this.esc(p.name)}: billigst at lade ${when} – bilen er ikke sat til, så der er ingen ladning planlagt` : `${this.esc(p.name)}: ${p.car ? 'ladning planlagt' : 'planlagt'} ${when}`}${lvTxt ? ` · ${this.esc(lvTxt)}` : ''}">${ti(p.icon, 12, 2)}<span>${this.esc(nm)}${idle ? '' : lvB}${idle ? ':' : ''} ${when}${idle ? ' – bilen er ikke sat til' : ''}</span>${bar}</span>`; }
    if (el._v !== h) { el._v = h; el.innerHTML = h; } el.classList.toggle('on', !!h);
  }
  chart(ch) {
    const C = this.cfg, { act, lastA, all } = this.slots(); const pc = this.$('pc');
    const plans = this.planned(ch); this.nxRow(all, plans, Date.now());
    if (!all.length) { this.set('ov', '<div class="empty">Ingen prisdata endnu</div>'); return; }
    // Vinduet går fra lidt før nu, men aldrig før den første pris eller efter den sidste – ingen tom plads i siderne (Claude AI, 2026-10-13)
    const first = Math.min(...all.map(p => p.t)), last = Math.max(...all.map(p => p.e));
    const now = Date.now(), mode = this._pm || '24', t0 = Math.max(first, now - (mode === '24' ? 2 : 3) * 36e5), t1 = Math.min(last, mode === '24' ? now + 24 * 36e5 : mode === '48' ? now + 48 * 36e5 : last);
    const pk = this._ps + mode + all.length + '|' + Math.floor(now / 9e5) + '|' + pc.clientWidth + 'x' + pc.clientHeight + (this._ek || '') + '|' + plans.map(p => p.id + p.live + p.runs.map(r => r.t + '-' + r.e).join()).join();
    if (pk === this._pk) return; this._pk = pk;
    let pts = all.filter(p => p.e > t0 && p.t < t1);
    if (mode === '7') { const hr = {}; for (const p of pts) { const h = Math.floor(p.t / 36e5); (hr[h] = hr[h] || { t: h * 36e5, e: h * 36e5 + 36e5, s: 0, n: 0, f: p.f }).s += p.p; hr[h].n++; hr[h].f = hr[h].f && p.f; }
      pts = Object.values(hr).map(h => ({ t: h.t, e: h.e, p: h.s / h.n, f: h.f })).sort((a, b) => a.t - b.t); }
    if (!pts.length) return;
    const gb = parseFloat(getComputedStyle(pc).getPropertyValue('--gb')) || 16;
    const vmax = Math.max(...pts.map(p => p.p)), vmin = Math.min(...pts.map(p => p.p)), max = vmax * 1.06, min = Math.min(vmin * .9, vmin - .05), W = 1000, H = 100, base = 100;
    const X = t => (t - t0) / (t1 - t0) * W, Y = v => 8 + (1 - (v - min) / (max - min)) * (H - 14);
    const inCh = p => ch && ch.blocks.some(b => b.t < p.e && b.e > p.t);
    // Dyr ladning (Claude AI, 2026-10-15; bruger: "bare de bobler … hvis den er dyr skal de skifte farve og vis at der er et billigere
    // tidspunkt"): over EV Ledgers prisgrænse, eller over dagens snit +10 % uden grænse
    const meanP = this.n(C.mean), thr = ch?.limit ? (ch.limit.over ? ch.limit.price : Infinity) : this.levels().dear, dear = p => p.p >= thr;
    // MEGET dyr strøm (bruger, 2026-10-16: "animeres noget når strømmen er MEGET dyr"): 45 % over dagens snit, eller den
    // øverste sjettedel af prisspændet uden snit – kun nu og fremover
    const LV = this.levels(), vd = LV.very_dear, veryDear = p => p.p >= vd && p.e > now;
    const line = arr => arr.map((p, i) => `${i ? 'L' : 'M'}${X((p.t + p.e) / 2).toFixed(1)} ${Y(p.p).toFixed(1)}`).join('');
    // Linjens højde på et vilkårligt tidspunkt og arealet under linjen for ét kvarter: væsken følger linjen i linjevisning
    // i stedet for trappetrin (Claude AI, 2026-10-16; bruger: "linjegrafen også med samme ting som søjlebaren reagerer på")
    const mids = pts.map(p => [(p.t + p.e) / 2, Y(p.p)]);
    const yAt = t => { if (t <= mids[0][0]) return mids[0][1]; for (let i = 1; i < mids.length; i++) if (t <= mids[i][0]) { const [ta, ya] = mids[i - 1], [tb, yb] = mids[i]; return ya + (yb - ya) * (t - ta) / ((tb - ta) || 1); } return mids[mids.length - 1][1]; };
    const lineBar = p => { const x = Math.max(0, X(p.t)); return { x, w: Math.max(.5, Math.min(W, X(p.e)) - x), y: Math.min(yAt(Math.max(t0, p.t)), Y(p.p), yAt(Math.min(t1, p.e))), p }; };
    // Sammenhængende kvarterer som ét areal: hvert kvarter for sig gav lodrette sømme i Safari (Claude AI, 2026-10-16)
    const runsOf = ps => { const out = []; for (const p of [...ps].sort((a, b) => a.t - b.t)) { const r = out[out.length - 1]; if (r && p.t - r[r.length - 1].e < 1000) r.push(p); else out.push([p]); } return out; };
    const areaRun = ps => { const a = Math.max(t0, ps[0].t), b = Math.min(t1, ps[ps.length - 1].e), top = [[a, yAt(a)], ...ps.map(p => (p.t + p.e) / 2).filter(m => m > a && m < b).map(m => [m, yAt(m)]), [b, yAt(b)]];
      return `M${X(a).toFixed(2)} ${base}${top.map(([t, y]) => `L${X(t).toFixed(2)} ${y.toFixed(1)}`).join('')}L${X(b).toFixed(2)} ${base}Z`; };
    const isBar = this._ps === 'bar', calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Luft mellem søjlerne. Prognosens timesøjler får samme luft i forhold til bredden som kvartererne, så de ikke flyder
    // sammen til én blok (Claude AI, 2026-11-02). I 7-dages visningen er alle søjler timer og beholder den faste luft.
    const gap0 = mode === '48' ? .3 : mode === '7' ? .4 : .7, bgap = p => (mode !== '7' && p.e - p.t > 9e5 + 1e3 ? Math.max(gap0, (X(p.e) - X(p.t)) * .14) : gap0);
    const A1 = pts.filter(p => !p.f), F1 = pts.filter(p => p.f); if (A1.length && F1.length) F1.unshift(A1[A1.length - 1]);
    const cs = getComputedStyle(this), cv = n => cs.getPropertyValue(n).trim();
    const cG = cv('--good') || '#6be3a8', cW = cv('--warn') || '#e8c37e', cB = cv('--bad') || '#ff9e7a', cE = cv('--ev') || '#b7a4ff';
    const cX = cv('--xbad') || '#ff4d8d', cN = cv('--normal') || '#c9d66b';
    // Søjlerne efter de faste niveauer: billig grøn, normal lysegrøn, dyr gul, meget dyr rød, ekstremt dyr magenta
    const tone = v => [cG, cN, cW, cB, cX][this.level(v)];
    let g = `<defs><linearGradient id="pl" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">${[[LV.extreme, cX], [LV.very_dear, cB], [LV.dear, cW], [LV.cheap, cN], [-1e9, cG]].map(([v, c], i, a) => { const o = (y) => Math.max(0, Math.min(1, y / H)).toFixed(3); const top = i ? o(Y(a[i - 1][0])) : '0', bot = o(Y(v)); return `<stop offset="${top}" stop-color="${c}"/><stop offset="${bot}" stop-color="${c}"/>`; }).join('')}</linearGradient>
      <linearGradient id="pa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cW}" stop-opacity=".28"/><stop offset="1" stop-color="${cW}" stop-opacity="0"/></linearGradient></defs>`;
    const evBars = [];
    if (this._ps === 'bar') {
      pts.forEach((p, i) => { const x = Math.max(0, X(p.t)), w = Math.max(.5, Math.min(W, X(p.e)) - x - bgap(p)), y = Y(p.p), past = p.e <= now, evp = inCh(p); if (evp) evBars.push({ x, w, y, x2: dear(p) });
        g += `<rect x="${x.toFixed(2)}" y="${y.toFixed(1)}" width="${w.toFixed(2)}" height="${(base - y).toFixed(1)}" rx="1.5" fill="${tone(p.p)}" opacity="${past ? .25 : p.f ? .45 : .9}" style="transform-origin:${x}px ${base}px;animation:barin .7s cubic-bezier(.16,1,.3,1) ${Math.min(i * 6, 900)}ms both"/>`; });
    } else {
      if (A1.length) { const d = line(A1); g += `<path d="${d}L${X((A1[A1.length - 1].t + A1[A1.length - 1].e) / 2)} ${base}L${X((A1[0].t + A1[0].e) / 2)} ${base}Z" fill="url(#pa)" class="fadein"/><path d="${d}" fill="none" stroke="url(#pl)" stroke-width="2.4" vector-effect="non-scaling-stroke" stroke-linejoin="round" class="draw"/>`; }
      if (F1.length > 1) g += `<path d="${line(F1)}" fill="none" stroke="url(#pl)" stroke-width="1.6" stroke-dasharray="4 5" vector-effect="non-scaling-stroke" opacity=".7" class="fadein"/>`;
      // ladeplanen som bobler under linjen, også i linjevisning – væsken følger linjen
      pts.forEach(p => { if (!inCh(p)) return; evBars.push({ ...lineBar(p), x2: dear(p) }); });
      // Den kommende del af linjen lever (Claude AI, 2026-10-16; bruger: "animationen i linje graf er heller ikke super"): et lysglimt
      // med blød hale løber hen ad linjen, et svagt skær glider over arealet, og den billigste og dyreste kommende pris pulserer.
      // Glødet er lagdelte streger frem for et blur-filter, så kioskskærmen ikke skal regne det om i hvert billede.
      const fut = pts.filter(p => p.e > now);
      if (fut.length > 2 && !calm) { const sx = Math.max(.1, pc.clientWidth / W), sy = Math.max(.1, (pc.clientHeight - gb) / H);
        const fd = line(fut), xs = X((fut[0].t + fut[0].e) / 2), xe = X((fut[fut.length - 1].t + fut[fut.length - 1].e) / 2), tail = Math.max(60, (xe - xs) * .16);
        const dur = Math.max(6, Math.min(14, fut.length / 10)).toFixed(1), sweep = (a, b) => `<animate attributeName="x1" values="${(xs - tail + a).toFixed(1)};${(xe + b).toFixed(1)};${(xe + b).toFixed(1)}" keyTimes="0;.8;1" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="x2" values="${(xs + a).toFixed(1)};${(xe + tail + b).toFixed(1)};${(xe + tail + b).toFixed(1)}" keyTimes="0;.8;1" dur="${dur}s" repeatCount="indefinite"/>`;
        g += `<defs><linearGradient id="cm" gradientUnits="userSpaceOnUse" x1="${xs - tail}" y1="0" x2="${xs}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".82" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>${sweep(0, 0)}</linearGradient>
          <linearGradient id="sh" gradientUnits="userSpaceOnUse" x1="${xs - tail}" y1="0" x2="${xs}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>${sweep(-tail * .3, -tail * .3)}</linearGradient>
          <linearGradient id="shg" gradientUnits="userSpaceOnUse" x1="0" y1="${Math.min(...fut.map(p => Y(p.p))).toFixed(1)}" x2="0" y2="${base}"><stop offset="0" stop-color="${cW}" stop-opacity=".42"/><stop offset="1" stop-color="${cW}" stop-opacity="0"/></linearGradient>
          <mask id="shm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${base}"><rect x="0" y="0" width="${W}" height="${base}" fill="url(#sh)"/></mask>
          <clipPath id="arc"><path d="${fd}L${xe.toFixed(1)} ${base}L${xs.toFixed(1)} ${base}Z"/></clipPath></defs>
          <g clip-path="url(#arc)" style="pointer-events:none"><rect x="0" y="0" width="${W}" height="${base}" fill="url(#shg)" mask="url(#shm)"/></g>
          ${[[9, .12], [5.5, .28], [2.6, 1]].map(([w, o]) => `<path d="${fd}" fill="none" stroke="url(#cm)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity="${o}" style="pointer-events:none"/>`).join('')}`;
        const lo = fut.reduce((m, p) => (p.p < m.p ? p : m)), hi = fut.reduce((m, p) => (p.p > m.p ? p : m));
        for (const [p, col, k] of [[lo, cG, 0], [hi, cB, 1]]) { if (hi.p - lo.p < .05) break; const cx = X((p.t + p.e) / 2), cy = Y(p.p), r0 = 3, r1 = 13, d2 = 2.6, b2 = (k * 1.3).toFixed(1);
          g += `<g style="pointer-events:none">${[0, d2 / 2].map(off => `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(r0 / sx).toFixed(2)}" ry="${(r0 / sy).toFixed(2)}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke" opacity="0"><animate attributeName="rx" values="${(r0 / sx).toFixed(2)};${(r1 / sx).toFixed(2)}" dur="${d2}s" begin="${(+b2 + off).toFixed(2)}s" repeatCount="indefinite"/><animate attributeName="ry" values="${(r0 / sy).toFixed(2)};${(r1 / sy).toFixed(2)}" dur="${d2}s" begin="${(+b2 + off).toFixed(2)}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".9;0" dur="${d2}s" begin="${(+b2 + off).toFixed(2)}s" repeatCount="indefinite"/></ellipse>`).join('')}
            <ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(3.2 / sx).toFixed(2)}" ry="${(3.2 / sy).toFixed(2)}" fill="${col}" stroke="#fff" stroke-width="1.2" vector-effect="non-scaling-stroke"/></g>`; } }
    }
    // Indflyvning kun ved første tegning og ved skift af visning; en ny højde (fx når forsiden fylder ud til navbaren)
    // tegner bare om, så grafen ikke ser ud til at loade to gange (Claude AI, 2026-10-12).
    const ak = this._ps + mode, anim = this._ak !== ak; this._ak = ak;
    // Boblende væske (Claude AI, 2026-10-13): ladetiden i lilla, ellers det billigste vindue i grønt. Søjlerne fyldes, og boblerne
    // stiger op over søjlen (højere op, så det er let at se). viewBox'en strækkes ulige, så boblerne tegnes som ellipser.
    const groups = evBars.length ? [{ bars: evBars.filter(b => !b.x2), col: cE, id: 'ev' }, { bars: evBars.filter(b => b.x2), col: cE, id: 'evx', hot: cB }].filter(q => q.bars.length) : [];
    let liq = [], liqCol = cE, liqId = 'ev', bsTop = null;
    if (!evBars.length) { const fut = act.filter(p => p.t >= now - 9e5); let best = null; const win = Math.max(1, Math.round(3 * 36e5 / ((fut[0]?.e - fut[0]?.t) || 9e5)));
      for (let i = 0; i + win <= fut.length; i++) { const a2 = fut.slice(i, i + win).reduce((s2, p) => s2 + p.p, 0) / win; if (!best || a2 < best.a) best = { a: a2, t: fut[i].t, e: fut[i + win - 1].e }; }
      if (best) { liq = pts.filter(p => p.t < best.e && p.e > best.t).map(p => { if (!isBar) return lineBar(p); const x = Math.max(0, X(p.t)); return { x, w: Math.max(.5, Math.min(W, X(p.e)) - x - bgap(p)), y: Y(p.p) }; }); liqCol = '#2ee6d6'; liqId = 'bs'; } }
    if (liq.length) groups.push({ bars: liq, col: liqCol, id: liqId });
    // Dyr ladning (Claude AI, 2026-10-15; bruger: "grafen er ikke så pæn"): samme lilla væske, der glider over i rødt
    // øverst, og bobler i væskens egne lyse toner i stedet for hvide/grå.
    for (const { bars: liq, col: liqCol, id: liqId, hot } of groups) {
      const sx = Math.max(.1, pc.clientWidth / W), sy = Math.max(.1, (pc.clientHeight - gb) / H);
      let seed = liq.length * 7 + Math.floor(liq[0].x); const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
      const rise = H * .32, topY = Math.min(...liq.map(b => b.y)), tint = `color-mix(in srgb,${hot || liqCol} 45%,#fff)`;
      if (liqId === 'bs') bsTop = topY - rise * .75; // mærket BILLIGST står lige over boblerne
      g += `<defs><clipPath id="${liqId}c">${runsOf(liq.filter(b => b.p).map(b => b.p)).map(r => `<path d="${areaRun(r)}"/>`).join('')}${liq.filter(b => !b.p).map(b => `<rect x="${b.x.toFixed(2)}" y="${b.y.toFixed(1)}" width="${b.w.toFixed(2)}" height="${(base - b.y).toFixed(1)}" rx="1.5"/>`).join('')}</clipPath>
        ${hot ? `<linearGradient id="${liqId}l" gradientUnits="userSpaceOnUse" x1="0" y1="${topY.toFixed(1)}" x2="0" y2="${base}"><stop offset="0" stop-color="${hot}"/><stop offset=".7" stop-color="${liqCol}"/><stop offset="1" stop-color="${liqCol}" stop-opacity=".92"/></linearGradient>` : `<linearGradient id="${liqId}l" gradientUnits="userSpaceOnUse" x1="0" y1="${topY.toFixed(1)}" x2="0" y2="${base}"><stop offset="0" stop-color="${liqCol}" stop-opacity="1"/><stop offset="1" stop-color="${liqCol}" stop-opacity="${isBar ? .92 : .35}"/></linearGradient>`}</defs><g clip-path="url(#${liqId}c)"><rect x="0" y="0" width="${W}" height="${base}" fill="url(#${liqId}l)"/>
        <rect x="0" y="0" width="${W}" height="${base}" fill="#fff" opacity="0"><animate attributeName="opacity" values="0;.14;0" dur="3.2s" repeatCount="indefinite"/></rect></g>`;
      liq.forEach((b) => { const n = Math.max(2, Math.round((base - b.y) / 16)); for (let k = 0; k < n; k++) {
        const r = 1.8 + rnd() * 2.4, cx = b.x + b.w * (.2 + rnd() * .6), dur = (2.8 + rnd() * 3).toFixed(2), delay = (rnd() * 4.5).toFixed(2), top = Math.max(3, b.y - rise * (.35 + rnd() * .65));
        g += `<ellipse cx="${cx.toFixed(2)}" cy="${base}" rx="${(r / sx).toFixed(2)}" ry="${(r / sy).toFixed(2)}" style="fill:${k % 3 ? tint : (hot || liqCol)}" opacity="0"><animate attributeName="cy" from="${base}" to="${top.toFixed(1)}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.6;.5;0" keyTimes="0;.15;.75;1" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/></ellipse>`; } });
    }
    const hotP = pts.filter(veryDear);
    if (hotP.length && !calm) {
      const sx = Math.max(.1, pc.clientWidth / W), sy = Math.max(.1, (pc.clientHeight - gb) / H);
      let hs = hotP.length * 13 + Math.floor(X(hotP[0].t)); const hr = () => ((hs = (hs * 9301 + 49297) % 233280) / 233280);
      g += `<defs><linearGradient id="hotg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cB}" stop-opacity=".75"/><stop offset="1" stop-color="${cB}" stop-opacity=".05"/></linearGradient></defs>`;
      // under linjen pulserer hver dyr strækning som ét areal (ellers ligner det striber)
      if (!isBar) for (const r of runsOf(hotP)) g += `<path d="${areaRun(r)}" fill="url(#hotg)" opacity="0" style="pointer-events:none"><animate attributeName="opacity" values="0;.85;0" dur="1.8s" repeatCount="indefinite"/></path>`;
      hotP.forEach((p, i) => {
        const x = Math.max(0, X(p.t)), w = Math.max(.5, Math.min(W, X(p.e)) - x - (isBar ? bgap(p) : 0));
        // søjlerne pulserer som en bølge
        const top = isBar ? Y(p.p) : lineBar(p).y;
        if (isBar) g += `<rect x="${x.toFixed(2)}" y="${top.toFixed(1)}" width="${w.toFixed(2)}" height="${(base - top).toFixed(1)}" rx="1.5" fill="url(#hotg)" opacity="0" style="pointer-events:none"><animate attributeName="opacity" values="0;.85;0" dur="1.8s" begin="${((i % 6) * .22).toFixed(2)}s" repeatCount="indefinite"/></rect>`;
        if (i % (mode === '24' ? 1 : 3)) return; // gnister fra toppen – færre i de lange visninger
        const r = 1.4 + hr() * 1.4, cx = x + w * (.25 + hr() * .5), dur = (1.6 + hr() * 1.4).toFixed(2), delay = (hr() * 2).toFixed(2), up = Math.max(2, top - H * (.12 + hr() * .14));
        g += `<ellipse cx="${cx.toFixed(2)}" cy="${top.toFixed(1)}" rx="${(r / sx).toFixed(2)}" ry="${(r / sy).toFixed(2)}" fill="${i % 2 ? '#ffb347' : cB}" opacity="0" style="pointer-events:none"><animate attributeName="cy" from="${top.toFixed(1)}" to="${up.toFixed(1)}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.95;0" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/></ellipse>`;
      });
      if (!isBar) { // den dyre del af linjen lyser rødt og pulserer
        const runs = []; for (const p of pts) { const last = runs[runs.length - 1]; if (veryDear(p)) { if (last && last.open) last.ps.push(p); else runs.push({ ps: [p], open: true }); } else if (last) last.open = false; }
        for (const r of runs) { const i0 = pts.indexOf(r.ps[0]), i1 = pts.indexOf(r.ps[r.ps.length - 1]), seg = pts.slice(Math.max(0, i0 - 1), Math.min(pts.length, i1 + 2));
          g += `<path d="${line(seg)}" fill="none" stroke="${cB}" stroke-width="4.5" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".5" style="filter:drop-shadow(0 0 5px ${cB});pointer-events:none"><animate attributeName="opacity" values=".25;1;.25" dur="1.4s" repeatCount="indefinite"/></path>`; }
      }
    }
    const svg = this.$('svg'); svg.classList.toggle('still', !anim); this.$('days').classList.toggle('still', !anim); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = g; this._smil?.apply();
    // overlay
    let ov = ''; const day0 = new Date(t0); day0.setHours(0, 0, 0, 0);
    for (let d = new Date(day0.getTime() + 864e5); d.getTime() < t1; d = new Date(d.getTime() + 864e5)) { const x = X(d.getTime()) / W * 100;
      ov += `<div style="position:absolute;left:${x}%;top:0;bottom:var(--gb);border-left:1px dashed color-mix(in srgb,var(--ink) 14%,transparent)"></div>${x > 92 ? '' : `<div class="dl" style="left:${x}%">${d.toLocaleDateString('da-DK', { weekday: 'short' })}${d.getTime() >= lastA ? ' · prognose' : ''}</div>`}`; }
    if (ch) { const merged = []; for (const b of ch.blocks) { const l = merged[merged.length - 1]; if (l && b.t - l.e < 20 * 6e4) l.e = Math.max(l.e, b.e); else merged.push({ ...b }); }
      const vis = merged.filter(b => b.e > t0 && b.t < t1), wid = vis.reduce((m, b, i) => (b.e - b.t > (vis[m]?.e - vis[m]?.t || 0) ? i : m), 0);
      // Stregen i bunden følger hver ladeperiode for sig, så en pause mellem to perioder ikke får lilla under sig
      // (Claude AI, 2026-10-15; bruger: "Hvorfor er der lilla under den grønne"); mærket står over den længste samlede del.
      const hotIn = b => pts.some(p => p.t < b.e && p.e > b.t && inCh(p) && dear(p));
      for (const b of ch.blocks) { if (b.e <= t0 || b.t >= t1) continue; const l = Math.max(0, X(b.t) / W * 100), r = Math.min(100, X(b.e) / W * 100);
        ov += `<div class="chg${hotIn(b) ? ' x' : ''}" style="left:${l}%;width:${Math.max(.6, r - l)}%"></div>`; }
      const lb = vis[wid];
      if (lb) { const l = Math.max(0, X(lb.t) / W * 100), r = Math.min(100, X(lb.e) / W * 100), hot = hotIn(lb);
        ov += `<div class="chg lbl${hot ? ' x' : ''}" style="left:${l}%;width:${Math.max(.6, r - l)}%"><span>${ti('bolt', 9, 2.4)}${hot ? 'DYR LADNING' : 'LADER'}</span></div>`; }
      // Billigere tidspunkt for den dyre del: det bedste om dagen og det bedste om natten (to niveauer), når de er tydeligt billigere
      const ex = all.filter(p => p.e > now && inCh(p) && dear(p)), led = ch.limit?.cheaper;
      if (led && ch.limit.over && !ch.limit.wait) for (const w of led) { if (w.t >= t1 || w.e <= t0) continue; const l = Math.max(0, X(w.t) / W * 100), r = Math.min(100, X(w.e) / W * 100);
        ov += `<div class="band cheaper" style="left:${l}%;width:${Math.max(.6, r - l)}%"><span>BILLIGERE ${tt(new Date(w.t))} · ${tn(Number(w.price))}</span></div>`; }
      else if (ex.length && !ch.limit) { const dur = ex.reduce((a, p) => a + p.e - Math.max(p.t, now), 0), xa = ex.reduce((a, p) => a + p.p * (p.e - Math.max(p.t, now)), 0) / dur;
        const sorted = [...all].sort((a, b) => a.t - b.t), wins = this.scan(sorted, dur, now, () => true, 40).filter(w => w.e <= t1 && w.avg <= xa - Math.max(.1, xa * .08) && (!ch.limit || w.avg <= ch.limit.price) && !ch.blocks.some(b => b.t < w.e && b.e > w.s));
        const dayW = w => { const h = new Date(w.s).getHours(); return h >= 8 && h < 17; }, best = arr => arr.reduce((m, c) => (!m || c.avg < m.avg ? c : m), null);
        for (const w of [best(wins.filter(dayW)), best(wins.filter(w => !dayW(w)))]) { if (!w) continue; const l = Math.max(0, X(w.s) / W * 100), r = Math.min(100, X(w.e) / W * 100);
          ov += `<div class="band cheaper" style="left:${l}%;width:${Math.max(.6, r - l)}%"><span>BILLIGERE ${tt(new Date(w.s))} · ${tn(w.avg)}</span></div>`; } } }
    else { const fut = act.filter(p => p.t >= now - 9e5); let best = null; const win = Math.max(1, Math.round(3 * 36e5 / ((fut[0]?.e - fut[0]?.t) || 9e5)));
      for (let i = 0; i + win <= fut.length; i++) { const a = fut.slice(i, i + win).reduce((s2, p) => s2 + p.p, 0) / win; if (!best || a < best.a) best = { a, t: fut[i].t, e: fut[i + win - 1].e }; }
      if (best && best.t >= t0 && best.e <= t1) { const l = Math.max(0, X(best.t) / W * 100), r = Math.min(100, X(best.e) / W * 100); ov += `<div class="band" style="left:${l}%;width:${r - l}%;background:none;box-shadow:none"><span style="color:#2ee6d6${bsTop != null ? `;top:${Math.max(4, bsTop / H * (pc.clientHeight - gb) - 22).toFixed(0)}px` : ''}">BILLIGST</span></div>`; } }
    // MEGET DYRT og BILLIGST kun når hele perioden står i grafen; en periode, der fortsætter ud over grafens kant, er svær at aflæse
    // (Claude AI, 2026-10-18; bruger: "Det meget dyrt badge skal først komme når man kan se hele perioden"). En dyr periode skal have
    // en start og en slutning inde i grafen; den kan godt være i gang nu, når dens start står i grafens historik.
    { const hot = p => p.p >= vd, runs = []; for (const p of pts) { const last = runs[runs.length - 1]; if (hot(p)) { if (last && last.e >= p.t - 1) last.e = p.e; else runs.push({ s: p.t, t: Math.max(p.t, now), e: p.e }); } }
      // Perioden er hele prisbakken over dagens snit omkring den meget dyre top; den skal begynde og slutte inde i grafen, og
      // der skal være priser efter den (ellers ved man ikke, om den fortsætter).
      const hill = p => p.p >= LV.dear;
      const stretch = r => { let i = all.findIndex(p => p.t >= r.s - 1), j = all.findIndex(p => p.t >= r.e - 1); if (i < 1 || j < 0) return null;
        while (i > 0 && hill(all[i - 1])) i--; while (j < all.length && hill(all[j])) j++; return i > 0 && j < all.length ? { s: all[i].t, e: all[j].t } : null; };
      const whole = runs.filter(r => { if (r.e <= now) return false; const st = stretch(r); return !!st && st.s > t0 && st.e <= t1; });
      const big = whole.reduce((m, r) => (!m || r.e - r.t > m.e - m.t ? r : m), null);
      if (big && big.t < t1) { const l = Math.max(0, X(big.t) / W * 100), r = Math.min(100, X(big.e) / W * 100);
        const top = Math.max(...all.filter(p => p.t < big.e && p.e > big.s).map(p => p.p)), xt = top >= LV.extreme;
        ov += `<div class="band hot${xt ? ' xt' : ''}" style="left:${l}%;width:${Math.max(.6, r - l)}%"><span>${ti('peak', 9, 2.4)}${xt ? 'EKSTREMT DYRT' : 'MEGET DYRT'}</span></div>`; } }
    // planlagte forbrugere: et svagt bånd pr. kørsel og et lille ikon over den længste; bilen, der er sat til, har sin egen
    // tegning ovenfor (lilla væske og LADER), så den får kun båndet, når den endnu ikke er sat til
    // Sparetilstand-ikonet er en fremdriftsmarkør (Claude AI, 2026-12-03; bruger: "den skal følge med tiden"): midt i en igangværende
    // periode står den ved nu og glider videre hvert 15. sekund; før perioden ved starten, efter den skjules den. Det passerede stykke
    // af bundlinjen dæmpes let. Bilens ikon er uændret (midt over den længste kørsel).
    this._mk = []; this._tw = { t0, t1 };
    for (const p of plans) { if (p.car && p.live) continue; const vis = p.runs.filter(r => r.e > t0 && r.t < t1); if (!vis.length) continue;
      const prog = !p.car && p.lv.length > 0;
      const big = prog ? (vis.find(r => r.t <= now && r.e > now) || vis[0]) : vis.reduce((m, r) => (r.e - r.t > m.e - m.t ? r : m));
      for (const r of vis) { const a = Math.max(r.t, t0), z = Math.min(r.e, t1), mid = (r.t + r.e) / 2;
        for (const pc2 of runPieces(a, z, p.lv)) { const l = Math.max(0, X(pc2.t) / W * 100), rr = Math.min(100, X(pc2.e) / W * 100), icon = !prog && r === big && pc2.t <= Math.max(a, Math.min(z, mid)) && pc2.e >= Math.max(a, Math.min(z, mid));
          ov += `<div class="pln${p.car ? ' car' : ''}${p.car && !p.live ? ' wait' : ''}${pc2.n ? ' pslv' : ''}" style="left:${l}%;width:${Math.max(.3, rr - l)}%${pc2.n ? `;--lvc:${p.col[pc2.n] || 'var(--ev)'}` : ''}">${icon ? `<span>${ti(p.icon, 11, 2.2)}</span>` : ''}</div>`; } }
      if (prog) { const i = this._mk.length, a = Math.max(big.t, t0), z = Math.min(big.e, t1);
        this._mk.push({ a, z, pieces: runPieces(a, z, p.lv), col: p.col });
        ov += `<div class="plpast" data-i="${i}"></div><div class="plm" data-i="${i}"><span>${ti(p.icon, 11, 2.2)}</span></div>`; } }
    const nx = X(now) / W * 100, cp = all.find(p => p.t <= now && p.e > now);
    if (cp) ov += `<div class="now" style="left:${nx}%"></div><div class="nd" style="left:${nx}%;top:${Y(cp.p) / H * (pc.clientHeight - gb)}px"></div>`;
    this.$('ov').innerHTML = ov;
    this.mkTick(); if (this._mk.length && !this._mkT) this._mkT = setInterval(() => this.mkTick(), 15000);
    // Mærkerne står midt over deres periode, men aldrig ude over grafens kanter (Claude AI, 2026-10-16; bruger: "billigst er uden for billedet")
    { const box = pc.getBoundingClientRect(); if (box.width) for (const sp of this.$('ov').querySelectorAll('.band span, .chg.lbl span, .pln span')) {
      const b = sp.getBoundingClientRect(), over = b.right - (box.right - 4), under = box.left + 4 - b.left;
      if (over > 0) sp.style.marginLeft = `${-over}px`; else if (under > 0) sp.style.marginLeft = `${under}px`; } }
    const tip = this.$('tip');
    pc.onpointermove = pc.onpointerdown = e => { const b = pc.getBoundingClientRect(), t = t0 + (e.clientX - b.left) / b.width * (t1 - t0), p = pts.find(q => q.t <= t && q.e > t); if (!p) { tip.style.opacity = 0; return; }
      tip.innerHTML = `${new Date(p.t).toLocaleString('da-DK', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}${p.f ? ' · prognose' : ''}<br><b>${tn(p.p)} kr</b> · ${LEVEL_NAME[this.level(p.p)].toLowerCase()}${inCh(p) ? ` · <em>bilen lader${dear(p) ? ' – dyrt' : ''}</em>` : ''}${plans.filter(q => !(q.car && q.live) && q.runs.some(b => b.t < p.e && b.e > p.t)).map(q => { const x = (q.lv || []).find(v => v.t <= Math.max(p.t, Math.min(t, p.e - 1)) && v.e > Math.max(p.t, Math.min(t, p.e - 1)));
        return x ? `<br><em class="pt2" style="--ev:${q.col[x.n] || 'var(--ev)'}">${this.esc(q.name)}: ${this.esc(q.lvName(x.n).toLowerCase())} ${tt(new Date(x.t))}–${tt(new Date(x.e))}</em>` : `<br><em class="pt2">${this.esc(q.name)}${q.car ? ': billigst at lade (bilen er ikke sat til)' : ' kører (planlagt)'}</em>`; }).join('')}`;
      // Skiltet måles og holdes inde i kortet; er der ikke plads over punktet, står det under (Claude AI, 2026-10-18; den faste 70 px-klemme var for smal til lange skilte)
      const c = pc.closest('.c').getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight, py = Y(p.p) / H * (b.height - gb);
      tip.style.left = Math.max(c.left - b.left + tw / 2 + 4, Math.min(c.right - b.left - tw / 2 - 4, e.clientX - b.left)) + 'px'; tip.style.top = py + 'px';
      tip.style.transform = b.top + py - th * 1.1 < c.top + 4 ? 'translate(-50%,12px)' : ''; tip.style.opacity = 1; };
    pc.onpointerleave = () => tip.style.opacity = 0;
    // dage
    const days = {}; for (const p of all) { const d = new Date(p.t); d.setHours(0, 0, 0, 0); const k = d.getTime(); (days[k] = days[k] || { k, s: 0, n: 0, min: 1e9, f: true }); days[k].s += p.p; days[k].n++; days[k].min = Math.min(days[k].min, p.p); days[k].f = days[k].f && p.f; }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const dl = Object.values(days).filter(d => d.k >= today.getTime()).sort((a, b) => a.k - b.k).slice(0, 7).map(d => ({ ...d, avg: d.s / d.n }));
    const dmax = Math.max(...dl.map(d => d.avg)), dmin = Math.min(...dl.map(d => d.avg)), bi = dl.findIndex(d => d.avg === dmin);
    this.$('days').innerHTML = dl.map((d, i) => { const r = (d.avg - dmin * .8) / (dmax - dmin * .8 || 1), c = d.avg === dmin ? 'var(--good)' : r > .8 ? 'var(--bad)' : 'var(--warn)';
      return `<div class="day ${i === bi ? 'best' : ''} ${d.f ? 'fc' : ''}" style="animation-delay:${i * 50}ms" title="${d.f ? 'Prognose' : 'Faktisk pris'} · laveste ${tn(d.min)} kr"><span>${i === 0 ? 'I dag' : new Date(d.k).toLocaleDateString('da-DK', { weekday: 'short' })}</span>
        <div class="col"><b style="width:${Math.max(12, r * 100)}%;background:${c};animation-delay:${i * 70}ms"></b></div><strong>${tn(d.avg)}</strong></div>`; }).join('');
  }
}
if (!customElements.get('th-electricity-price-card')) customElements.define('th-electricity-price-card', ThElectricityPriceCard);
window.customCards = window.customCards || [];
if (!window.customCards.some(c => c.type === 'th-electricity-price-card')) window.customCards.push({ type: 'th-electricity-price-card', name: 'TH elpris', description: 'Elpris fra Strømligning med graf, sammensætning, billigste vindue og bilens ladeplan', preview: true });
console.info(`%c TH-ELPRIS %c ${TEP_VER} `, 'background:#e8c37e;color:#15110a;font-weight:700', 'color:#e8c37e');
