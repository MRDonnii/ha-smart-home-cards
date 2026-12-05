/* TH Kamera – UniFi Protect: live kameraer + hændelser med klip
 * type: custom:th-camera-card
 * cameras: [camera.x, …]   valgfri – ellers alle UniFi Protect-kameraer (platform: unifiprotect)
 * exclude: [camera.x, …]   kameraer der ikke skal vises (alle kanaler af kameraet), og deres hændelser
 * live_tiles: true  – fliserne viser live video (WebRTC, kameraets laveste kanal) som i UniFi Protect; false = stillbilleder
 * max_live: hvor mange fliser der må køre live på én gang (standard 16); kun fliser, der er på skærmen
 * tile_player: rtc (standard) | ha  – fliserne afspiller live med kortets egen WebRTC (kun video, ingen ekstra HLS); ha = HA's afspiller
 * order: [camera.x, …]  – valgfri rækkefølge (Claude AI, 2026-11-27); de nævnte kameraer først i den rækkefølge, resten efter navn
 * fast_streams: { suffix: _fast, hd_suffix: _fast_hd }  – valgfri (Claude AI, 2026-11-27): ekstra kameraer pr. kamera
 *         (camera.<navn><suffix>, fx en generisk kamera-entitet fra en forvarmet restream som Scrypted/go2rtc), der bruges til
 *         fliserne, stillbillederne og live i den lille afspiller; <hd_suffix> til live i den store visning. Optagelser og
 *         hændelser kommer stadig fra optageren. Findes et ekstra kamera ikke, bruges kameraets egne kanaler som før.
 * refresh: sekunder mellem stillbilleder (standard 3, eller 5 ved mere end 8 kameraer)
 * concurrency: hvor mange kameraer der hentes hændelser fra ad gangen (standard 5)
 * nvr: { storage_entity, capacity_entity, uptime_entity, cpu_entity, temp_entity, memory_entity, hdd_entities: [] }  – optagerens status
 * quick_links: [{ name, subtitle, icon, navigation_path }]  – genveje under kameraerne
 * layout: auto (standard) – bred skærm: live til venstre, afspiller og seneste hændelser til højre (lige så høj som
 *         kameraerne); smal skærm: kun live, og et tryk på et kamera åbner afspilleren i fuld skærm.
 *         playback – afspilleren og hændelserne som hele siden (?cam=camera.x&t=<ms eller ISO> åbner et kamera på et tidspunkt).
 * Afspilleren (player.js): tidslinje med hændelser, spol ved at trække, zoom, ±10 s, forrige/næste hændelse, 1–8×, dato, live.
 * Med integrationen protect_playback hentes lav kvalitet først og høj kvalitet bagefter (Claude AI, 2026-10-26).
 * Del af Smart Home Cards fra 2.1.0 (Claude AI, 2026-10-26): hurtigere med mange kameraer – hændelser hentes parallelt og vises,
 * efterhånden som hvert kamera svarer, det trykkede kamera først; de seneste hændelser huskes i browseren, så listen står klar
 * med det samme; fliserne bruger mellemkanalen, live bruger den højeste.
 * Stor visning (2.6.0, Claude AI, 2026-11-03; bruger: "en funktion hvor jeg kan trykke på et kamera også bliver det stort, med
 * mulighed for at skifte mellem kamera i bunden"): et tryk på et kamera åbner det stort over hele skærmen med de andre kameraer
 * i en række i bunden; ‹ › og tastaturets ←/→ skifter, ✕, Esc og telefonens tilbage-knap lukker. Hændelser åbner som før.
 */
import './player.js';
import { withEntry } from "../../shared/entry-auto.js"; // entry animation on every view entry (Claude AI, 2026-12-05)

const VC_VER = '2.6.0';
const VC_CACHE = 'th-camera-card:events';
const SIGN_FOR = 86400;            // signerede miniaturer gælder et døgn …
const SIGN_OK = 20 * 3600e3;       // … og genbruges i 20 timer
const VC_I = {
  prev: '<path d="M15 18l-6-6 6-6"/>', next: '<path d="M9 18l6-6-6-6"/>',
  cam: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="m16 11 5-3v8l-5-3"/>', person: '<circle cx="12" cy="7" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  car: '<path d="M4 15.5V12l2-4.6c.3-.8 1-1.4 1.9-1.4h8.2c.9 0 1.6.6 1.9 1.4L20 12v3.5"/><path d="M3 15.5h18v2.5H3z"/><circle cx="7.5" cy="18.2" r="1.6"/><circle cx="16.5" cy="18.2" r="1.6"/>',
  paw: '<circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="6.5" r="1.8"/><circle cx="17" cy="9" r="1.8"/><path d="M8.5 17c0-2.5 1.6-5 3.5-5s3.5 2.5 3.5 5c0 1.6-1.5 2.5-3.5 2.5s-3.5-.9-3.5-2.5Z"/>',
  motion: '<path d="M4 12h3l2-5 3 10 2-5h6"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4Z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  play: '<path d="M8 5v14l11-7Z" fill="currentColor"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', live: '<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
};
const vci = (k, s = 16, sw = 1.7) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none">${VC_I[k] || ''}</svg>`;
const vce = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const vct = d => `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
const TYPES = { person: ['Person', 'person', '#ff9e7a'], vehicle: ['Bil', 'car', '#8ed1ff'], animal: ['Dyr', 'paw', '#6be3a8'], ring: ['Ringede', 'bell', '#e8c37e'], motion: ['Bevægelse', 'motion', '#b7a4ff'] };
const typeOf = title => { const t = (title || '').toLowerCase(); return /person|face/.test(t) ? 'person' : /vehicle|car|license/.test(t) ? 'vehicle' : /animal/.test(t) ? 'animal' : /ring|doorbell/.test(t) ? 'ring' : 'motion'; };
const thumbOk = e => !!e.thumbS && Date.now() - (e.thumbAt || 0) < SIGN_OK;

const VC_CSS = `
:host{display:block;--ink:#f4f1ea;--mut:rgba(244,241,234,.56);--faint:rgba(244,241,234,.3);--hair:rgba(244,241,234,.09);--gold:#e8c37e;--emer:#6be3a8;--coral:#ff9e7a;--red:#ff6b7d;--ice:#8ed1ff;
  color:var(--ink);-webkit-font-smoothing:antialiased;padding:12px 0 var(--th-camera-bottom,100px)}
/* HA's visning lægger selv luft til iPhonens statuslinje – ikke en gang til her */
@media(max-width:1100px){:host{padding:10px 10px 112px}}
@media(max-width:480px){:host{padding:4px 4px 112px}.p{padding:10px!important}}
/* Telefon (Claude AI, 2026-11-27; bruger: kamerabillederne må gerne være større på mobilen og ikke have luft ud til siden af
   containeren): kamerapanelet uden ramme og indre luft, så billederne går helt ud til kanten. */
@media(max-width:640px){:host{padding-left:0;padding-right:0}.p.pcams{padding:0!important;background:none;box-shadow:none;border-radius:0}
  .p.pcams .hd{padding:6px 12px 0;margin-bottom:8px}.p.pcams .cams{gap:6px}.p.pcams .cam{border-radius:10px}
  .g > .p:not(.pcams){margin:0 6px}}
*{box-sizing:border-box}button{font:inherit;color:inherit}
.g{display:grid;grid-template-columns:1fr;gap:8px;align-items:start}
/* PC: højre kolonne (afspiller + hændelser) er lige så høj som kameraerne, og listen fylder resten (bruger 2026-10-26) */
.g.wide{grid-template-columns:minmax(0,1fr) minmax(400px,34%);align-items:stretch}
.side{display:flex;flex-direction:column;gap:8px;min-width:0;contain:size;min-height:min(760px,calc(100dvh - 130px))}
.side .ev{flex:1 1 auto;min-height:0}
.plp{padding:12px;flex:none}
.g.pb.wide{grid-template-columns:minmax(0,1fr) 380px;align-items:stretch}
/* Optagelser på PC: hændelserne er præcis lige så høje som afspilleren og ruller indeni */
.g.pb.wide .ev{contain:size;min-height:0}
.g.pb:not(.wide) .plp{position:sticky;top:env(safe-area-inset-top,0px);z-index:5;background:#0a0c11}
@media (max-height:600px){.g.pb:not(.wide) .plp,.sh-pl{position:static!important}}
#pc{margin-bottom:10px}
.p{position:relative;border-radius:24px;padding:16px;background:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.015)),rgba(12,14,20,.74);
  box-shadow:0 26px 50px -36px #000,inset 0 0 0 1px var(--hair),inset 0 1px 0 rgba(255,255,255,.05);animation:in .8s cubic-bezier(.16,1,.3,1) both;min-width:0}
