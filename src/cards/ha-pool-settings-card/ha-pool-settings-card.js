import { onEnter, reveal, countText, waveDelay } from '../../shared/entry-anim.js';
(() => {
const VERSION = '0.4.0';
const POOL_TAB_KEY = 'ha-pool-card:last-tab';
const savePoolTab = key => { try { sessionStorage.setItem(POOL_TAB_KEY, JSON.stringify({key,at:Date.now()})); } catch {} };
const SECTION_DATA = [
  {id:'filter',icon:'timer-cog-outline',title:'Sandfiltertider',subtitle:'Tilpas pumpens driftstider og intervaller',rows:[
    ['Automatisk sandfilterstyring','input_boolean.pool_automation_aktiv'],
    ['Manuel drift','input_select.pool_pumpe_manuel_override_varighed'],
    ['Minimum daglig køretid','input_number.pool_pumpe_minimum_timer_pr_dag'],
    ['Normal daglig køretid','input_number.pool_pumpe_normal_timer_pr_dag'],
    ['Høj belastning','input_number.pool_pumpe_hoj_brug_timer_pr_dag'],
    ['Efter badning','input_number.pool_pumpe_efterbad_minutter'],
    ['Intervallængde','input_number.pool_pumpe_interval_minutter'],
    ['Pause mellem intervaller','input_number.pool_pumpe_interval_pause_minutter'],
    ['Maksimal pause','input_number.pool_pumpe_maks_pause_timer'],
  ]},
  {id:'automation',icon:'lightning-bolt-outline',title:'Automatik og signaler',subtitle:'Styring, detektion og nyttige informationer',rows:[
    ['Billig strøm nu','binary_sensor.poolpumpe_elpris_billig_nu'],
    ['Efterbad venter','input_boolean.pool_efterbad_venter'],
    ['Manuel timer','timer.pool_pumpe_manuel_override'],
    ['Efterbad timer','timer.pool_pumpe_efterbad'],
    ['Sidste controllerkørsel','input_datetime.pool_pumpe_sidste_controller_run'],
    ['Sidst person i vandet','input_datetime.pool_sidst_person_i_vandet'],
    ['Næste handling','sensor.pool_naeste_handling'],
    ['Bedste badetid','sensor.pool_bedste_badetid'],
    ['Aktuel elpris','sensor.poolpumpe_elpris_gennemsnit_i_dag'],
    ['Poolcover','input_boolean.pool_cover_pa'],
  ]},
  {id:'comfort',icon:'thermometer-water',title:'Poolkomfort',subtitle:'Temperatur og komfort',rows:[
    ['Badeklar temperatur','input_number.pool_badeklar_temperatur'],
    ['Poolcover','input_boolean.pool_cover_pa'],
  ]},
  {id:'water',icon:'water-outline',title:'Vand og vedligeholdelse',subtitle:'Registrer vedligeholdelse og hold styr på intervaller',rows:[
    ['Seneste klor tilsat','sensor.pool_sidste_klor_visning'],
    ['Seneste backwash','sensor.pool_sidste_returskyl_visning'],
    ['Seneste filterrens','sensor.pool_sidste_filterrens_visning'],
    ['Returskyl interval','input_number.pool_returskyl_interval_dage'],
    ['Filterrens interval','input_number.pool_filterrens_interval_dage'],
    ['Backwash varighed','input_number.pool_backwash_minutter'],
    ['Rinse varighed','input_number.pool_rinse_minutter'],
  ]},
  {id:'insight',icon:'shield-check-outline',title:'Indsigt og sikkerhed',subtitle:'Overvågning, prognoser og beskyttelse',rows:[
    ['Forecast nøjagtighed','sensor.pool_forecast_nojagtighed'],
    ['Filtreringsfremdrift','sensor.pool_filterfremdrift'],
    ['Vinterbeskyttelse','sensor.pool_vinterbeskyttelse'],
    ['Vedligeholdelsesstatus','sensor.pool_vedligeholdelsesstatus'],
  ]},
  {id:'winter',icon:'snowflake',title:'Vinterblokering',subtitle:'Beskyt pumpen mod lave temperaturer og frost',rows:[
    ['Aktivér vinterperiode','input_boolean.pool_vinterblokering_aktiv'],
    ['Temperaturgrænse','input_number.pool_vinterblokering_temperatur'],
    ['Vinterperiode fra','input_datetime.pool_vinter_start'],
    ['Vinterperiode til','input_datetime.pool_vinter_slut'],
    ['Aktuel blokering','binary_sensor.pool_vinterblokering'],
    ['Aktuel vandtemperatur','sensor.pool_vandtemperatur'],
    ['Override timer','timer.pool_vinterblokering_override'],
  ]},
];
const ROW_ICONS = {input_boolean:'toggle-switch-outline',input_select:'format-list-bulleted',input_number:'tune-variant',input_datetime:'calendar-clock',binary_sensor:'checkbox-marked-circle-outline',timer:'timer-outline',sensor:'information-outline'};
const escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const available = value => value != null && !['unknown','unavailable','none',''].includes(String(value).toLowerCase());
class HAPoolSettingsCard extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});this.config={back_path:null};this.ha=null;this.signatures=new Map();this.shadowRoot.addEventListener('click',e=>this.click(e));this.shadowRoot.addEventListener('change',e=>this.change(e));}
  static getStubConfig(){return {};}
  setConfig(config){this.config={...this.config,...config};this.toggleAttribute('premium',this.config.layout==='premium');if(this.isConnected)this.mount();}
  connectedCallback(){this.mount();
    // Entry animation (Claude AI): sections and rows slide in on view entry and the numbers count up.
    this._en?.dispose();const en=this._en=onEnter(this,()=>{const R=this.shadowRoot;if(!this.ha||!R.querySelector('.sections')){en.armed=true;return;}const base=waveDelay(this);reveal(R.querySelectorAll('ha-card>header.top,.panel'),{base});reveal(R.querySelectorAll('.row'),{base:base+250,step:40,max:10,blur:false});[...R.querySelectorAll('.number>span,.value')].filter(el=>/^[-−]?[\d.,]+( \S+)?$/.test(el.textContent.trim())).forEach((el,i)=>countText(el,{delay:base+150+Math.min(i,10)*40}));});en.poke();}
  disconnectedCallback(){this._en?.dispose();this._en=null;}
  set hass(ha){this.ha=ha;this.update();}
  settingsPath(){return `/${location.pathname.split('/')[1]}/pool-indstillinger`;}
  backPath(){return this.config.back_path || `/${location.pathname.split('/')[1]}/pool`;}
  state(id){return this.ha?.states?.[id];}
  raw(id){return this.state(id)?.state;}
  unit(u){return ({h:'t',DKK:'kr.','DKK/kWh':'kr./kWh'})[u]||u||'';}
  nice(v){if(/^-?\d+(\.\d+)?$/.test(v))return Number(v).toLocaleString('da-DK',{maximumFractionDigits:2});if(/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(v)){const d=new Date(v.replace(' ','T'));return d.toLocaleString('da-DK',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});}return v;}
  text(id){const s=this.state(id);const u=this.unit(s?.attributes?.unit_of_measurement);return available(s?.state)?`${escapeHtml(this.nice(String(s.state)))}${u?` ${escapeHtml(u)}`:''}`:'Ikke tilgængelig';}
  mount(){if(!this.isConnected)return;this.shadowRoot.innerHTML=`<style>${HAPoolSettingsCard.css}</style><ha-card><header class="top"><div class="brand"><span class="brand-mark"><ha-icon icon="mdi:pool"></ha-icon></span><div><h1>Pool</h1><p>Drift, historik og indstillinger samlet ét sted</p></div></div><nav class="tabs" role="tablist" aria-label="Pool"><a class="tab" role="tab" aria-selected="false" href="${escapeHtml(this.backPath())}" data-pool-tab="pool"><ha-icon icon="mdi:view-dashboard-outline"></ha-icon><span>Pool</span></a><a class="tab on" role="tab" aria-selected="true" href="${escapeHtml(this.settingsPath())}" data-pool-tab="settings"><ha-icon icon="mdi:cog-outline"></ha-icon><span>Indstillinger</span></a></nav></header><div class="sections">${SECTION_DATA.map(section=>`<section class="panel ${section.id}" id="${section.id}"><header><ha-icon icon="mdi:${section.icon}"></ha-icon><div><h2>${section.title}</h2><p>${section.subtitle}</p></div></header><div class="rows">${section.rows.map(([label,id])=>`<div class="row" data-row="${escapeHtml(id)}"><ha-icon class="row-icon" icon="mdi:${ROW_ICONS[id.split('.')[0]]||'information-outline'}"></ha-icon><label>${escapeHtml(label)}</label><div data-control="${escapeHtml(id)}"></div></div>`).join('')}</div>${section.id==='filter'?'<div class="extras"><button class="danger" data-off><ha-icon icon="mdi:power"></ha-icon>Sluk helt — forbliv slukket</button><p>Bruges ved service, vinterlukning eller længere fravær.</p></div>':''}${section.id==='comfort'?'<p class="hint">Poolen betragtes som badeklar ved eller over den valgte temperatur.</p>':''}${section.id==='water'?'<div class="maintenance-actions"><button data-press="input_button.pool_registrer_klor_tilsat">Registrer klor</button><button data-press="input_button.pool_registrer_returskyl">Registrer backwash</button><button data-press="input_button.pool_registrer_filterrens">Registrer filterrens</button></div>':''}${section.id==='winter'?'<div class="winter-actions"><button data-override="15">Override 15 min</button><button data-override="30">Override 30 min</button><button data-override="60">Override 1 time</button><button data-override-stop>Afslut override</button></div><p class="hint">Når vinterblokering er aktiv i den valgte periode, og vandet er under grænsen, kan pumpen ikke starte automatisk. Override udløber af sig selv.</p>':''}</section>`).join('')}</div><div id="feedback" class="feedback" role="status" aria-live="polite"></div></ha-card>`;this.signatures.clear();this.update();}
  control(id){const s=this.state(id);if(!s)return '<span class="unavailable">Ikke tilgængelig</span>';const domain=id.split('.')[0],state=s.state;
    if(domain==='input_boolean')return `<button class="toggle ${state==='on'?'on':''}" data-toggle="${escapeHtml(id)}" aria-label="${state==='on'?'Slå fra':'Slå til'}" aria-pressed="${state==='on'}"><i></i></button>`;
    if(domain==='input_select')return `<select data-select="${escapeHtml(id)}">${(s.attributes?.options||[]).map(v=>`<option value="${escapeHtml(v)}" ${v===state?'selected':''}>${escapeHtml(v)}</option>`).join('')}</select>`;
    if(domain==='input_number'){const value=Number(state),min=Number(s.attributes?.min??0),max=Number(s.attributes?.max??100),step=Number(s.attributes?.step??1),unit=this.unit(s.attributes?.unit_of_measurement);return `<div class="number"><button data-step="${escapeHtml(id)}" data-delta="${-step}" aria-label="Reducer">−</button><span>${Number.isFinite(value)?escapeHtml(this.nice(String(value))):'—'} ${escapeHtml(unit)}</span><button data-step="${escapeHtml(id)}" data-delta="${step}" aria-label="Øg">+</button><input type="range" data-range="${escapeHtml(id)}" min="${min}" max="${max}" step="${step}" value="${Number.isFinite(value)?value:min}" aria-label="Juster værdi"></div>`;}
    if(domain==='input_datetime'&&['input_datetime.pool_vinter_start','input_datetime.pool_vinter_slut'].includes(id)){const date=/^\d{4}-\d{2}-\d{2}$/.test(state)?state:'';return `<input type="date" data-date="${escapeHtml(id)}" value="${escapeHtml(date)}" aria-label="Vælg dato">`;}
    if(domain==='binary_sensor')return `<span class="badge ${state==='on'?'on':''}">${state==='on'?'Aktiv':state==='off'?'Ikke aktiv':'Ikke tilgængelig'}</span>`;
    if(domain==='timer')return `<span class="badge ${state==='active'?'on':''}">${state==='active'?'Aktiv':state==='idle'?'Inaktiv':escapeHtml(state)}</span>`;
    return `<span class="value">${this.text(id)}</span>`;
  }
  update(){if(!this.ha||!this.shadowRoot.querySelector('.sections'))return;for(const section of SECTION_DATA)for(const [,id] of section.rows){const s=this.state(id),sig=JSON.stringify([s?.state,s?.attributes?.options,s?.attributes?.unit_of_measurement]);if(this.signatures.get(id)===sig)continue;this.signatures.set(id,sig);for(const host of this.shadowRoot.querySelectorAll('[data-control]'))if(host.dataset.control===id&&!host.contains(this.shadowRoot.activeElement))host.innerHTML=this.control(id);}const block=this.state('binary_sensor.pool_vinterblokering');const panel=this.shadowRoot.getElementById('winter');panel?.classList.toggle('blocked',block?.state==='on');panel?.classList.toggle('override',block?.attributes?.status==='override');this._en?.poke();}
  async call(service,entity,data={}){if(!this.ha)return;try{const [domain,name]=service.split('.');await this.ha.callService(domain,name,{entity_id:entity,...data});this.feedback('Ændring gemt');}catch(e){this.feedback(`Ændring mislykkedes: ${e.message||e}`);}}
  feedback(text){const el=this.shadowRoot.getElementById('feedback');if(!el)return;el.textContent=text;el.classList.add('show');clearTimeout(this.feedbackTimer);this.feedbackTimer=setTimeout(()=>el.classList.remove('show'),4000);}
  click(e){const el=e.target.closest('[data-toggle],[data-step],[data-press],[data-off],[data-override],[data-override-stop],[data-pool-tab],[data-nav]');if(!el)return;if(el.dataset.poolTab!==undefined){e.preventDefault();if(el.dataset.poolTab!=='settings'){savePoolTab(el.dataset.poolTab);history.pushState(null,'',el.href);window.dispatchEvent(new Event('location-changed'));}return;}if(el.dataset.nav!==undefined){e.preventDefault();history.pushState(null,'',el.href);window.dispatchEvent(new Event('location-changed'));return;}if(el.dataset.toggle)return this.call('input_boolean.toggle',el.dataset.toggle);if(el.dataset.press)return this.call('input_button.press',el.dataset.press);if(el.dataset.step){const s=this.state(el.dataset.step),next=Math.min(Number(s?.attributes?.max??100),Math.max(Number(s?.attributes?.min??0),Number(s?.state??0)+Number(el.dataset.delta)));return this.call('input_number.set_value',el.dataset.step,{value:next});}if(el.dataset.off!==undefined){if(window.confirm('Sluk poolpumpen helt og hold den slukket, indtil du selv vælger Automatik igen?'))this.call('input_select.select_option','input_select.pool_pumpe_manuel_override_varighed',{option:'Fra (til jeg tænder)'});return;}if(el.dataset.override){if(window.confirm(`Tilsidesæt vinterblokeringen i ${el.dataset.override} minutter? Pumpen kan køre i denne periode.`))this.call('script.turn_on','script.pool_vinterblokering_override_start',{variables:{minutter:Number(el.dataset.override)}});return;}if(el.dataset.overrideStop!==undefined)this.call('script.turn_on','script.pool_vinterblokering_override_stop');}
  change(e){const el=e.target;if(el.dataset.select)return this.call('input_select.select_option',el.dataset.select,{option:el.value});if(el.dataset.range)return this.call('input_number.set_value',el.dataset.range,{value:Number(el.value)});if(el.dataset.date){const date=el.value;if(/^\d{4}-\d{2}-\d{2}$/.test(date))this.call('input_datetime.set_datetime',el.dataset.date,{date:`2000-${date.slice(5)}`});}}
  getCardSize(){return 20;}
}
HAPoolSettingsCard.css=`
:host{display:block;--pool-bg:var(--lovelace-background,var(--primary-background-color));--pool-card-bg:var(--dashboard-card-bg,var(--ha-card-background,var(--card-background-color)));--pool-border:var(--dashboard-border-neutral,var(--divider-color));--pool-accent:var(--dashboard-accent,var(--primary-color));--pool-success:var(--dashboard-success,var(--success-color));--pool-warning:var(--dashboard-warning,var(--warning-color));--pool-danger:var(--dashboard-danger,var(--error-color));--pool-muted:var(--secondary-text-color);--pool-text:var(--primary-text-color);font-family:var(--primary-font-family,inherit)}*{box-sizing:border-box}ha-card{padding:16px;background:var(--pool-card-bg);border:var(--ha-card-border-width,1px) solid var(--pool-border);box-shadow:var(--ha-card-box-shadow,0 8px 24px -12px rgba(0,0,0,.5));color:var(--pool-text);border-radius:var(--ha-card-border-radius,18px)}button,select,input{font:inherit}.top{display:flex;align-items:center;justify-content:space-between;gap:16px 24px;flex-wrap:wrap;margin-bottom:18px}.brand{display:flex;align-items:center;gap:14px;min-width:0}.brand-mark{display:grid;place-items:center;width:46px;height:46px;border-radius:14px;color:var(--pool-accent);background:color-mix(in srgb,var(--pool-accent) 12%,transparent);border:1px solid color-mix(in srgb,var(--pool-accent) 32%,transparent)}.brand-mark ha-icon{--mdc-icon-size:26px}.brand h1{margin:0;font-size:26px;line-height:1.1;font-weight:700;letter-spacing:-.015em}.brand p{margin:3px 0 0;font-size:13.5px;color:var(--pool-muted)}.tabs{display:flex;gap:4px;padding:4px;border-radius:14px;background:var(--ha-card-background,var(--card-background-color));border:1px solid var(--divider-color,var(--pool-border));box-shadow:var(--ha-card-box-shadow,none);overflow-x:auto;scrollbar-width:none;max-width:100%}.tabs::-webkit-scrollbar{display:none}.tab{display:flex;align-items:center;gap:8px;padding:9px 16px;border-radius:10px;color:var(--pool-muted);font-size:14px;font-weight:550;white-space:nowrap;text-decoration:none;transition:color .18s ease,background-color .18s ease}.tab ha-icon{--mdc-icon-size:18px;color:var(--disabled-text-color,var(--pool-muted))}.tab:hover{color:var(--pool-text);background:var(--contrast1,color-mix(in srgb,var(--pool-text) 4%,transparent))}.tab.on{color:var(--pool-text);background:var(--dashboard-tab-selected-bg,color-mix(in srgb,var(--pool-accent) 14%,transparent));box-shadow:inset 0 0 0 1px var(--dashboard-tab-selected-border,var(--pool-accent)),0 0 18px -8px var(--pool-accent)}.tab.on ha-icon{color:var(--dashboard-icon-active,var(--pool-accent))}.tab:focus-visible{outline:2px solid var(--pool-accent);outline-offset:2px}.title{display:flex;align-items:center;gap:14px;margin-bottom:16px}.title>ha-icon{color:var(--pool-accent);--mdc-icon-size:38px}.title h1{font-size:22px;margin:0}.title p,.panel header p{font-size:12px;color:var(--pool-muted);margin:4px 0 0}.title a{margin-left:auto;text-decoration:none;display:flex;align-items:center;gap:5px;color:var(--pool-accent);font-size:12px;font-weight:700}.title a ha-icon{--mdc-icon-size:17px}.sections{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px}.panel{grid-column:span 6;min-width:0;background:transparent;border:0;border-radius:var(--ha-card-border-radius,18px);padding:14px}.filter,.winter{grid-column:1/-1}.panel.blocked,.panel.override{border-color:var(--pool-warning)}.panel header{display:flex;align-items:center;gap:9px;margin-bottom:12px}.panel header>ha-icon{--mdc-icon-size:23px;color:var(--pool-accent)}.panel.blocked header>ha-icon,.panel.override header>ha-icon{color:var(--pool-warning)}.panel h2{font-size:15px;margin:0}.rows{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.row{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;padding:9px;border:1px solid var(--pool-border);border-radius:10px;background:color-mix(in srgb,var(--pool-accent) 4%,var(--pool-card-bg))}.row label{font-size:11px;min-width:0}.row [data-control]{min-width:0}.value,.badge,.unavailable{font-size:11px;font-weight:700;overflow-wrap:anywhere;text-align:right}.unavailable{color:var(--pool-muted)}.badge.on{color:var(--pool-success)}.toggle{width:42px;height:24px;border:0;border-radius:99px;background:var(--pool-border);padding:2px;cursor:pointer}.toggle i{display:block;width:20px;height:20px;background:var(--pool-card-bg);border-radius:50%;transition:transform .18s}.toggle.on{background:var(--pool-success)}.toggle.on i{transform:translateX(18px)}select,input[type=date]{max-width:170px;width:100%;padding:6px;color:var(--pool-text);background:var(--pool-card-bg);border:1px solid var(--pool-border);border-radius:7px;font-size:11px}.number{display:flex;align-items:center;gap:5px;flex-wrap:wrap;justify-content:flex-end}.number span{font-size:11px;font-weight:700;min-width:52px;text-align:center}.number button{width:25px;height:25px;background:color-mix(in srgb,var(--pool-accent) 11%,var(--pool-card-bg));border:1px solid var(--pool-border);border-radius:7px;color:var(--pool-accent);cursor:pointer}.number input{width:100%;accent-color:var(--pool-accent);height:12px}.extras,.maintenance-actions,.winter-actions{margin-top:11px}.extras p,.hint{font-size:11px;color:var(--pool-muted);margin:7px 0 0}.extras button,.maintenance-actions button,.winter-actions button{padding:9px 12px;border:1px solid var(--pool-border);border-radius:9px;background:color-mix(in srgb,var(--pool-accent) 10%,var(--pool-card-bg));color:var(--pool-text);font-size:11px;cursor:pointer}.extras button{display:flex;align-items:center;gap:7px;border-color:var(--pool-danger);color:var(--pool-danger)}.extras button ha-icon{--mdc-icon-size:17px}.maintenance-actions,.winter-actions{display:flex;gap:8px;flex-wrap:wrap}.feedback{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:var(--pool-card-bg);border:1px solid var(--pool-border);border-radius:8px;padding:8px 14px;opacity:0;pointer-events:none}.feedback.show{opacity:1}@media(max-width:850px){.panel{grid-column:1/-1}}@media(max-width:600px){.rows{grid-template-columns:1fr}.tabs{width:100%}.tab{flex:1 1 0;min-width:0;justify-content:center;padding:8px 6px;font-size:13px}}
/* Setting rows use the same design as the front page status buttons (custom:ha-home-status-card):
   accent edge that follows --dashboard-left-accent-width, card surface, shadow and a large faint
   drifting icon. Rows that only show a value put the big value first and the label last;
   rows with a control keep the control on the right. */
.row{--tile-accent:var(--state-info-icon,var(--info-color,#38bdf8));position:relative;isolation:isolate;overflow:hidden;min-height:58px;padding:10px 12px;border:0;border-left:calc(var(--dashboard-left-accent-width, 0) * 3px) solid color-mix(in srgb,var(--tile-accent) 78%,transparent);border-radius:15px;background:var(--surface,var(--ha-card-background,var(--card-background-color,#172536)));box-shadow:var(--dashboard-shadow-strong,var(--ha-card-box-shadow,0 8px 22px rgba(0,0,0,.22)));color:var(--gray800,var(--primary-text-color,#f8fafc))}
.row:has(.toggle:not(.on)),.row:has(.badge:not(.on)),.row:has(.unavailable){--tile-accent:var(--dashboard-icon-muted,var(--disabled-text-color,#64748b))}
.row:has(.toggle.on),.row:has(.badge.on){--tile-accent:var(--state-on-icon,var(--success-color,#20e3a2))}
.panel.blocked .row,.panel.override .row{--tile-accent:var(--warning-color,#f59e0b)}
.row label{position:relative;z-index:2;color:var(--gray700,var(--secondary-text-color,#cbd5e1));font-size:11px;font-weight:700;line-height:14px;text-transform:none;letter-spacing:0}
.row [data-control]{position:relative;z-index:2}
.row>.row-icon{position:absolute;right:-10px;bottom:-10px;z-index:1;display:block;width:58px;height:58px;--mdc-icon-size:58px;color:var(--tile-accent);opacity:.12;pointer-events:none;animation:poolSettingsTileDrift 5s ease-in-out infinite}
.row:has(> [data-control] > .value),.row:has(> [data-control] > .badge),.row:has(> [data-control] > .unavailable){flex-direction:column;align-items:stretch;justify-content:center;gap:0}
.row:has(> [data-control] > .value) label,.row:has(> [data-control] > .badge) label,.row:has(> [data-control] > .unavailable) label{order:4;padding-right:35px}
.row:has(> [data-control] > .value) [data-control],.row:has(> [data-control] > .badge) [data-control],.row:has(> [data-control] > .unavailable) [data-control]{order:1;padding-right:35px}
.row [data-control]>.value,.row [data-control]>.badge,.row [data-control]>.unavailable{display:block;text-align:left;color:var(--gray800,var(--primary-text-color,#f8fafc));font-size:18px;font-weight:750;line-height:21px;overflow-wrap:anywhere}
.row [data-control]>.unavailable{color:var(--gray600,var(--secondary-text-color,#a7b2c2))}
.rows{gap:10px}
@keyframes poolSettingsTileDrift{50%{transform:translate(-4px,-3px) scale(1.04) rotate(-4deg);opacity:.22}}
@media(prefers-reduced-motion:reduce){.row>.row-icon{animation:none}}
@media(max-width:600px){.row{padding:9px}.row label{font-size:10px;line-height:13px}.row [data-control]>.value,.row [data-control]>.badge,.row [data-control]>.unavailable{font-size:16px;line-height:19px}.rows{gap:8px}}

/* layout: "premium": panels with calm rows, like the energy pages (Claude AI, 2026-12-02) */
:host([premium]) .sections{gap:14px;align-items:start}:host([premium]) .panel{padding:18px;border-radius:20px;background:color-mix(in srgb,var(--pool-text) 4%,transparent);border:1px solid var(--divider-color,var(--pool-border))}:host([premium]) .panel.blocked,:host([premium]) .panel.override{border-color:color-mix(in srgb,var(--pool-warning) 55%,transparent)}
:host([premium]) .panel h2{font-size:17px;font-weight:850}:host([premium]) .panel header{margin-bottom:8px}:host([premium]) .panel header p{font-size:13px}
:host([premium]) .rows{gap:0 28px}:host([premium]) .panel:not(.filter):not(.winter) .rows{grid-template-columns:minmax(0,1fr)}
:host([premium]) .row,:host([premium]) .panel.blocked .row,:host([premium]) .panel.override .row{flex-direction:row!important;align-items:center!important;justify-content:space-between!important;gap:14px!important;min-height:60px;padding:8px 0;border:0;border-top:1px solid var(--divider-color,var(--pool-border));border-radius:0;background:none;box-shadow:none;overflow:visible}:host([premium]) .row::before,:host([premium]) .row::after{display:none}:host([premium]) .row:first-child{border-top:0}
:host([premium]) .row>.row-icon{display:none}:host([premium]) .row label{order:0!important;padding:0!important;font-size:14px;font-weight:500;line-height:1.3;color:var(--pool-muted)}:host([premium]) .row [data-control]{order:1!important;padding:0!important;min-width:0;text-align:right}
:host([premium]) .row [data-control]>.value,:host([premium]) .row [data-control]>.badge,:host([premium]) .row [data-control]>.unavailable{padding:0;border:0;background:none;text-align:right;font-size:14.5px;font-weight:700;line-height:1.3}:host([premium]) .row [data-control]>.badge.on{color:var(--pool-success)}
:host([premium]) .number button{min-width:44px;min-height:44px;border-radius:13px;font-size:18px}:host([premium]) .number span{font-size:14.5px;font-weight:700}:host([premium]) select,:host([premium]) input[type=date]{min-height:46px;border-radius:13px;font-size:16px}
:host([premium]) .extras button,:host([premium]) .maintenance-actions button,:host([premium]) .winter-actions button{min-height:54px;border-radius:17px;font-size:14px;font-weight:800}:host([premium]) .extras p,:host([premium]) .hint{font-size:13px}
@media(max-width:760px){:host([premium]) .panel{grid-column:1/-1;padding:16px}:host([premium]) .rows{grid-template-columns:minmax(0,1fr)!important}:host([premium]) .filter .row:nth-child(2),:host([premium]) .winter .row:nth-child(2){border-top:1px solid var(--divider-color,var(--pool-border))}}
@media(min-width:761px){:host([premium]) .filter .row:nth-child(2),:host([premium]) .winter .row:nth-child(2){border-top:0}}
@media(max-width:600px){:host([premium]) .row label{font-size:14px;line-height:1.3}}
`;
if(!customElements.get('ha-pool-settings-card'))customElements.define('ha-pool-settings-card',HAPoolSettingsCard);
window.customCards=window.customCards||[];window.customCards.push({type:'ha-pool-settings-card',name:'HA Pool Settings Card',description:'Poolindstillinger og vinterblokering',preview:true});
console.info(`HA POOL SETTINGS CARD v${VERSION}`);

})();