@keyframes in{from{opacity:0;transform:translateY(12px);filter:blur(6px)}}
.hd{display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap}
.hd .k{font-size:10px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:var(--mut)}.hd h2{margin:2px 0 0;font-size:17px;font-weight:500}
.chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:99px;font-size:11px;font-weight:600;color:var(--c,var(--emer));background:color-mix(in srgb,var(--c,var(--emer)) 12%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c,var(--emer)) 26%,transparent)}
.chip i{width:6px;height:6px;border-radius:50%;background:currentColor;animation:bl 1.6s infinite}@keyframes bl{50%{opacity:.25}}
.cams{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
@media(max-width:640px){.cams{grid-template-columns:1fr}}
.cam{appearance:none;border:0;padding:0;cursor:pointer;position:relative;overflow:hidden;border-radius:14px;aspect-ratio:16/9;background:#05060a;text-align:left;
  box-shadow:inset 0 0 0 1px var(--hair);animation:in .8s cubic-bezier(.16,1,.3,1) both;transition:box-shadow .5s}
/* Glimt, til det første billede er der */
.cam::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(255,255,255,.02),rgba(255,255,255,.07),rgba(255,255,255,.02));background-size:200% 100%;animation:sk 1.4s infinite}
/* Ingen løft ved hover: flisen flyttede sig væk fra musen ved kanten og blinkede (bruger 2026-10-26) */
.cam:hover{box-shadow:inset 0 0 0 1px rgba(232,195,126,.45),0 24px 50px -24px #000}
.cam img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:opacity .5s,transform 8s ease,filter .4s}
.cam img:not([src]){opacity:0}
.cam:hover img{transform:scale(1.06)}
/* Live: stillbilledet sløres bag videoen, så kameraer med et andet format (fx 4:3) får en rolig baggrund i stedet for et dobbeltbillede */
/* Mens et felt kører live, skifter stillbilledet uden animation: ellers så et hak i videoen ud som et langsomt zoom ud og ind (Claude AI, 2026-12-02). */
.cam.lvon img{transition:opacity .5s,filter .4s}.cam.lvon:not(.lvok):hover img{transform:none}
.cam.lvok img{filter:blur(16px) brightness(.55);transform:scale(1.12)}.cam .lv ha-camera-stream,.cam .lv .rtc{opacity:0;transition:opacity .35s ease}.cam.lvok .lv ha-camera-stream,.cam.lvok .lv .rtc{opacity:1}
.cam .lv .rtc,.cam .lv .hold{position:absolute;inset:0}.cam .lv .hold{width:100%;height:100%;object-fit:contain;display:block}.cam .lv .rtc video{width:100%;height:100%;object-fit:contain;display:block}
.cam .lv{position:absolute;inset:0;pointer-events:none}.cam .lv ha-camera-stream{display:block;width:100%;height:100%;--video-max-height:100%}
.cam .sh{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,.25),transparent 22%,transparent 50%,rgba(0,0,0,.82))}
.cam .rec{position:absolute;right:10px;top:10px;display:flex;align-items:center;gap:6px;padding:5px 9px;border-radius:99px;font-size:10px;font-weight:700;letter-spacing:.14em;background:rgba(0,0,0,.45);backdrop-filter:blur(8px)}
.cam .rec i{width:7px;height:7px;border-radius:50%;background:var(--red);box-shadow:0 0 8px var(--red);animation:bl 1.4s infinite}
/* Navn og seneste hændelse nederst – kameraets eget tidsstempel står øverst til venstre */
.cam .bot{position:absolute;left:10px;right:10px;bottom:10px;display:flex;align-items:flex-end;justify-content:space-between;gap:10px}
.cam .nm{display:flex;flex-direction:column;gap:2px;min-width:0;padding:6px 11px 6px 10px;border-radius:11px;background:rgba(10,12,18,.5);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}
.cam .nm b{display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;white-space:nowrap}
.cam .last{font-size:11px;color:rgba(255,255,255,.78);display:flex;align-items:center;gap:5px;white-space:nowrap}
.cam .cnt{flex:none;font-size:11px;font-weight:600;padding:4px 9px;border-radius:99px;background:rgba(255,255,255,.14);backdrop-filter:blur(6px)}
/* Registrering som lille mærke i hjørnet i stedet for REC (brugeren: det store mærke midt i billedet skjulte, hvad der skete) */
.cam .tag{position:absolute;right:10px;top:10px;display:flex;align-items:center;gap:6px;padding:5px 10px 5px 8px;border-radius:99px;font-weight:700;font-size:11px;
  background:color-mix(in srgb,var(--c) 90%,transparent);color:#140f08;box-shadow:0 6px 18px -6px var(--c);animation:pop .4s cubic-bezier(.2,1.6,.4,1)}
.cam.act .rec{display:none}
@keyframes pop{from{transform:scale(.6);opacity:0}}
.cam.act{box-shadow:inset 0 0 0 2px var(--c),0 0 40px -12px var(--c)}
.cam .pulse{position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 2px var(--c);animation:pl 1.6s ease-out infinite;pointer-events:none}@keyframes pl{to{box-shadow:inset 0 0 0 14px transparent}}
.ev{display:flex;flex-direction:column;min-height:0}
.flt{flex:none;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px;margin-bottom:8px;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent)}
.flt::-webkit-scrollbar{display:none}
.flt button{appearance:none;border:0;cursor:pointer;flex:none;display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:99px;font-size:11.5px;font-weight:600;color:var(--mut);
  background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 1px var(--hair);transition:all .3s}
.flt button:last-child{margin-right:22px}
.flt button.on{color:#15110a;background:var(--c,var(--gold));box-shadow:none}
.list{overflow-y:auto;scrollbar-width:thin;display:grid;gap:6px;padding-right:2px;flex:1;align-content:start;min-height:0}
.it{appearance:none;border:0;cursor:pointer;display:grid;grid-template-columns:96px 1fr;gap:12px;align-items:center;padding:6px;border-radius:15px;text-align:left;background:rgba(255,255,255,.03);
  transition:background .3s,transform .3s,box-shadow .3s}
.list.first .it,.it.fresh{animation:in .5s both}
.it:hover{background:rgba(255,255,255,.07);transform:translateX(2px)}
.it.on{background:rgba(232,195,126,.08);box-shadow:inset 0 0 0 1px rgba(232,195,126,.55)}
.it .th{position:relative;width:96px;aspect-ratio:16/10;border-radius:11px;overflow:hidden;background:#06070b}
.it .th img{width:100%;height:100%;object-fit:cover}
.it .th span{position:absolute;inset:0;display:grid;place-items:center;color:#fff;opacity:0;background:rgba(0,0,0,.35);transition:opacity .3s}.it:hover .th span{opacity:1}
.it b{display:block;font-size:13px;font-weight:500}.it small{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--mut);margin-top:3px}
.it .ty{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;font-weight:700;color:var(--c);margin-top:5px}
.day{font-size:10px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:var(--faint);margin:8px 2px 2px}
.empty{padding:26px 16px;text-align:center;color:var(--mut);font-size:13px;display:grid;justify-items:center;gap:10px}
.empty button{appearance:none;border:0;cursor:pointer;padding:7px 13px;border-radius:99px;font-size:12px;font-weight:600;color:#15110a;background:var(--gold)}
.skel{height:72px;border-radius:15px;background:linear-gradient(90deg,rgba(255,255,255,.03),rgba(255,255,255,.07),rgba(255,255,255,.03));background-size:200% 100%;animation:sk 1.4s infinite}@keyframes sk{to{background-position:-200% 0}}
@keyframes fd{from{opacity:0}}
/* Fuldskærm på telefonen: helt dækkende (intet skinner igennem), luft til statuslinjen i toppen */
.sheet{position:fixed;inset:0;z-index:1000;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:#030408;animation:fd .25s both;
  padding:0 10px max(24px,env(safe-area-inset-bottom))}
.sh-in{max-width:900px;margin:0 auto;display:flex;flex-direction:column;gap:10px}
.sh-top{position:sticky;top:0;z-index:3;display:flex;align-items:center;gap:8px;background:#030408;padding:calc(env(safe-area-inset-top,0px) + 14px) 0 4px}
.sh-top .x{flex:none;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.12);cursor:pointer;display:grid;place-items:center}
.sh-top .flt{margin:0;flex:1;min-width:0}
.sh-pl{position:sticky;top:calc(env(safe-area-inset-top,0px) + 60px);z-index:2;background:#030408;padding-bottom:6px}
/* Stor visning: kameraet så stort som skærmen tillader, de andre kameraer i en række i bunden (Claude AI, 2026-11-03) */
.vw{position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;background:#030408;animation:fd .2s both;
  padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left))}
.vw-top{flex:none;display:flex;align-items:center;gap:10px;padding:0 2px 8px}
.vw-top .x{flex:none;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff;cursor:pointer;display:grid;place-items:center}
.vw-top b{font-size:17px;font-weight:700;color:#fff;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vw-top span{margin-left:auto;font-size:12px;color:var(--mut);flex:none}
.vw-st{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center}
/* Plads til topbjælken, afspillerens egne knapper og tidslinje (~150 px) og kamerarækken */
.vw-pl{width:min(100%,calc((100dvh - 340px) * 16 / 9))}
.vw-nav{position:absolute;top:50%;transform:translateY(-50%);width:46px;height:46px;border-radius:50%;border:0;cursor:pointer;display:grid;place-items:center;
  color:#fff;background:rgba(10,12,18,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);z-index:2;opacity:.85}
.vw-nav:hover{opacity:1;background:rgba(10,12,18,.8)}.vw-nav.p{left:6px}.vw-nav.n{right:6px}
.vw-sp{flex:none;display:flex;gap:8px;overflow-x:auto;padding:10px 2px 2px;scrollbar-width:thin;-webkit-overflow-scrolling:touch}
.vw-sp button{flex:none;width:132px;border:0;padding:0;border-radius:11px;overflow:hidden;cursor:pointer;background:#11141b;position:relative;
  aspect-ratio:16/9;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);opacity:.72;transition:opacity .15s,box-shadow .15s}
.vw-sp button.on{opacity:1;box-shadow:inset 0 0 0 2px var(--accent,#e8c37e)}
.vw-sp button:hover{opacity:1}
.vw-sp img{width:100%;height:100%;object-fit:cover;display:block}
.vw-sp i{position:absolute;left:0;right:0;bottom:0;padding:10px 6px 4px;font-style:normal;font-size:10.5px;font-weight:600;color:#fff;text-align:left;
  background:linear-gradient(transparent,rgba(0,0,0,.75));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (max-width:640px){.vw-pl{width:100%}.vw-nav{width:40px;height:40px}}
/* Telefon på højkant: alle kameraer som et gitter i bunden i stedet for en række, der skal rulles */
@media (max-width:640px) and (orientation:portrait){.vw-sp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));overflow-x:hidden;overflow-y:auto;max-height:38dvh;align-content:start}
  .vw-sp button{width:auto}}
.sh-k{font-size:10px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:var(--mut);margin:4px 2px 0}
#nvr{margin-top:10px;display:grid;gap:8px}
.nvr .k{font-size:10px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:var(--mut);margin:0 2px 6px}
.nvc{display:flex;flex-wrap:wrap;gap:6px}
.nv{display:inline-flex;flex-direction:column;gap:1px;padding:7px 11px;border-radius:13px;background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 1px var(--hair)}
.nv small{font-size:10px;color:var(--mut);letter-spacing:.04em}.nv b{font-size:13.5px;font-weight:600;color:var(--c)}
.ql{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}
.ql button{appearance:none;border:0;cursor:pointer;display:flex;align-items:center;gap:10px;padding:11px 13px;border-radius:15px;text-align:left;background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 1px var(--hair);transition:background .3s}
.ql button:hover{background:rgba(255,255,255,.08)}.ql ha-icon{--mdc-icon-size:22px;color:var(--gold)}
.ql b{display:block;font-size:13px;font-weight:600}.ql small{display:block;font-size:11px;color:var(--mut);margin-top:2px}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

class ThCameraCard extends HTMLElement {
  setConfig(c) { this.cfg = { concurrency: 5, ...c }; this._key = null; }
  static getStubConfig() { return {}; }
  getCardSize() { return 10; }
  connectedCallback() {
    this._tick = setInterval(() => { this._refresh(); if (++this._n % 5 === 0 && this._h) this._renderTiles(); }, 1000); this._n = 0;
    this._evt = setInterval(() => { if (!document.hidden) this._loadEvents(); }, 60e3);
    if (!this._ro) this._ro = new ResizeObserver(([en]) => {
      this._w = en.contentRect.width; if (!this._h) return;
      // Ikke midt i fuldskærmsafspilleren (fx når telefonen drejes) – først når den lukkes.
      if (this._sheet || this._view || this._player?.hasAttribute('pfs') || document.fullscreenElement) { this._modeLater = true; return; }
      if (this._mode() !== this._lastMode) this._render();
    });
    this._ro.observe(this);
    this._loc ||= () => setTimeout(() => this._startPlayer(), 0);
    window.addEventListener('location-changed', this._loc);
    // Vist igen (HA tager visningernes kort ud og sætter dem ind igen): live-fliserne og billederne starter forfra.
    if (this._r && this._h && this._key) { this._liveTiles(); this._refresh(true); }
  }
  disconnectedCallback() {
    clearInterval(this._tick); clearInterval(this._evt); this._ro?.disconnect(); window.removeEventListener('location-changed', this._loc);
    this._stopTiles(); this._closeSheet(true); this._closeView(true);
  }
  set hass(h) {
    const first = !this._h; this._h = h;
    if (!this._r) { this._r = this.attachShadow({ mode: 'open' }); this._r.innerHTML = `<style>${VC_CSS}</style><div id="w"></div>`; this._ft = 'all'; this._fc = 'all'; this._signed = {};
      this._evVer = 0; this._nodesP = new Promise(r => { this._nodesR = r; }); this._frameP = new Promise(r => { this._frameR = r; }); }
    if (this._player) this._player.hass = h;
    if (first) {
      this._loadCache();
      // Findes integrationen protect_playback, kan afspilleren hente kameraets lave kanal først.
      ThCameraCard._pbP ||= h.callApi('GET', 'protect_playback/cameras').then(() => true, () => false);
      ThCameraCard._pbP.then(v => { this._pb = v; if (this._player?._o) this._player.setup(this._plOpts(this._player.hasAttribute('compact'))); });
      // Bredden kendes først efter layout – uden den ville kortet tegnes to gange (først forkert).
      setTimeout(() => { if (this._w == null) { this._w = this.getBoundingClientRect().width || window.innerWidth; this._render(); } }, 400);
    }
    else if (Date.now() - (this._hs || 0) > 60e3) { this._hs = Date.now(); this._r?.querySelectorAll('.cam .lv ha-camera-stream').forEach(v => { v.hass = h; }); }
    if (this._w != null && this._changed(h)) this._render();
    if (first) this._loadEvents();
  }
  // Kun de entiteter, kortet viser, tæller – HA kalder hass ved hver eneste tilstandsændring i huset.
  _changed(h) {
    if (!this._key || !this._rel) return true;
    const cur = this._rel.map(id => h.states[id]), prev = this._relV; this._relV = cur;
    return !prev || cur.some((s, i) => s !== prev[i]);
  }
  $(id) { return this._r.getElementById(id); }
  cams() {
    const st = this._h.states, ent = this._h.entities || {}, out = {};
    for (const id of Object.keys(st)) {
      if (!id.startsWith('camera.') || /_insecure|_package/.test(id)) continue;
      if (!this.cfg.cameras && (ent[id]?.platform || '') !== (this.cfg.platform || 'unifiprotect')) continue;
      if (this.cfg.cameras && !this.cfg.cameras.includes(id)) continue;
      const strip = x => String(x).replace(/_(high|medium|low)(_resolution_channel)?$/, '');
      if ((this.cfg.exclude || []).some(x => strip(x) === strip(id))) continue;
      const base = id.replace(/_(high|medium|low)(_resolution_channel)?$/, ''), rank = /_high/.test(id) ? 0 : /_medium/.test(id) ? 1 : /_low/.test(id) ? 2 : 0;
      if (!out[base] || rank < out[base].rank) out[base] = { ...(out[base] || {}), id, base, rank, name: (st[id].attributes.friendly_name || id).replace(/\s*-\s*UniFi Protect.*$/i, '').replace(/\s*-?\s*(High|Medium|Low|Høj|Mellem|Lav)( resolution channel| opløsning)?$/i, '').trim() };
      if (/_medium/.test(id) || (/_low/.test(id) && !out[base].tile)) out[base].tile = id;
      if (/_low/.test(id) || (/_medium/.test(id) && !out[base].live)) out[base].live = id;
    }
    const fs = this.cfg.fast_streams, suf = fs && (fs === true ? '_fast' : fs.suffix), hsuf = fs && (fs === true ? '_fast_hd' : fs.hd_suffix);
    return Object.values(out).map(c => {
      const r = { ...c, tile: c.tile || c.id, live: c.live || c.tile || c.id };
      // Forvarmet restream (fx Scrypted): starter straks og giver hurtige stillbilleder; optageren bruges stadig til optagelser.
      const f = suf && st[c.base + suf] ? c.base + suf : null, fh = hsuf && st[c.base + hsuf] ? c.base + hsuf : null;
      if (f) { r.tile = f; r.live = f; }
      if (fh) r.hd = fh;
      return r;
    }).sort((a, b) => this._rank(a) - this._rank(b) || a.name.localeCompare(b.name, 'da'));
  }
  // Placering efter `order` (et kamera kan nævnes med enhver af sine kanaler); ikke nævnte kommer bagefter.
  _rank(c) {
    const o = this.cfg.order; if (!Array.isArray(o) || !o.length) return 0;
    const strip = x => String(x).replace(/_(high|medium|low)(_resolution_channel)?$/, '');
    const i = o.findIndex(x => strip(x) === c.base); return i < 0 ? o.length : i;
  }
  live(base) {
    const st = this._h.states, b = base.replace('camera.', ''), on = e => st[e]?.state === 'on';
    const ev = st['event.' + b + '_motion_detection'], t = ev && !['unknown', 'unavailable'].includes(ev.state) ? new Date(ev.state) : null;
    return on('binary_sensor.' + b + '_person_detected') ? 'person' : on('binary_sensor.' + b + '_vehicle_detected') ? 'vehicle' : on('binary_sensor.' + b + '_animal_detected') ? 'animal'
      : on('binary_sensor.' + b + '_doorbell') ? 'ring' : t && Date.now() - t < 45e3 ? 'motion' : null;
  }
  // auto: bred = live + afspiller + hændelser, smal = kun live (afspilleren åbnes i fuld skærm); playback = afspilleren som side.
  // Lidt afstand mellem grænserne, så en scrollbar ikke kan få layoutet til at skifte frem og tilbage.
  _mode() {
    const w = this._w || window.innerWidth, was = /^(wide|pbw)$/.test(this._lastMode || ''), wide = was ? w >= 960 : w >= 1040;
    return this.cfg.layout === 'playback' ? (wide ? 'pbw' : 'pbn') : wide ? 'wide' : 'narrow';
  }
  _render() {
    const cams = this.cams(), w = this.$('w'), mode = this._mode(), key = mode + cams.map(c => c.id).join();
    if (key !== this._key) { this._key = key; this._lastMode = mode;
      if (!cams.length) { w.innerHTML = `<div class="p"><div class="hd"><div><div class="k">Kameraer</div><h2>UniFi Protect</h2></div></div><div class="empty">Ingen UniFi‑kameraer fundet endnu.</div></div>`; return; }
      const camsP = `<div class="p pcams"><div class="hd"><div><div class="k">Kameraer · UniFi Protect</div><h2>${cams.length} kameraer</h2></div><span style="margin-left:auto" id="stat"></span></div>
          <div class="cams">${cams.map((c, i) => `<button class="cam" data-b="${c.base}" data-id="${c.id}" data-tile="${c.tile}" data-live="${c.live}" style="animation-delay:${i * 70}ms"><img alt=""><div class="lv"></div><div class="sh"></div>
            <div class="rec"><i></i>REC</div><div class="tg"></div>
            <div class="bot"><span class="nm"><b>${vci('cam', 14)}${vce(c.name)}</b><span class="last">${vci('clock', 12)}<span>–</span></span></span><span class="cnt">–</span></div></button>`).join('')}</div>
          <div id="nvr"></div></div>`;
      const evP = `<div class="p ev" style="animation-delay:120ms"><div class="hd"><div><div class="k">Hændelser · seneste døgn</div><h2 id="evn">Henter…</h2></div></div>
          <div class="flt" id="ft"></div><div class="flt" id="fc"></div><div class="list first" id="list">${'<div class="skel"></div>'.repeat(5)}</div></div>`;
      const plP = (cams2) => `<div class="p plp">${cams2 ? '<div class="flt" id="pc"></div>' : ''}<div id="plbox"></div></div>`;
      this._closeSheet(true); this._closeView(true); this._modeLater = false;
      w.innerHTML = mode === 'wide' ? `<div class="g wide">${camsP}<div class="side">${plP(false)}${evP}</div></div>`
        : mode === 'narrow' ? `<div class="g narrow">${camsP}</div>`
          : `<div class="g pb ${mode === 'pbw' ? 'wide' : ''}">${plP(true)}${evP}</div>`;
      w.querySelectorAll('.cam').forEach(b => b.onclick = () => this._openCam(b.dataset.b));
      const n = this.cfg.nvr || {};
      this._rel = [...cams.flatMap(c => { const b = c.base.replace('camera.', ''); return [c.id, c.tile, `binary_sensor.${b}_person_detected`, `binary_sensor.${b}_vehicle_detected`,
        `binary_sensor.${b}_animal_detected`, `binary_sensor.${b}_doorbell`, `event.${b}_motion_detection`]; }),
        n.storage_entity, n.capacity_entity, n.uptime_entity, n.cpu_entity, n.temp_entity, n.memory_entity, ...(n.hdd_entities || [])].filter(Boolean);
      this._relV = null;
      const box = this.$('plbox'); if (box) { box.appendChild(this._pl(mode === 'wide')); this._startPlayer(); }
      this._renderFilters(); this._refresh(true); this._liveTiles(); if ((this._events || []).length) this._renderList();
    }
    this._renderTiles(); this._renderNvr();
  }
  // Pr. kamera: seneste hændelse og antal i dag – regnes én gang pr. ny hændelsesliste, ikke ved hver tilstandsændring.
  _stats() {
    const day = new Date().toDateString(); if (this._st?.ver === this._evVer && this._st.day === day) return this._st.m;
    const m = {}; for (const e of this._all || this._events || []) { const s = m[e.cam] ||= { last: e, today: 0 }; if (e.t.toDateString() === day) s.today++; }
    return (this._st = { ver: this._evVer, day, m }).m;
  }
  _renderTiles() {
    const w = this.$('w'); if (!w) return; const stats = this._stats(); let act = 0;
    const set = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };
    w.querySelectorAll('.cam').forEach(b => { const ty = this.live(b.dataset.b), T = ty && TYPES[ty]; if (ty) act++;
      b.classList.toggle('act', !!ty); b.style.setProperty('--c', T ? T[2] : 'transparent');
      const tg = b.querySelector('.tg'), h = T ? `<div class="pulse"></div><div class="tag">${vci(T[1], 13, 2.2)}${T[0]}</div>` : ''; if (tg._v !== h) { tg.innerHTML = h; tg._v = h; }
      const s = stats[b.dataset.b], loaded = this._loadedCams?.has(b.dataset.b);
      set(b.querySelector('.last span'), s ? `${TYPES[s.last.type][0]} ${vct(s.last.t)}` : loaded ? 'Ingen hændelser' : '–');
      set(b.querySelector('.cnt'), s || loaded ? `${s?.today || 0} i dag` : '–'); });
    const st = this.$('stat'); if (st) { const h = `<span class="chip" style="--c:${act ? 'var(--coral)' : 'var(--emer)'}"><i></i>${act ? `Aktivitet på ${act} kamera${act > 1 ? 'er' : ''}` : 'Alt roligt'}</span>`; if (st._v !== h) { st.innerHTML = h; st._v = h; } }
  }
  // Optagerens status og genveje (fra det gamle Overvågning-kort; Claude AI, 2026-10-26)
  _renderNvr() {
    const box = this.$('nvr'); if (!box) return; const n = this.cfg.nvr || {}, links = this.cfg.quick_links || [], st = this._h.states;
    const v = (id) => st[id]; const num = (id) => { const x = Number(v(id)?.state); return Number.isFinite(x) ? x : null; };
    const chips = [];
    const pct = (id, label, warn = 90, c) => { const x = num(id); if (x == null) return; chips.push([label, `${Math.round(x)} %`, c || (x >= warn ? 'var(--coral)' : 'var(--emer)')]); };
    pct(n.storage_entity, 'Lager', 101, 'var(--ice)'); pct(n.cpu_entity, 'CPU'); pct(n.memory_entity, 'Hukommelse'); // optageren fylder altid lageret og overskriver det ældste
    const temp = num(n.temp_entity); if (temp != null) chips.push(['Temperatur', `${Math.round(temp)} °C`, temp >= 70 ? 'var(--coral)' : 'var(--emer)']);
    const cap = v(n.capacity_entity); if (cap && Number.isFinite(Number(cap.state))) { const sec = Number(cap.state) * ({ min: 60, h: 3600, d: 86400 }[cap.attributes?.unit_of_measurement] || 1); chips.push(['Optager bagud', `${Math.round(sec / 86400)} dage`, 'var(--ice)']); }
    const up = v(n.uptime_entity); if (up && !Number.isNaN(Date.parse(up.state))) { const d = Math.floor((Date.now() - Date.parse(up.state)) / 86400e3); chips.push(['Oppe', d >= 1 ? `${d} dage` : 'under 1 dag', 'var(--emer)']); }
    const hdd = (n.hdd_entities || []).map((id, i) => [`Disk ${i + 1}`, v(id)]).filter(([, s]) => s);
    hdd.forEach(([l, s]) => chips.push([l, s.state === 'on' ? 'Fejl' : 'OK', s.state === 'on' ? 'var(--red)' : 'var(--emer)']));
    if (!chips.length && !links.length) { if (box._v) { box.innerHTML = ''; box._v = ''; } return; }
    const h = `${chips.length ? `<div class="nvr"><div class="k">Optager</div><div class="nvc">${chips.map(([l, x, c]) => `<span class="nv" style="--c:${c}"><small>${vce(l)}</small><b>${vce(x)}</b></span>`).join('')}</div></div>` : ''}
      ${links.length ? `<div class="ql">${links.map((q, i) => `<button data-q="${i}"><ha-icon icon="${vce(q.icon || 'mdi:link')}"></ha-icon><span><b>${vce(q.name)}</b>${q.subtitle ? `<small>${vce(q.subtitle)}</small>` : ''}</span></button>`).join('')}</div>` : ''}`;
    if (box._v === h) return; box._v = h; box.innerHTML = h;
    box.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const q = links[+b.dataset.q]; if (!q?.navigation_path) return; history.pushState(null, '', q.navigation_path); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); });
  }
  // Live fliser som i UniFi Protect (Claude AI, 2026-10-26; bruger: "mere som i unifi hvor det kommer hurtigt og er live"): hver
  // synlig flise får HA's egen kamerastrøm (WebRTC via go2rtc) på kameraets laveste kanal; stillbilledet står under, til videoen
  // spiller. Fliser uden for skærmen – eller under fuldskærmsafspilleren – stopper deres strøm.
  async _liveTiles() {
    if (this.cfg.live_tiles === false || !this._r || this._sheet || this._view) return;
    if (!customElements.get('ha-camera-stream')) {
      // HA indlæser sin kamerastrøm først, når et kamera vises live: en usynlig live-flise henter den.
      try { const h = await window.loadCardHelpers?.(); const id = this.cams()[0]?.live;
        if (h && id && !this._loader) { const c = h.createCardElement({ type: 'picture-entity', entity: id, camera_view: 'live', show_name: false, show_state: false });
          c.hass = this._h; const box = document.createElement('div'); box.style.cssText = 'position:absolute;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none'; box.appendChild(c); this._r.appendChild(box); this._loader = box; } } catch (e) { /* stillbilleder */ }
      try { await Promise.race([customElements.whenDefined('ha-camera-stream'), new Promise((_, r) => setTimeout(r, 15000))]); } catch (e) { return; }
      this._loader?.remove(); this._loader = null;
      if (!this.isConnected || this._sheet || this._view) return;
    }
    this._io?.disconnect(); clearTimeout(this._lvT);
    // Én flise ad gangen med en halv sekunds mellemrum: HA's kamerastrøm starter både HLS og WebRTC for hver flise, og 11 på én
    // gang holdt alle browserens forbindelser til HA, så miniaturer og afspilleren stod i kø i 10 s.
    const max = this.cfg.max_live || 16, on = new Set(), queue = [];
    const startNow = (b) => { const lv = b.querySelector('.lv'); if (!lv || this._lvBusy(b) || on.size >= max || !b.isConnected || this._sheet || this._view) return; const s = this._h.states[b.dataset.live]; if (!s) return;
      on.add(b); b.classList.add('lvon');
      // Egen WebRTC-afspiller (kun live-video, over HA's åbne forbindelse); HA's afspiller kun som reserve.
      // Har egen WebRTC virket på flisen før, forbindes der bare igen (sidste billede bliver stående); HA's afspiller kun hvis den aldrig kom i gang.
      const v = this.cfg.tile_player === 'ha' || b._noRtc ? this._haStream(lv, s) : this._rtcTile(b, lv, s.entity_id, () => { if (!b._rtcOk || (b._rtcFails = (b._rtcFails || 0) + 1) > 3) b._noRtc = true; b._restart?.(true); });
      this._watchLive(b, v);
      // Forbindes igen (kun ved en rigtig fejl): videoens sidste billede bliver stående, til den nye video spiller – intet blink eller zoom.
      b._restart = (keep) => { const hold = keep ? this._holdFrame(b, lv) : null; this._keepFrame(b); clearInterval(b._lvW); this._rtcStop(b);
        [...lv.children].forEach(n => { if (n !== hold) n.remove(); }); on.delete(b); if (!hold) b.classList.remove('lvon', 'lvok'); startNow(b); }; };
    const pump = () => { this._lvT = null; const b = queue.shift(); if (b) startNow(b); if (queue.length) this._lvT = setTimeout(pump, this.cfg.fast_streams ? 150 : 500); };
    const start = (b) => { if (queue.includes(b) || this._lvBusy(b)) return; queue.push(b); if (!this._lvT) this._lvT = setTimeout(pump, on.size ? 0 : 300); };
    const stopNow = (b) => { clearTimeout(b._stopT); b._stopT = null; const i = queue.indexOf(b); if (i >= 0) queue.splice(i, 1); this._keepFrame(b); this._rtcStop(b); const lv = b.querySelector('.lv'); if (lv) lv.innerHTML = ''; clearInterval(b._lvW); on.delete(b); b.classList.remove('lvon', 'lvok'); };
    // Et felt der scrolles ud af skærmen kører videre et stykke tid, så det ikke starter forfra (og blinker), når man scroller
    // lidt frem og tilbage (Claude AI, 2026-11-27; bruger: "så blinker de lige og starter forfra").
    const stop = (b) => { const i = queue.indexOf(b); if (i >= 0) { queue.splice(i, 1); return; } if (!b._stopT && this._lvBusy(b)) b._stopT = setTimeout(() => stopNow(b), 15000); };
    const seen = (b) => { clearTimeout(b._stopT); b._stopT = null; start(b); };
    this._io = new IntersectionObserver((list) => list.forEach(x => x.isIntersecting ? seen(x.target) : stop(x.target)), { rootMargin: '300px' });
    this._r.querySelectorAll('.cam').forEach(b => this._io.observe(b));
  }
  _lvBusy(b) { return !!b.querySelector('.lv > .rtc, .lv > ha-camera-stream'); }
  _stopTiles() { clearTimeout(this._lvT); this._lvT = null; this._io?.disconnect(); this._io = null; this._r?.querySelectorAll('.cam').forEach(b => { clearTimeout(b._stopT); b._stopT = null; clearInterval(b._lvW); this._keepFrame(b); this._rtcStop(b); const lv = b.querySelector('.lv'); if (lv) lv.innerHTML = ''; b.classList.remove('lvon', 'lvok'); }); }
  _haStream(lv, s) { const v = document.createElement('ha-camera-stream'); v.hass = this._h; v.stateObj = s; v.muted = true; v.controls = false; v.allowExoPlayer = false; lv.appendChild(v); return v; }
  // WebRTC direkte via HA's websocket (camera/webrtc/offer) – samme vej som HA's egen afspiller, men uden den parallelle HLS-
  // strøm, der over http holdt browserens 6 forbindelser til HA optaget, så stillbillederne stod i kø (Claude AI, 2026-11-28).
  _rtcTile(b, lv, entity_id, fail) {
    const box = document.createElement('div'); box.className = 'rtc'; box.dataset.rtc = '1';
    const v = document.createElement('video'); v.muted = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.dataset.rtc = '1'; box.appendChild(v); lv.appendChild(box);
    const conn = this._h?.connection; if (!conn || typeof RTCPeerConnection !== 'function') { queueMicrotask(fail); return box; }
    const st = b._rtc = { pc: null, unsub: null, dead: false };
    const bail = () => { if (st.dead) return; st.dead = true; clearTimeout(st.timer); fail(); }; // fail() lukker forbindelsen, når sidste billede er gemt
    // Ingen video på 9 s: brug HA's afspiller. Er forbindelsen oppe, ventes der lidt endnu – et tabt nøglebillede koster op til 4 s.
    const check = (late) => { if (st.dead || (v.readyState >= 2 && v.videoWidth)) return; if (!late && st.pc?.connectionState === 'connected') { st.timer = setTimeout(() => check(true), 11000); return; } bail(); };
    st.timer = setTimeout(() => check(false), 9000);
    (async () => {
      try {
        const cc = this._rtcCfg ||= {};
        const cfg = cc[entity_id] ||= await conn.sendMessagePromise({ type: 'camera/webrtc/get_client_config', entity_id }).catch(() => ({}));
        if (st.dead) return;
        const pc = st.pc = new RTCPeerConnection(cfg?.configuration || {});
        pc.addTransceiver('video', { direction: 'recvonly' });
        pc.ontrack = (e) => { if (!v.srcObject) { v.srcObject = e.streams[0] || new MediaStream([e.track]); v.play?.().catch(() => {}); } };
        pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') bail(); };
        let session = null; const pend = [];
        pc.onicecandidate = (e) => { if (!e.candidate) return; const c = e.candidate.toJSON(); if (session) conn.sendMessage({ type: 'camera/webrtc/candidate', entity_id, session_id: session, candidate: c }); else pend.push(c); };
        const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
        if (st.dead) return;
        st.unsub = await conn.subscribeMessage(async (m) => {
          if (st.dead) return;
          if (m.type === 'session') { session = m.session_id; pend.splice(0).forEach(c => conn.sendMessage({ type: 'camera/webrtc/candidate', entity_id, session_id: session, candidate: c })); }
          else if (m.type === 'answer') await pc.setRemoteDescription({ type: 'answer', sdp: m.answer });
          else if (m.type === 'candidate') { try { await pc.addIceCandidate(m.candidate); } catch (e) { /* ignorer */ } }
          else if (m.type === 'error') bail();
        }, { type: 'camera/webrtc/offer', entity_id, offer: offer.sdp });
        if (st.dead) { try { st.unsub(); } catch (e) { /* */ } }
      } catch (e) { bail(); }
    })();
    return box;
  }
  _rtcStop(b) { const st = b._rtc; if (!st) return; st.dead = true; clearTimeout(st.timer); try { st.unsub?.(); } catch (e) { /* */ } try { st.pc?.close(); } catch (e) { /* */ } b._rtc = null; }
  // Videoen vises først, når den faktisk spiller ("lvok"); indtil da – og hvis den går i stå – står stillbilledet skarpt.
  // HA's kamerastrøm starter både HLS og WebRTC; HLS kommer tit først, men flere sekunder bagud, og et sekund efter skifter den
  // til WebRTC – billedet hopper og "starter forfra". Derfor vises videoen først, når WebRTC spiller; HLS kun hvis WebRTC ikke
  // kommer inden for 6 s (fx uden for hjemmet).
  _liveVideo(v, rtcOnly = false) { const f = (n, rtc) => { if (!n) return null; const inRtc = rtc || n.tagName === 'HA-WEB-RTC-PLAYER' || n.dataset?.rtc === '1'; if (n.tagName === 'VIDEO' && n.readyState >= 2 && n.videoWidth && (inRtc || !rtcOnly)) return n; for (const c of [...(n.shadowRoot?.children || []), ...n.children]) { const r = f(c, inRtc); if (r) return r; } return null; }; return f(v, false); }
  _watchLive(b, v) {
    clearInterval(b._lvW); let bad = 0, still = 0, last = -1, seen = false; const t0 = Date.now();
    b._lvW = setInterval(() => {
      if (!v.isConnected) { clearInterval(b._lvW); return; }
      const vid = this._liveVideo(v, Date.now() - t0 < 6000);
      // Kører billederne? (antal viste billeder stiger) – en frossen video har stadig readyState 4.
      const n = vid ? (vid.getVideoPlaybackQuality?.().totalVideoFrames ?? Math.round(vid.currentTime * 30)) : -1;
      still = vid && n === last ? still + 1 : 0; last = n;
      const ok = !!vid && still < 4; bad = ok ? 0 : bad + 1;
      if (ok) { b.classList.add('lvok'); seen = true; b.querySelector('.lv > .hold')?.remove(); if (v.dataset?.rtc === '1') { b._rtcOk = true; b._rtcFails = 0; } }
      // Et hak i videoen (et tabt nøglebillede koster op til 4 s, mens kameraet sender et nyt) viser bare sidste billede videre.
      // Før skiftede flisen til stillbilledet efter 1,5 s og startede forfra efter 5 s – det så ud som zoom ud/ind igen og igen (Claude AI, 2026-12-02).
      else if (!seen && bad > 6) { const hold = b.querySelector('.lv > .hold'); // kommer den nye video ikke inden for 20 s, vises stillbilledet (som opdateres)
        if (hold && Date.now() - t0 > 20000) hold.remove(); if (!b.querySelector('.lv > .hold')) b.classList.remove('lvok'); }
      const pc = b._rtc?.pc, down = pc && /^(failed|closed|disconnected)$/.test(pc.connectionState);
      if (seen && b._restart && (bad > 48 || (down && bad > 16) || (!vid && bad > 16))) { clearInterval(b._lvW); b._restart(true); } // 12 s frosset eller 4 s uden forbindelse: forbind igen
    }, 250);
  }
  // Læg videoens sidste billede (samme placering som videoen) i flisen, mens der forbindes igen.
  _holdFrame(b, lv) {
    const old = lv.querySelector(':scope > .hold'); if (old) return old;
    try { const v = this._liveVideo(lv); if (!v) return null; const c = document.createElement('canvas'); c.className = 'hold';
      const w = Math.min(1280, v.videoWidth); c.width = w; c.height = Math.round(w * v.videoHeight / v.videoWidth); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      lv.prepend(c); return c; } catch (e) { return null; }
  }
  // Gem videoens sidste billede som stillbillede, så feltet ikke er sort/gammelt, når det startes igen.
  _keepFrame(b) {
    try { const v = this._liveVideo(b.querySelector('.lv')); const img = b.querySelector('img'); if (!v || !img) return;
      const c = document.createElement('canvas'); const w = Math.min(960, v.videoWidth); c.width = w; c.height = Math.round(w * v.videoHeight / v.videoWidth);
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); img.src = c.toDataURL('image/jpeg', 0.75); b._at = Date.now(); } catch (e) { /* kun et stillbillede */ }
  }
  // Stillbilleder: højst 3 ad gangen (de øverste fliser først) og i mindre størrelse – optageren laver dem ud fra 4K (1,5–5 s
  // hver), og 11 på én gang optog alle browserens forbindelser til HA, så miniaturer og video stod i kø.
  _refresh(force) {
    if (!this._r || document.hidden || this._sheet || this._view) return;
    const every = (this.cfg.refresh || (this.cams().length > 8 ? 5 : 3)) * 1000; // sjældnere med mange kameraer
    // Med forvarmede kameraer er et stillbillede ~0,1 s: mens et felt venter på videoen, opdateres det hvert sekund.
    const pendingEvery = this.cfg.fast_streams ? 1000 : every;
    if (force) this._r.querySelectorAll('.cam').forEach(b => { b._at = 0; });
    for (const b of this._r.querySelectorAll('.cam')) {
      if ((this._stillN || 0) >= (this.cfg.fast_streams ? 6 : 3)) break; // forvarmede stillbilleder er små og hurtige
      const pending = b.classList.contains('lvon') && !b.classList.contains('lvok');
      if (b._busy || Date.now() - (b._at || 0) < (pending ? pendingEvery : every) || (b.querySelector('.lv')?.firstChild && b.dataset.img && !pending)) continue;
      const s = this._h.states[b.dataset.tile || b.dataset.id]; if (!s?.attributes?.entity_picture) continue;
      b._busy = true; this._stillN = (this._stillN || 0) + 1;
      const img = b.querySelector('img'), n = new Image();
      const done = () => { if (!b._busy) return; b._busy = false; b._at = Date.now(); this._stillN--; clearTimeout(n._t); };
      n._t = setTimeout(done, 20000); // et billede, der aldrig svarer, må ikke låse flisen
      n.onload = () => { img.src = n.src; b.dataset.img = 1; done(); if (this.cfg.fast_streams) setTimeout(() => this._refresh(), 0); }; n.onerror = done;
      n.src = `${s.attributes.entity_picture}&width=640&t=${Date.now()}`;
    }
  }
  async _browse(id) { return this._h.callWS({ type: 'media_source/browse_media', media_content_id: id }); }
  async _sign(path) {
    const c = this._signed[path]; if (c && Date.now() - c.at < SIGN_OK) return c.p;
    try { const r = await this._h.callWS({ type: 'auth/sign_path', path, expires: SIGN_FOR }); this._signed[path] = { p: r.path, at: Date.now() }; return r.path; } catch (e) { return path; }
  }
  // Hændelser: hvert kamera for sig, flere ad gangen (cfg.concurrency), det ønskede kamera først; listen tegnes, efterhånden som
  // kameraerne svarer, og gemmes i browseren til næste visning (Claude AI, 2026-10-26).
  async _loadEvents(first) {
    if (!this._h?.callWS) return; if (this._loading) { if (first) this._wantFirst = first; return; } this._loading = true;
    try {
      if (!this._nodes) {
        const root = await this._browse('media-source://unifiprotect');
        let nvr = root; if (!/:browse$/.test(root.media_content_id || '') && root.children?.length === 1) nvr = await this._browse(root.children[0].media_content_id);
        const cams = this.cams();
        this._nvr = String(nvr.media_content_id || '').split('/').pop().split(':')[0];
        this._nodes = (nvr.children || []).filter(c => !/:browse:all$/.test(c.media_content_id)).map(ch => ({ ch, cid: ch.media_content_id.split(':browse:')[1],
          cam: cams.find(c => c.name.toLowerCase() === ch.title.toLowerCase()) || cams.find(c => ch.title.toLowerCase().startsWith(c.name.toLowerCase())) }))
          .filter(n => n.cam || !(this.cfg.exclude || []).length); // udeladte kameraer: ingen hændelser
        this._cid = Object.fromEntries(this._nodes.filter(n => n.cam).map(n => [n.cam.base, n.cid])); this._nodesR();
        // Afspilleren først: optageren svarer langsomt på video, mens den samtidig leverer 11 hændelseslister.
        if (this._player?.isConnected && (this._events || []).length) await this._afterFrame();
      }
      const order = [...this._nodes].sort((a, b) => (b.cam?.base === first) - (a.cam?.base === first));
      const per = this._per || (this._per = new Map()); let i = 0;
      const work = async () => { while (i < order.length) { const n = order[i++]; let r; try { r = await this._browse(n.ch.media_content_id + ':all:recent:1'); } catch (e) { continue; }
        per.set(n.ch.media_content_id, this._parse(r.children, n)); (this._loadedCams ||= new Set()).add(n.cam?.base); this._mergeSoon(); } };
      await Promise.all(Array.from({ length: Math.max(1, Math.min(this.cfg.concurrency || 5, order.length)) }, work));
      this._merge(); this._saveCache();
    } catch (e) { this._nodesR?.(); const l = this.$('list'); if (l && !(this._events || []).length) l.innerHTML = `<div class="empty">Kunne ikke hente hændelser (${vce(e.message || e)})</div>`; }
    this._loading = false;
    if (this._wantFirst) { const f = this._wantFirst; this._wantFirst = null; this._loadEvents(f); }
  }
  // "10/26/26 07:11:06 1m 5s Object Detection - Person" (lokal tid) – varigheden kan have flere led.
  _parse(children, n) {
    const evs = [], old = new Map((this._events || []).map(x => [x.id, x]));
    for (const e of children || []) {
      const m = e.title.match(/^(\d+)\/(\d+)\/(\d+) (\d+):(\d+):(\d+)\s+((?:\d+[hms]\s?)+)\s*(.*)$/); if (!m) continue;
      const t = new Date(2000 + +m[3], +m[1] - 1, +m[2], +m[4], +m[5], +m[6]), o = old.get(e.media_content_id), keep = o && thumbOk(o);
      evs.push({ id: e.media_content_id, thumb: e.thumbnail, thumbS: keep ? o.thumbS : undefined, thumbAt: keep ? o.thumbAt : undefined, t, dur: m[7].trim(), type: typeOf(m[8]), raw: m[8], cam: n.cam?.base || n.ch.title, camName: n.cam?.name || n.ch.title });
    }
    return evs;
  }
  _merge() {
    clearTimeout(this._mt); this._mt = null;
    this._all = [...(this._per || new Map()).values()].flat().sort((a, b) => b.t - a.t); // fliserne tæller alle; listen viser de 150 nyeste
    this._events = this._all.slice(0, 150); this._evVer++;
    this._renderFilters(); this._renderList(); this._renderTiles(); this._renderSheet(); this._startPlayer();
  }
  _mergeSoon() { if (!this._mt) this._mt = setTimeout(() => this._merge(), 400); }
  _loadCache() {
    try { const c = JSON.parse(localStorage.getItem(VC_CACHE) || 'null'); if (!c || Date.now() - c.at > 6 * 3600e3) return;
      this._events = c.events.map(e => ({ ...e, t: new Date(e.t), dur: String(e.dur || ''), thumbS: thumbOk(e) ? e.thumbS : undefined })); this._evVer++;
      if (c.nvr && c.cid) { this._nvr = c.nvr; this._cid = c.cid; } } catch (e) { /* intet gemt */ }
  }
  _saveCache() {
    try { localStorage.setItem(VC_CACHE, JSON.stringify({ at: Date.now(), nvr: this._nvr, cid: this._cid, events: (this._events || []).slice(0, 80).map(e => ({ ...e, t: +e.t })) })); } catch (e) { /* fuld */ }
  }
  _afterFrame() { return Promise.race([this._frameP, new Promise(r => setTimeout(r, 2500))]); }
  _renderFilters() {
    const ft = this.$('ft'), fc = this.$('fc'); if (!ft) return; const ev = (this._events || []).filter(e => this._fc === 'all' || e.cam === this._fc);
    const cnt = k => ev.filter(e => k === 'all' || e.type === k).length;
    ft.innerHTML = [['all', 'Alle', null, '#e8c37e'], ...Object.entries(TYPES).filter(([k]) => cnt(k) || this._ft === k).map(([k, v]) => [k, v[0], v[1], v[2]])]
      .map(([k, l, ic, c]) => `<button data-k="${k}" class="${this._ft === k ? 'on' : ''}" style="--c:${c}">${ic ? vci(ic, 13, 2) : ''}${l} · ${cnt(k)}</button>`).join('');
    fc.innerHTML = [['all', 'Alle kameraer'], ...this.cams().map(c => [c.base, c.name])].map(([k, l]) => `<button data-k="${k}" class="${this._fc === k ? 'on' : ''}">${vce(l)}</button>`).join('');
    ft.querySelectorAll('button').forEach(b => b.onclick = () => { this._ft = b.dataset.k; this._renderFilters(); this._renderList(); });
    fc.querySelectorAll('button').forEach(b => b.onclick = () => { this._fc = b.dataset.k; this._renderFilters(); this._renderList(); });
  }
  async _renderList(target, camFilter) {
    const l = target || this.$('list'); if (!l) return;
    // Ét kamera (fuldskærmsafspilleren): alle dets hændelser, også dem uden for de 150 nyeste på tværs af kameraerne.
    const src = camFilter ? this._camEvents(camFilter).sort((a, b) => b.t - a.t) : (this._events || []);
    const ev = src.filter(e => (camFilter || this._fc === 'all' || e.cam === this._fc) && (camFilter || this._ft === 'all' || e.type === this._ft));
    if (!target && this.$('evn')) this.$('evn').textContent = `${ev.length} hændelse${ev.length === 1 ? '' : 'r'}`;
    const shown = ev.slice(0, 60), key = shown.map(e => e.id).join() + '|' + (this._sel || '');
    if (l._key === key && l.childElementCount) return; l._key = key; l._ev = shown; // uændret: tegn ikke om
    if (!ev.length) {
      const filtered = !camFilter && (this._fc !== 'all' || this._ft !== 'all');
      l.innerHTML = `<div class="empty">${vci('filter', 22)}<span>${filtered ? 'Ingen hændelser i det valgte filter' : 'Ingen hændelser endnu'}</span>${filtered ? '<button data-reset>Nulstil filtre</button>' : ''}</div>`;
      l.querySelector('[data-reset]')?.addEventListener('click', () => { this._ft = 'all'; this._fc = 'all'; this._renderFilters(); this._renderList(); });
      l._ids = new Set(); return;
    }
    // Nye rækker glider ind; resten står stille, og rullepositionen bevares (ellers blinkede hele listen ved hver opdatering).
    const prev = l._ids, firstPaint = !prev || l.classList.contains('first');
    // Billeder, der allerede er hentet (eller på vej), flyttes over i de nye rækker i stedet for at blive hentet igen – ellers
    // gav hver ny hændelsesliste under indlæsningen 60 nye billedforespørgsler, som stillede alt andet i kø.
    const keepImg = new Map([...l.querySelectorAll('.it[data-id]')].map(b => [b.dataset.id, b.querySelector('.th img')]).filter(([, im]) => im));
    let lastDay = '', html = '';
    shown.forEach((e, i) => { const d = e.t.toDateString() === new Date().toDateString() ? 'I dag' : e.t.toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'short' });
      if (d !== lastDay) { html += `<div class="day">${d}</div>`; lastDay = d; } const T = TYPES[e.type];
      const cls = `it${!firstPaint && !prev.has(e.id) ? ' fresh' : ''}${e.id === this._sel ? ' on' : ''}`;
      html += `<button class="${cls}" data-i="${i}" data-id="${vce(e.id)}" style="animation-delay:${firstPaint ? Math.min(i, 12) * 35 : 0}ms"><div class="th">${thumbOk(e) && !keepImg.has(e.id) ? `<img decoding="async"${i >= 12 ? ' loading="lazy"' : ''} src="${e.thumbS}" alt="">` : ''}<span>${vci('play', 22)}</span></div>
        <div style="min-width:0"><b>${vce(e.camName)}</b><small>${vci('clock', 12)}${vct(e.t)} · ${vce(e.dur)}</small><span class="ty" style="--c:${T[2]}">${vci(T[1], 12, 2)}${T[0]}</span></div></button>`; });
    const top = l.scrollTop, h0 = l.scrollHeight;
    l.innerHTML = html;
    for (const [id, im] of keepImg) { const th = l.querySelector(`.it[data-id="${CSS.escape(id)}"] .th`); if (th && !th.querySelector('img')) th.prepend(im); }
    if (top > 0) l.scrollTop = top + (l.scrollHeight - h0);
    if (firstPaint && prev) l.classList.remove('first'); else if (!prev) setTimeout(() => l.classList.remove('first'), 900);
    l._ids = new Set(shown.map(e => e.id));
    l.querySelectorAll('.it').forEach(b => b.onclick = () => { const e = l._ev[+b.dataset.i]; this._sel = e?.id; this._openEvent(e); this._markSel(); });
    // Miniaturer signeres 20 ad gangen; en ny tegning af listen afbryder den gamle, så intet billede havner på en forkert række.
    const tok = l._tok = (l._tok || 0) + 1;
    const todo = shown.filter(e => !thumbOk(e) && e.thumb);
    for (let k = 0; k < todo.length; k += 20) {
      await Promise.all(todo.slice(k, k + 20).map(async e => { const p = await this._sign(e.thumb.replace(/width=\d+&height=\d+/, 'width=320&height=200')); e.thumbS = p; e.thumbAt = this._signed[e.thumb.replace(/width=\d+&height=\d+/, 'width=320&height=200')]?.at || Date.now();
        if (l._tok !== tok) return;
        const th = l.querySelector(`.it[data-id="${CSS.escape(e.id)}"] .th`); if (th && !th.querySelector('img')) th.insertAdjacentHTML('afterbegin', `<img decoding="async"${shown.indexOf(e) >= 12 ? ' loading="lazy"' : ''} src="${p}" alt="">`); }));
      if (l._tok !== tok) return;
    }
  }
  _markSel() { this._r.querySelectorAll('.list .it').forEach(b => b.classList.toggle('on', b.dataset.id === this._sel)); }
  // ---- afspiller (player.js) -------------------------------------------------------------------------------------------
  _plOpts(compact) {
    const self = this;
    return { hass: this._h, get nvr() { return self._nvr; }, pb: !!this._pb, compact, cams: () => this.cams(), cid: b => this._cid?.[b], ready: this._nodesP,
      events: b => this._camEvents(b), version: () => this._evVer || 0, loadDay: (b, d) => this._loadDay(b, d), thumb: e => this._thumbUrl(e), types: TYPES,
      onCam: b => this._onPlayerCam(b), onFrame: () => this._frameR() };
  }
  _pl(compact = false) {
    if (!this._player) this._player = document.createElement('th-protect-player');
    this._player.setup(this._plOpts(compact)); this._player.hass = this._h;
    return this._player;
  }
  // Første visning: kamera og tidspunkt fra adressen (?cam=&t=, fx fra en notifikation – også ved senere besøg med en ny
  // adresse), ellers den seneste hændelse på pause.
  _startPlayer() {
    const p = this._player; if (!p?.isConnected || !this._h) return;
    const qs = location.search, u = new URLSearchParams(qs), qc = u.get('cam'), qt = u.get('t');
    if (qc && this._usedQuery !== qs) { const base = qc.replace(/_(high|medium|low)(_resolution_channel)?$/, '');
      if (this.cams().some(c => c.base === base)) { this._usedQuery = qs; const t = qt ? (/^\d+$/.test(qt) ? +qt : Date.parse(qt)) : null; p.open(base, Number.isFinite(t) ? t : null, true); return; } }
    if (p.cam) return;
    const ev = (this._events || [])[0];
    if (ev) p.open(ev.cam, +ev.t - 2000, false);
    else if (this._all) p.open(this.cams()[0]?.base, null);
  }
  _openEvent(e) {
    if (!e) return;
    if (this._lastMode === 'narrow') this._openSheet(e.cam, +e.t - 2000);
    else this._pl(this._lastMode === 'wide').open(e.cam, +e.t - 2000, true);
  }
  _openCam(base) { this._openView(base); }
  _onPlayerCam(b) {
    const pc = this.$('pc');
    if (pc) { const h = this.cams().map(c => `<button data-k="${c.base}" class="${c.base === b ? 'on' : ''}">${vce(c.name)}</button>`).join('');
      if (pc._v !== h) { pc._v = h; pc.innerHTML = h; pc.querySelectorAll('button').forEach(x => x.onclick = () => this._player.open(x.dataset.k, this._player.time, true)); }
      const on = pc.querySelector('.on'); if (on) pc.scrollTo({ left: on.offsetLeft - pc.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' }); }
    this._renderSheet(); this._renderView();
  }
  // Smal skærm: afspilleren i fuld skærm med kameraets hændelser under sig. Telefonens tilbage-knap lukker den.
  _openSheet(base, at) {
    if (this._sheet) { this._player.open(base, at, true); this._renderSheet(); return; } // allerede åben: skift kun klip/kamera
    const s = document.createElement('div'); s.className = 'sheet';
    s.innerHTML = `<div class="sh-in"><div class="sh-top"><button class="x" aria-label="Luk">${vci('close', 18)}</button><div class="flt" id="sc"></div></div>
      <div class="sh-pl"></div><div class="sh-k">Hændelser på kameraet</div><div class="list first" id="slist"></div></div>`;
    s.querySelector('.x').onclick = () => { if (history.state?.thCameraSheet) history.back(); else this._closeSheet(); };
    this._r.appendChild(s); this._sheet = s;
    this._stopTiles(); // fliserne under fuldskærmen skal ikke streame
    try { if (!history.state?.thCameraSheet) history.pushState({ ...(history.state || {}), thCameraSheet: 1 }, ''); } catch (e) { /* ingen historik */ }
    this._pop ||= () => { if (this._sheet && !history.state?.thCameraSheet) this._closeSheet(); };
    window.addEventListener('popstate', this._pop);
    s.querySelector('.sh-pl').appendChild(this._pl(false));
    this._player.open(base, at, true); this._renderSheet();
  }
  _closeSheet(reopening) {
    if (!this._sheet) return;
    window.removeEventListener('popstate', this._pop);
    this._sheet.remove(); this._sheet = null;
    if (reopening) return;
    if (this._modeLater) { this._modeLater = false; if (this._mode() !== this._lastMode) { this._render(); return; } }
    if (this.isConnected) { this._liveTiles(); this._refresh(true); }
  }
  _renderSheet() {
    const s = this._sheet, b = this._player?.cam; if (!s || !b) return;
    const sc = s.querySelector('#sc'), h = this.cams().map(c => `<button data-k="${c.base}" class="${c.base === b ? 'on' : ''}">${vce(c.name)}</button>`).join('');
    if (sc._v !== h) { sc._v = h; sc.innerHTML = h; sc.querySelectorAll('button').forEach(x => x.onclick = () => this._player.open(x.dataset.k, this._player.time, true));
      const on = sc.querySelector('.on'); if (on) sc.scrollLeft = on.offsetLeft - sc.clientWidth / 2 + on.offsetWidth / 2; }
    this._renderList(s.querySelector('#slist'), b);
    // Kameraet har ingen hændelser i listen endnu: spørg én gang (ellers hentede den alle kameraer igen og igen).
    const asked = this._asked ||= new Set();
    if (!this._camEvents(b).length && !asked.has(b) && !this._loadedCams?.has(b)) { asked.add(b); this._loadEvents(b); }
  }
  // Stor visning (Claude AI, 2026-11-03): afspilleren flyttes ind i en helskærm med de andre kameraer i bunden.
  _openView(base) {
    if (this._view) { this._player.open(base, null, true); this._renderView(); return; }
    const v = document.createElement('div'); v.className = 'vw'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true');
    v.innerHTML = `<div class="vw-top"><button class="x" aria-label="Luk">${vci('close', 18)}</button><b></b><span></span></div>
      <div class="vw-st"><button class="vw-nav p" aria-label="Forrige kamera">${vci('prev', 22, 2)}</button><div class="vw-pl"></div>
      <button class="vw-nav n" aria-label="Næste kamera">${vci('next', 22, 2)}</button></div><div class="vw-sp"></div>`;
    v.querySelector('.x').onclick = () => { if (history.state?.thCameraView) history.back(); else this._closeView(); };
    v.querySelector('.vw-nav.p').onclick = () => this._viewStep(-1);
    v.querySelector('.vw-nav.n').onclick = () => this._viewStep(1);
    this._r.appendChild(v); this._view = v; this._viewWide = this._lastMode === 'wide';
    this._stopTiles(); // fliserne under den store visning skal ikke streame
    try { if (!history.state?.thCameraView) history.pushState({ ...(history.state || {}), thCameraView: 1 }, ''); } catch (e) { /* ingen historik */ }
    this._vpop ||= () => { if (this._view && !history.state?.thCameraView) this._closeView(); };
    window.addEventListener('popstate', this._vpop);
    this._vkey ||= (e) => {
      if (!this._view || this._player?.hasAttribute('pfs') || document.fullscreenElement) return;
      if (e.key === 'Escape') { e.preventDefault(); if (history.state?.thCameraView) history.back(); else this._closeView(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const t = e.composedPath?.()[0]; if (t?.matches?.('input,textarea,select')) return; e.preventDefault(); this._viewStep(e.key === 'ArrowLeft' ? -1 : 1); }
    };
    window.addEventListener('keydown', this._vkey);
    v.querySelector('.vw-pl').appendChild(this._pl(false));
    this._player.open(base, null, true);
    this._renderView(); this._renderView(true);
    this._vthumbs = setInterval(() => this._renderView(true), 10e3); // de små billeder i bunden opdateres hvert 10. sekund
  }
  _closeView(reopening) {
    if (!this._view) return;
    window.removeEventListener('popstate', this._vpop); window.removeEventListener('keydown', this._vkey); clearInterval(this._vthumbs);
    this._view.remove(); this._view = null;
    if (reopening) return;
    // Bred skærm: afspilleren tilbage i sidekolonnen
    if (this._viewWide) { const box = this.$('plbox'); if (box) box.appendChild(this._pl(true)); }
    if (this._modeLater) { this._modeLater = false; if (this._mode() !== this._lastMode) { this._render(); return; } }
    if (this.isConnected) { this._liveTiles(); this._refresh(true); }
  }
  _viewStep(d) {
    const cams = this.cams(), i = cams.findIndex(c => c.base === this._player?.cam); if (!cams.length) return;
    const c = cams[((i < 0 ? 0 : i) + d + cams.length) % cams.length];
    this._player.open(c.base, null, true); this._renderView();
  }
  _renderView(pics) {
    const v = this._view, b = this._player?.cam; if (!v || !b) return;
    const cams = this.cams(), i = cams.findIndex(c => c.base === b), cur = cams[i];
    v.querySelector('.vw-top b').textContent = cur?.name || '';
    v.querySelector('.vw-top span').textContent = cams.length > 1 ? `${i + 1} / ${cams.length}` : '';
    v.querySelectorAll('.vw-nav').forEach(n => { n.hidden = cams.length < 2; });
    const sp = v.querySelector('.vw-sp'), key = cams.map(c => c.base).join();
    if (sp._k !== key) {
      sp._k = key;
      sp.innerHTML = cams.map(c => `<button data-k="${c.base}" title="${vce(c.name)}"><img alt=""><i>${vce(c.name)}</i></button>`).join('');
      sp.querySelectorAll('button').forEach(x => x.onclick = () => { this._player.open(x.dataset.k, null, true); this._renderView(); });
      // Straks: flisens billede, som allerede er hentet (et nyt billede fra kameraet tager op til 10 s); derefter friske billeder
      sp.querySelectorAll('button').forEach(x => { const t = this._r.querySelector(`.cam[data-b="${x.dataset.k}"] img`)?.src; if (t) x.querySelector('img').src = t; });
      if (!pics) pics = sp.querySelector('img:not([src])') ? true : pics;
    }
    if (pics) sp.querySelectorAll('button').forEach(x => {
      const c = cams.find(k => k.base === x.dataset.k), pic = this._h?.states[c?.tile || c?.id]?.attributes?.entity_picture, img = x.querySelector('img');
      if (!pic) return;
      const url = `${pic}${pic.includes('?') ? '&' : '?'}width=320&t=${Math.floor(Date.now() / 10e3)}`;
      if (!img.getAttribute('src')) { img.src = url; return; }
      // Det gamle billede bliver stående, til det nye er hentet
      const n = new Image(); n.onload = () => { img.src = url; }; n.src = url;
    });
    let on = null;
    sp.querySelectorAll('button').forEach(x => { const o = x.dataset.k === b; x.classList.toggle('on', o); x.setAttribute('aria-pressed', o ? 'true' : 'false'); if (o) on = x; });
    if (on && sp._on !== b) { sp._on = b; sp.scrollTo({ left: on.offsetLeft - sp.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' }); }
  }
  _camEvents(b) {
    const out = new Map();
    for (const e of this._all || this._events || []) if (e.cam === b) out.set(e.id, e);
    for (const e of this._dayEv?.[b] || []) if (!out.has(e.id)) out.set(e.id, e);
    return [...out.values()];
  }
  // Hændelser for en hel dag, når tidslinjen vises længere tilbage end det seneste døgn.
  _loadDay(b, day) {
    const key = `${b}|${day}`; this._dayL ||= new Map(); if (this._dayL.has(key)) return this._dayL.get(key);
    const p = (async () => {
      await this._nodesP; const n = this._nodes?.find(x => x.cam?.base === b); if (!n || !this._nvr) return;
      const d = new Date(day);
      const r = await this._browse(`media-source://unifiprotect/${this._nvr}:browse:${n.cid}:all:range:${d.getFullYear()}:${d.getMonth() + 1}:${d.getDate()}`);
      const have = new Set((this._dayEv?.[b] || []).map(e => e.id));
      (this._dayEv ||= {})[b] = [...(this._dayEv[b] || []), ...this._parse(r.children, n).filter(e => !have.has(e.id))]; this._evVer++;
    })();
    p.catch(() => this._dayL.delete(key)); this._dayL.set(key, p); return p;
  }
  async _thumbUrl(e) {
    if (thumbOk(e)) return e.thumbS; if (!e.thumb) return null;
    const path = e.thumb.replace(/width=\d+&height=\d+/, 'width=320&height=200');
    e.thumbS = await this._sign(path); e.thumbAt = this._signed[path]?.at || Date.now(); return e.thumbS;
  }
}
if (!customElements.get('th-camera-card')) customElements.define('th-camera-card', withEntry(ThCameraCard, { blocks: '.p' }));
console.info(`%c TH-CAMERA %c ${VC_VER} `, 'background:#e8c37e;color:#111;font-weight:700', 'background:#222;color:#fff');
