import { ROBOT_HERO_STYLE, robotHero, valueRing } from "../shared/robot-hero.js";
import { onEnter, reveal, countText, growBars, popIn, animOn, waveDelay } from "../../shared/entry-anim.js";
(() => {
const VERSION = '0.5.0';
const POOL_TAB_KEY = 'ha-pool-card:last-tab';
const TAB_TTL_MS = 5 * 60 * 1000;
const savePoolTab = key => { try { sessionStorage.setItem(POOL_TAB_KEY, JSON.stringify({key,at:Date.now()})); } catch {} };
const readPoolTab = () => { try { const item=JSON.parse(sessionStorage.getItem(POOL_TAB_KEY)||'null'); return item && Date.now()-item.at<TAB_TTL_MS && Date.now()>=item.at ? item.key : null; } catch { return null; } };
const DEFAULTS = {
  camera: 'camera.terrasse_syd_medium_resolution_channel',
  water: 'sensor.pool_vandtemperatur', rise: 'sensor.pool_temperaturstigning_i_dag',
  low: 'sensor.pool_laveste_vandtemperatur_i_dag', high: 'sensor.pool_hojeste_vandtemperatur_i_dag',
  running: 'binary_sensor.poolpumpe_korer', pump: 'switch.pool_pumpe_styring',
  status: 'sensor.poolpumpe_driftstatus', power: 'sensor.terrassen_pool_power',
  runtime: 'sensor.poolpumpe_koeretid_i_dag', goal: 'input_number.pool_pumpe_normal_timer_pr_dag',
  energy: 'sensor.poolpumpe_forbrug_i_dag', cost: 'sensor.poolpumpe_pris_i_dag',
  afterPending: 'input_boolean.pool_efterbad_venter', terrace: 'binary_sensor.terrasse_syd_person_detected',
  automatic: 'input_boolean.pool_automation_aktiv', pause: 'input_boolean.pool_pumpe_tvangspause_aktiv',
  mode: 'input_select.pool_pumpe_manuel_override_varighed', manualTimer: 'timer.pool_pumpe_manuel_override',
  afterTimer: 'timer.pool_pumpe_efterbad', filter: 'sensor.pool_filterfremdrift',
  warning: 'sensor.pool_statusadvarsel', next: 'sensor.pool_naeste_handling',
  swim: 'sensor.pool_bedste_badetid', cover: 'input_boolean.pool_cover_pa',
  maintenance: 'sensor.pool_vedligeholdelsesstatus', forecast: 'sensor.pool_forventet_vandtemperatur',
  accuracy: 'sensor.pool_forecast_nojagtighed', ready: 'input_number.pool_badeklar_temperatur',
  service: 'input_select.pool_backwash_status', backwashTimer: 'timer.pool_backwash', rinseTimer: 'timer.pool_rinse',
  winter: 'binary_sensor.pool_vinterblokering', winterThreshold: 'input_number.pool_vinterblokering_temperatur',
  settingsPath: null,
};
const ACTIONS = {
  pause1: 'script.pool_pumpe_tvangspause_1_time', pause2: 'script.pool_pumpe_tvangspause_2_timer',
  prepare: 'script.pool_backwash_forbered', backwash: 'script.pool_backwash_start',
  abort: 'script.pool_backwash_afbryd', rinse: 'script.pool_rinse_start', finish: 'script.pool_backwash_afslut',
};
const safe = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const valid = state => state && !['unknown','unavailable','none',''].includes(String(state).toLowerCase());
const number = state => valid(state) && Number.isFinite(Number(state)) ? Number(state) : null;

class HAPoolCard extends HTMLElement {
  constructor() {
    super(); this.attachShadow({mode:'open'}); this.config = {...DEFAULTS}; this.ha = null;
    this.signatures = new Map(); this.history = []; this.historyAt = 0; this.cameraCard = null;
    this.shadowRoot.addEventListener('click', e => this.click(e));
    this.shadowRoot.addEventListener('change', e => this.change(e));
  }
  static getStubConfig() { return {}; }
  setConfig(config) { this.config = {...DEFAULTS, ...config}; this.signatures.clear(); if (this.isConnected) this.mount(); }
  connectedCallback() { this._en?.dispose(); this._en = onEnter(this, () => { if (!this.enter()) this._en.armed = true; }); if (this.restoreTab()) return; this.mount(); this.fetchHistory(); this._en.poke(); }
  disconnectedCallback() { clearInterval(this.historyTimer); clearInterval(this.timerTick); this.historyTimer = null; this.timerTick = null; this.cameraCard = null; this._en?.dispose(); this._en = null; }
  set hass(ha) { this.ha = ha; if (this.cameraCard) this.cameraCard.hass = ha; this.update(); this.mountCamera(); this.fetchHistory(); this._en?.poke(); }
  // Entry animation on view entry (shared/entry-anim.js, Claude AI 2026-12-05): panels slide in, the numbers count up, the
  // runtime ring and bars grow and the charts draw in (when the history arrives after the entry, then). Never on hass updates.
  enter() {
    const root = this.shadowRoot;
    if (!this.ha || !root.querySelector('.rh, .kpi')) return false;
    this.chartsWait = false;
    if (!animOn()) return true;
    const base = this.eaBase = waveDelay(this);
    reveal(root.querySelectorAll('.rh, .kpi, .panel'), { base, step: 70, max: 6, blur: false });
    root.querySelectorAll('.rh-big, .rh-ring b, .rh-stat b, .kpi strong').forEach((el, i) => countText(el, { delay: base + 100 + Math.min(i, 6) * 60 }));
    root.querySelectorAll('.rh-ring').forEach(el => this.tweenRing(el, base + 100));
    growBars(root, '.bar i, .progress i', base + 250, 'x');
    this.chartsWait = !this.history.length; this.chartsIn(base + 300);
    return true;
  }
  // The charts once: the line wipes in, its dots pop and the runtime bars grow.
  chartsIn(delay, ids = ['history', 'runtime', 'forecast']) {
    for (const id of ids) {
      const box = this.shadowRoot.getElementById(id); if (!box) continue;
      growBars(box, '.lc-plot>svg, :scope>svg', delay, 'clip');
      popIn(box.querySelectorAll('.lc-plot>i'), { base: delay + 200, step: 40 });
      growBars(box, '.bc-c span i', delay, 'y', 50);
    }
  }
  // The conic ring (--p, a plain custom property) counts up in one rAF loop that ends and writes the rendered value back.
  tweenRing(el, delay) {
    const orig = el.style.getPropertyValue('--p'), to = parseFloat(orig);
    if (!(to > 0)) return;
    const t0 = performance.now() + delay; let last = '0'; el.style.setProperty('--p', last);
    const step = t => {
      if (!el.isConnected || el.style.getPropertyValue('--p') !== last) return;
      const k = Math.max(0, Math.min(1, (t - t0) / 1600));
      last = k >= 1 ? orig : (to * (1 - Math.pow(1 - k, 4))).toFixed(2); el.style.setProperty('--p', last);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  restoreTab() { if (this.config.restore_last_tab===false || readPoolTab()!=='settings' || !/\/pool\/?$/.test(location.pathname)) return false; history.replaceState(null,'',this.settingsPath()); window.dispatchEvent(new Event('location-changed')); return true; }
  poolPath() { return `/${location.pathname.split('/')[1]}/pool`; }
  settingsPath() { return this.config.settingsPath || `/${location.pathname.split('/')[1]}/pool-indstillinger`; }
  state(id) { return this.ha?.states?.[this.config[id]]; }
  raw(id) { return this.state(id)?.state; }
  txt(id, suffix='') { const v = this.raw(id); return valid(v) ? `${safe(v)}${suffix}` : 'Ikke tilgængelig'; }
  num(id) { return number(this.raw(id)); }
  fmt(v, digits=1) { return v == null ? 'Ikke tilgængelig' : v.toLocaleString('da-DK',{minimumFractionDigits:digits,maximumFractionDigits:digits}); }
  on(id) { return this.raw(id) === 'on'; }
  icon(name) { return `<ha-icon icon="mdi:${name}"></ha-icon>`; }
  premium() { return this.config.layout === 'premium'; }
  mount() {
    if (!this.isConnected) return;
    if (this.premium()) return this.mountPremium();
    this.shadowRoot.innerHTML = `<style>${HAPoolCard.css}</style><ha-card>
      <header class="top"><div class="brand"><span class="brand-mark">${this.icon('pool')}</span><div><h1>Pool</h1><p>Drift, historik og indstillinger samlet ét sted</p></div></div><nav class="tabs" role="tablist" aria-label="Pool"><a class="tab on" role="tab" aria-selected="true" href="${safe(this.poolPath())}" data-pool-tab="pool">${this.icon('view-dashboard-outline')}<span>Pool</span></a><a class="tab" role="tab" aria-selected="false" href="${safe(this.settingsPath())}" data-pool-tab="settings">${this.icon('cog-outline')}<span>Indstillinger</span></a></nav></header>
      <div class="dashboard">
        <div class="kpis" id="kpis"></div>
        <section class="panel camera-panel"><h2>${this.icon('cctv')} Livekamera <span class="live">● Live</span></h2><div class="camera-frame" id="camera"></div><div class="presence" id="presence"></div></section>
        <section class="panel pump-panel"><h2>${this.icon('pump')} Pumpestyring</h2><div id="pumpBody"></div></section>
        <section class="panel history-panel"><h2>${this.icon('chart-areaspline')} Historik – sidste 7 dage</h2><div id="history"></div></section>
        <section class="panel forecast-panel"><h2>${this.icon('chart-line')} Prognose – forventet vandtemperatur</h2><div id="forecast"></div></section>
        <section class="panel service-panel"><h2>${this.icon('wrench')} Service og handlinger</h2><div id="service"></div></section>
        <section class="panel advice-panel"><h2>${this.icon('lightbulb-on-outline')} Status, rådgivning og anbefalinger</h2><div id="advice"></div></section>
        <section class="panel winter-panel"><h2>${this.icon('snowflake')} Vinterblokering</h2><div id="winter"></div></section>
      </div><div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    </ha-card>`;
    this.signatures.clear(); this.update(); this.mountCamera();
    if (!this.historyTimer) this.historyTimer = setInterval(() => this.fetchHistory(), 600000);
    if (!this.timerTick) this.timerTick = setInterval(() => this.updateTimers(), 1000);
  }
  // layout: "premium": same build as the energy pages (Claude AI, 2026-12-02). The classic look below is unchanged.
  mountPremium() {
    const tab = (key, href, icon, label, on) => `<a class="tab ${on?'on':''}" role="tab" aria-selected="${on}" href="${safe(href)}" data-pool-tab="${key}">${this.icon(icon)}<span>${label}</span></a>`;
    this.shadowRoot.innerHTML = `<style>${HAPoolCard.premiumCss}${ROBOT_HERO_STYLE}</style><ha-card>
      <header class="top"><div class="brand"><span class="brand-mark">${this.icon('pool')}</span><div><h1>${safe(this.config.title||'Pool')}</h1><p>Vand, pumpe og vedligehold</p></div></div><nav class="tabs swiper" role="tablist" aria-label="Pool">${tab('pool',this.poolPath(),'view-dashboard-outline','Pool',true)}${tab('settings',this.settingsPath(),'cog-outline','Indstillinger',false)}</nav></header>
      <div id="hero"></div>
      <div class="cols">
        <section class="panel"><h3>Pumpen</h3><div id="pumpBody"></div></section>
        <section class="panel"><h3>Status og råd</h3><div id="advice"></div></section>
        <section class="panel wide"><h3>Vandtemperatur</h3><p class="lead" id="histLead"></p><div id="history"></div></section>
        <section class="panel"><h3>Pumpens køretid</h3><div id="runtime"></div></section>
        <section class="panel"><h3>De næste dage</h3><div id="forecast"></div></section>
        <section class="panel wide"><div class="ph"><h3>Livekamera</h3><span class="live"><i></i>Live</span></div><div class="camera-frame" id="camera"></div><div id="presence"></div></section>
        <details class="panel wide" id="svc"><summary><h3>Returskyl</h3><span id="svcState"></span>${this.icon('chevron-down')}</summary><div id="service"></div></details>
        <section class="panel wide" id="winterPanel"><h3>Vinterpause</h3><div id="winter"></div></section>
      </div><div class="feedback" id="feedback" role="status" aria-live="polite"></div></ha-card>`;
    this.signatures.clear(); this.update(); this.mountCamera();
    if (!this.historyTimer) this.historyTimer = setInterval(() => this.fetchHistory(), 600000);
    if (!this.timerTick) this.timerTick = setInterval(() => this.updateTimers(), 1000);
  }
  updatePremium() {
    if (!this.shadowRoot.getElementById('hero') || !this.ha) return;
    const n = (id,d=1,u='') => { const v=this.num(id); return v==null ? '' : `${this.fmt(v,d)}${u}`; };
    const water=this.num('water'), rise=this.num('rise'), ready=this.num('ready'), runtime=this.num('runtime'), goal=this.num('goal');
    const ws=this.state('winter'), blocked=ws?.state!=='off', override=ws?.attributes?.status==='override', fault=ws?.attributes?.sensor_ok===false;
    const running=this.on('running'), warn=this.raw('warning'), warned=valid(warn)&&warn!=='OK';
    const pct = runtime!=null&&goal>0 ? 100*runtime/goal : null;
    const sub = blocked ? 'Vinterpause. Pumpen holdes slukket.' : water!=null&&ready!=null ? (water>=ready ? 'Varmt nok til at bade' : `${this.fmt(ready-water)} °C under badetemperaturen på ${this.fmt(ready,0)} °C`) : '';
    this.patch('hero', robotHero({
      eyebrow:'Poolen', icon:blocked?'mdi:snowflake':'mdi:pool', tone:fault||(warned&&!blocked)?'warn':blocked?'rest':running?'ok':'live',
      pill: blocked?'Vinterpause':override?'Midlertidigt i gang':running?'Pumpen kører':'Pumpen holder pause',
      big: water==null?'Ingen måling':`${this.fmt(water)} °C`, sub,
      ring: blocked ? `<div class="rh-ring none" style="--p:0"><div>${this.icon('snowflake')}</div></div>` : valueRing(pct, runtime==null?'—':`${this.fmt(runtime)} t`, goal==null?'kørt i dag':`af ${this.fmt(goal,0)} t`, pct>=100?'ok':'live'),
      stats: [
        ['I dag', this.num('low')==null?'':`${n('low')} – ${n('high')} °C`, rise==null?'':`${rise>=0?'+':'−'}${this.fmt(Math.abs(rise))} °C siden i nat`],
        !blocked && ['Pumpe', running?'Kører':this.raw('running')==='off'?'Stoppet':'Ukendt', valid(this.raw('status'))?this.raw('status'):'', running?'ok':''],
        ['Strøm lige nu', n('power',0,' W')], ['Strøm i dag', n('energy',2,' kWh'), n('cost',2,' kr.')],
      ].filter(Boolean),
    }));
    const runs=(id)=>this.state(id)?.state==='active';
    const tl=(id,label)=>runs(id)?`<div class="kv"><span>${label}</span><b data-timer="${id}">${this.timer(id)}</b></div>`:'';
    this.patch('pumpBody', `<button class="sw ${this.on('automatic')?'on':''}" data-toggle="automatic" aria-pressed="${this.on('automatic')}">${this.icon('autorenew')}<span><b>Automatisk styring</b><small>${this.on('automatic')?'Til':'Fra'}</small></span><i></i></button>
      ${blocked?`<p class="note">${this.icon('snowflake')}<span>Pumpens knapper er låst i vinterpausen. En kort start kan vælges under Indstillinger.</span></p>`:`
      ${pct==null?'':`<div class="kv"><span>Kørt i dag</span><b>${this.fmt(runtime)} af ${this.fmt(goal)} t</b></div><div class="bar"><i style="width:${Math.min(100,Math.max(0,pct))}%"></i></div>`}
      <div class="gos"><button class="go primary" data-pump>${this.icon(this.on('pump')?'stop':'play')}<span>${this.on('pump')?'Sluk pumpen':'Kør 1 time'}</span></button><button class="go" data-after>${this.icon('account-swim')}<span>Efter badning</span></button><button class="go" data-script="pause1">${this.icon('pause')}<span>Pause 1 time</span></button><button class="go" data-script="pause2">${this.icon('pause')}<span>Pause 2 timer</span></button></div>
      <label class="field"><span>Manuel drift</span><select data-mode>${(this.state('mode')?.attributes?.options||[]).map(o=>`<option value="${safe(o)}" ${o===this.raw('mode')?'selected':''}>${safe(o)}</option>`).join('')}</select></label>
      ${this.on('pause')?`<p class="note warn">${this.icon('pause-circle')}<span>Pumpen er sat på pause</span></p>`:''}${tl('manualTimer','Manuel drift slutter om')}${tl('afterTimer','Efter badning slutter om')}`}`);
    const row=(icon,label,value,tone='')=>value?`<div class="li ${tone}">${this.icon(icon)}<span>${label}</span><b>${safe(value)}</b></div>`:'';
    const val=id=>valid(this.raw(id))?this.raw(id):'';
    const maint=val('maintenance');
    this.patch('advice', `<div class="list">${row(warned?'alert-circle-outline':'check-circle-outline','Status',val('warning')==='OK'?'Alt i orden':val('warning'),warned?'warn':'ok')}${row('calendar-check','Næste handling',val('next'))}${blocked?'':row('weather-sunny','Bedste badetid',val('swim'))}${blocked?'':row('progress-check','Filtreret i dag',this.num('filter')==null?'':`${this.fmt(this.num('filter'),0)} %`)}${row('pool','Cover',this.raw('cover')==null?'':this.on('cover')?'På':'Af')}${row('wrench','Vedligehold',maint,/forfalden/i.test(maint)&&!blocked?'warn':'')}</div>`);
    const lead=this.shadowRoot.getElementById('histLead'), temps=this.history.map(d=>d.temp).filter(v=>v!=null);
    const leadText=temps.length?`Sidste 7 dage. Lavest ${this.fmt(Math.min(...temps))} °C, højest ${this.fmt(Math.max(...temps))} °C.`:'';
    if(lead&&lead.textContent!==leadText)lead.textContent=leadText;
    this.patch('history', this.lineChart(this.history.map(d=>({l:this.weekday(d.key),v:d.temp})), null, 'Henter historik …'));
    this.patch('runtime', this.barChart(this.history.map(d=>({l:this.weekday(d.key),v:d.pump})), goal));
    if (this.chartsWait && this.history.length) { this.chartsWait = false; this.chartsIn(0, ['history', 'runtime']); }
    const fp=this.state('forecast')?.attributes?.forecast_points, est=this.num('forecast');
    let fc=(Array.isArray(fp)?fp:[]).map(p=>({l:this.dayLabel(p),v:number(p.temperature??p.temp??p.value)})).filter(p=>p.v!=null);
    if(fc.length<2)fc=est==null?[]:[{l:'Nu',v:water??est},{l:'Forventet',v:est}];
    this.patch('forecast', fc.length?`${this.lineChart(fc, blocked?null:ready,'')}<p class="lead">Prognosen rammer: ${this.txt('accuracy')}</p>`:'<p class="lead">Der er ingen prognose lige nu.</p>');
    this.patch('presence', `<div class="pres">${this.raw('terrace')==null?'':`<span class="${this.on('terrace')?'on':''}">${this.icon('account')}${this.on('terrace')?'Person på terrassen':'Ingen på terrassen'}</span>`}${this.on('afterPending')?`<span class="on">${this.icon('account-swim')}Rensning efter badning venter</span>`:''}</div>`);
    const sst=this.raw('service')||'Inaktiv', el=this.shadowRoot.getElementById('svcState');
    if(el&&el.textContent!==sst)el.textContent=sst;
    const svc=this.shadowRoot.getElementById('svc'); if(svc&&sst!=='Inaktiv'&&!svc.open)svc.open=true;
    const allowed={Inaktiv:['prepare'],'Klar til BACKWASH':['backwash','abort'],'BACKWASH kører':['abort'],'Klar til RINSE':['rinse','abort'],'RINSE kører':['abort'],'Sæt på FILTER':['finish','abort']}[sst]||[];
    const steps=[['Forbered','prepare','cog'],['Returskyl','backwash','filter'],['Efterskyl','rinse','water'],['Afslut','finish','check']];
    const btn=([label,key,icon],i)=>`<button class="step ${allowed.includes(key)&&!(blocked&&key!=='abort')?'ready':''} ${key==='abort'?'danger':''}" data-script="${key}" ${!allowed.includes(key)||(blocked&&key!=='abort')?'disabled':''}>${i==null?'':`<small>${i+1}</small>`}${this.icon(icon)}<b>${label}</b></button>`;
    this.patch('service', `<div class="steps">${steps.map(btn).join('')}</div>${allowed.includes('abort')?btn(['Afbryd','abort','stop'],null):''}${tl('backwashTimer','Returskyl slutter om')}${tl('rinseTimer','Efterskyl slutter om')}<p class="note">${this.icon('information-outline')}<span>${blocked?'Returskyl er låst i vinterpausen.':'Flyt kun multiventilen, når pumpen er stoppet. Bekræft hvert trin.'}</span></p>`);
    this.patch('winter', `<div class="list">${row('snowflake','Status',fault?'Fejl på føleren':override?'Midlertidigt i gang':blocked?'Pumpen holdes slukket':'Ikke i gang',fault?'warn':'')}${row('thermometer-low','Grænse',n('winterThreshold',0,' °C'))}${row('calendar-range','Periode',ws?.attributes?.periode_tekst||'')}</div>${ws?.attributes?.aarsag?`<p class="lead">${safe(ws.attributes.aarsag)}</p>`:''}<a class="go" href="${safe(this.settingsPath())}" data-nav>${this.icon('cog-outline')}<span>Indstillinger for vinter</span></a>`);
  }
  weekday(key){const d=new Date(`${key}T12:00:00`);return `${['søn','man','tir','ons','tor','fre','lør'][d.getDay()]} ${d.getDate()}`;}
  dayLabel(p){const t=p.time??p.datetime??p.date??p.label??p.t;const d=new Date(t);return t==null?'':Number.isNaN(d.getTime())?String(t):/T\d\d:/.test(String(t))&&!/T00:00/.test(String(t))?d.toLocaleString('da-DK',{weekday:'short',hour:'2-digit',minute:'2-digit'}):this.weekday(d.toLocaleDateString('sv-SE'));}
  lineChart(pts, limit, empty){
    const vals=pts.map(p=>p.v).filter(v=>v!=null); if(!vals.length)return `<p class="lead">${empty||'Ingen måling'}</p>`;
    let min=Math.min(...vals,...(limit==null?[]:[limit])),max=Math.max(...vals,...(limit==null?[]:[limit])); const pad=Math.max(.5,(max-min)*.18); min-=pad; max+=pad;
    const N=pts.length,x=i=>(i+.5)*100/N,y=v=>100-(v-min)/(max-min)*100;
    let d='',pen=false; pts.forEach((p,i)=>{if(p.v==null){pen=false;return;}d+=`${pen?'L':'M'}${x(i).toFixed(2)} ${y(p.v).toFixed(2)}`;pen=true;});
    const few=N<=8, hi=vals.indexOf(Math.max(...vals)), lastI=N-1-[...pts].reverse().findIndex(p=>p.v!=null);
    const show=i=>few||i===0||i===lastI||pts[i].v===vals[hi];
    const lab=i=>few||i%Math.ceil(N/6)===0;
    return `<div class="lc" role="img" aria-label="${safe(pts.map(p=>`${p.l} ${p.v==null?'ingen måling':this.fmt(p.v)+' grader'}`).join(', '))}"><div class="lc-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${limit==null?'':`<line class="th" x1="0" x2="100" y1="${y(limit)}" y2="${y(limit)}"/>`}<path class="ln" d="${d}"/></svg>${limit==null?'':`<em style="top:${y(limit).toFixed(1)}%">Badetemperatur ${this.fmt(limit,0)} °C</em>`}${pts.map((p,i)=>p.v==null?'':`<i style="left:${x(i).toFixed(2)}%;top:${y(p.v).toFixed(2)}%" title="${safe(p.l)}: ${this.fmt(p.v)} °C">${show(i)?`<b>${this.fmt(p.v)}°</b>`:''}</i>`).join('')}</div><div class="xs">${pts.map((p,i)=>`<span>${lab(i)?safe(p.l):''}</span>`).join('')}</div></div>`;
  }
  barChart(pts, goal){
    const vals=pts.map(p=>p.v).filter(v=>v!=null); if(!vals.length)return '<p class="lead">Ingen køretid registreret.</p>';
    if(!vals.some(v=>v>=.05))return '<p class="lead">Pumpen har ikke kørt de sidste 7 dage.</p>';
    const max=Math.max(...vals,goal||0,1);
    return `<div class="bc">${pts.map(p=>`<div class="bc-c" title="${safe(p.l)}: ${this.fmt(p.v??0)} t"><b>${p.v==null?'':this.fmt(p.v)}</b><span><i style="height:${Math.max(0,(p.v??0)/max*100)}%"></i></span><small>${safe(p.l)}</small></div>`).join('')}</div>${goal?`<p class="lead">Timer pr. dag. Målet er ${this.fmt(goal)} t.</p>`:''}`;
  }
  patch(id, html) {
    const el = this.shadowRoot.getElementById(id);
    if (!el || this.signatures.get(id) === html) return;
    this.signatures.set(id, html); el.innerHTML = html;
  }
  kpi(icon, label, value, detail, tone='') { return `<article class="kpi ${tone}">${this.icon(icon)}<span>${label}</span><strong>${value}</strong><small>${detail}</small></article>`; }
  update() {
    if (this.premium()) return this.updatePremium();
    if (!this.shadowRoot.getElementById('kpis') || !this.ha) return;
    const runtime = this.num('runtime'), goal = this.num('goal');
    const rise = this.num('rise');
    this.patch('kpis', [
      this.kpi('thermometer-water','Vandtemperatur',`${this.fmt(this.num('water'))} °C`,rise == null ? 'Udvikling ukendt' : `${rise >= 0 ? '+' : ''}${this.fmt(rise)} °C i dag`),
      this.kpi('pump','Pumpe',this.raw('running') === 'on' ? 'Kører' : this.raw('running') === 'off' ? 'Stoppet' : 'Ikke tilgængelig',this.txt('status'),this.on('running')?'good':''),
      this.kpi('flash','Aktuel effekt',`${this.fmt(this.num('power'),0)} W`,'Poolpumpe'),
      this.kpi('clock-outline','Køretid i dag',`${this.fmt(runtime)} t`,goal == null ? 'Mål ukendt' : `af ${this.fmt(goal)} t`),
      this.kpi('leaf','Elforbrug i dag',`${this.fmt(this.num('energy'),2)} kWh`,'Poolpumpe'),
      this.kpi('cash','Pris i dag',`${this.fmt(this.num('cost'),2)} kr.`,'Poolpumpe'),
    ].join(''));
    this.patch('presence',`<div class="chip ${this.on('afterPending')?'detected':''}">${this.icon('account-swim')}<span>Efter badning</span><b>${this.raw('afterPending')==='on'?'Venter':this.raw('afterPending')==='off'?'Ingen ventende':'Ikke tilgængelig'}</b></div><div class="chip ${this.on('terrace')?'detected':''}">${this.icon('account')}<span>Person på terrassen</span><b>${this.raw('terrace')==='on'?'Registreret':this.raw('terrace')==='off'?'Ingen registreret':'Ikke tilgængelig'}</b></div>`);
    const blocked = this.raw('winter') !== 'off';
    const mode = this.raw('mode');
    const progress = runtime != null && goal > 0 ? Math.min(100,Math.max(0,100*runtime/goal)) : 0;
    this.patch('pumpBody',`<div class="pump-controls">
      <div class="statebox ${this.on('pump')?'good':''}">${this.icon('pump')}<span>Pumpe</span><b>${this.raw('pump')==='on'?'Tændt':this.raw('pump')==='off'?'Slukket':'Ikke tilgængelig'}</b></div>
      <button data-toggle="automatic" class="statebox ${this.on('automatic')?'good':''}">${this.icon('autorenew')}<span>Automatisk styring</span><b>${this.on('automatic')?'Aktiv':'Inaktiv'}</b></button>
      <div class="statebox ${this.on('pause')?'warn':''}">${this.icon('pause-circle')}<span>Tvangspause</span><b>${this.on('pause')?'Aktiv':'Nej'}</b></div>
      <label class="mode-label">Manuel drift<select data-mode ${blocked?'disabled':''}>${(this.state('mode')?.attributes?.options||[]).map(o=>`<option value="${safe(o)}" ${o===mode?'selected':''}>${safe(o)}</option>`).join('')}</select></label>
    </div><div class="metric">${this.icon('timer-cog-outline')}<span class="tl">Normal daglig køretid</span> <b>${this.fmt(goal)} t</b><div class="progress"><i style="width:${progress}%"></i></div></div>
    <div class="timers"><span>${this.icon('hand-back-right-outline')}<em class="tl">Manuel override</em> <b data-timer="manualTimer">${this.timer('manualTimer')}</b></span><span>${this.icon('account-clock-outline')}<em class="tl">Efter badning</em> <b data-timer="afterTimer">${this.timer('afterTimer')}</b></span></div>
    <div class="actions"><button data-pump ${blocked?'disabled':''}>${this.on('pump')?'Sluk pumpe':'Start 1 time'}</button><button data-script="pause1" ${blocked?'disabled':''}>Pause 1 time</button><button data-script="pause2" ${blocked?'disabled':''}>Pause 2 timer</button><button data-after ${blocked?'disabled':''}>Efter badning</button></div>
    ${blocked?`<p class="notice warn">${this.icon('snowflake')} Pumpen er vinterblokeret. Se status nederst.</p>`:''}`);
    this.patch('history',this.historyChart()); this.patch('forecast',this.forecastChart());
    if (this.chartsWait && this.history.length) { this.chartsWait = false; this.chartsIn(0, ['history', 'runtime']); }
    this.patch('service',this.serviceView()); this.patch('advice',this.adviceView()); this.patch('winter',this.winterView());
  }
  timer(key) {
    const s=this.state(key); if(s?.state!=='active') return 'Inaktiv';
    const finish=s.attributes?.finishes_at; const seconds=finish?Math.max(0,Math.floor((new Date(finish).getTime()-Date.now())/1000)):null;
    if(seconds==null||!Number.isFinite(seconds)) return 'Aktiv';
    return `${Math.floor(seconds/3600)}:${String(Math.floor(seconds%3600/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
  }
  updateTimers(){for(const el of this.shadowRoot.querySelectorAll('[data-timer]')){const value=this.timer(el.dataset.timer);if(el.textContent!==value)el.textContent=value;}}
  serviceView(){
    const state=this.raw('service')||'Inaktiv';
    const phases=[['Forbered','prepare'],['Backwash','backwash'],['Afbryd','abort'],['Rinse','rinse'],['Afslut','finish']];
    const allowed={Inaktiv:['prepare'],'Klar til BACKWASH':['backwash','abort'],'BACKWASH kører':['abort'],'Klar til RINSE':['rinse','abort'],'RINSE kører':['abort'],'Sæt på FILTER':['finish','abort']};
    const can=allowed[state]||[]; const blocked=this.raw('winter')!=='off';
    return `<div class="workflow">${phases.map(([label,key],i)=>`<button class="phase ${can.includes(key)?'ready':''} ${key==='abort'?'danger':''}" data-script="${key}" ${!can.includes(key)||(blocked&&key!=='abort')?'disabled':''}><small>0${i+1}</small>${this.icon(['cog','filter','stop','water','check'][i])}<b>${label}</b></button>`).join('')}</div><div class="timers"><span>${this.icon('information-outline')}<em class="tl">Status</em> <b>${safe(state)}</b></span><span>${this.icon('filter')}<em class="tl">Backwash</em> <b data-timer="backwashTimer">${this.timer('backwashTimer')}</b></span><span>${this.icon('water')}<em class="tl">Rinse</em> <b data-timer="rinseTimer">${this.timer('rinseTimer')}</b></span></div><p class="hint">Flyt kun multiventilen, når pumpen er stoppet. Bekræft hvert trin før start.</p>`;
  }
  adviceView(){const rows=[['filter','Filtreringsfremdrift','progress-check'],['warning','Statusadvarsel','alert-circle-outline'],['next','Næste handling','calendar-check'],['swim','Bedste badetid','weather-sunny'],['cover','Coverstatus','pool'],['maintenance','Vedligeholdelse','wrench']];return `<div class="advice-grid">${rows.map(([key,label,icon])=>`<div class="advice-row">${this.icon(icon)}<span>${label}</span><b>${key==='cover'?(this.on('cover')?'På':'Af'):this.txt(key)}</b></div>`).join('')}</div>`;}
  winterView(){const s=this.state('winter');const blocked=s?.state==='on',override=s?.attributes?.status==='override';const fault=s?.attributes?.sensor_ok===false;const status=fault?'Sensorfejl':override?'Midlertidig override':blocked?'Aktiv':'Ikke aktiv';return `<div class="winter ${blocked?'blocked':''} ${override?'override':''}"><div class="winter-stats"><span>${this.icon('snowflake')}<em class="tl">Status</em> <b>${status}</b></span><span>${this.icon('thermometer-water')}<em class="tl">Vand</em> <b>${this.txt('water',' °C')}</b></span><span>${this.icon('thermometer-low')}<em class="tl">Grænse</em> <b>${this.txt('winterThreshold',' °C')}</b></span><span>${this.icon('calendar-range')}<em class="tl">Periode</em> <b>${safe(s?.attributes?.periode_tekst||'Ikke tilgængelig')}</b></span></div><p>${safe(s?.attributes?.aarsag||'Vinterstatus ikke tilgængelig')}</p><a href="${safe(this.settingsPath())}" data-nav>Åbn vinterindstillinger ${this.icon('arrow-right')}</a></div>`;}
  async fetchHistory(){if(!this.ha?.callApi||!this.isConnected||Date.now()-this.historyAt<600000)return;this.historyAt=Date.now();const start=new Date();start.setDate(start.getDate()-6);start.setHours(0,0,0,0);try{const ids=[this.config.water,this.config.runtime].join(',');const data=await this.ha.callApi('GET',`history/period/${encodeURIComponent(start.toISOString())}?filter_entity_id=${encodeURIComponent(ids)}&minimal_response`);if(!this.isConnected)return;const days=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return {key:d.toLocaleDateString('sv-SE'),label:d.toLocaleDateString('da-DK',{day:'numeric',month:'short'}),temps:[],pump:null};});for(const series of data||[]){const entity=series[0]?.entity_id;for(const item of series){const date=new Date(item.last_changed||item.last_updated);if(Number.isNaN(date.getTime()))continue;const day=days.find(d=>d.key===date.toLocaleDateString('sv-SE'));if(!day)continue;const n=number(item.state);if(n==null)continue;if(entity===this.config.water)day.temps.push(n);if(entity===this.config.runtime)day.pump=n;}}this.history=days.map(d=>({...d,temp:d.temps.length?d.temps.at(-1):null}));this.update();}catch(e){console.warn('Poolhistorik kunne ikke hentes',e);}}
  historyChart(){const pts=this.history;if(!pts.length)return '<p class="empty">Henter historik…</p>';const validPts=pts.map(d=>d.temp).filter(v=>v!=null);if(!validPts.length)return '<p class="empty">Ingen temperaturhistorik tilgængelig</p>';const min=Math.floor(Math.min(...validPts)-1),max=Math.ceil(Math.max(...validPts)+1),span=Math.max(1,max-min);const x=i=>40+i*82,y=v=>155-(v-min)/span*125;const line=pts.map((d,i)=>d.temp==null?'':`${i?'L':'M'} ${x(i)} ${y(d.temp)}`).join(' ');const bars=pts.map((d,i)=>d.pump==null?'':`<rect x="${x(i)-12}" y="${155-Math.min(d.pump,12)*5}" width="24" height="${Math.min(d.pump,12)*5}" rx="3" class="bar"/>`).join('');return `<svg viewBox="0 0 580 190" role="img" aria-label="Vandtemperatur og pumpekøretid i syv dage"><line x1="32" y1="155" x2="560" y2="155" class="axis"/>${bars}<path d="${line}" class="line"/>${pts.map((d,i)=>`<text x="${x(i)}" y="181" text-anchor="middle">${safe(d.label)}</text>${d.temp==null?'':`<circle cx="${x(i)}" cy="${y(d.temp)}" r="4" class="dot"><title>${safe(d.label)}: ${this.fmt(d.temp)} °C</title></circle>`}`).join('')}</svg><div class="legend"><span>● Vandtemperatur</span><span>▇ Pumpens køretid</span></div>`;}
  forecastChart(){const state=this.state('forecast'),points=state?.attributes?.forecast_points;let data=Array.isArray(points)?points:[];if(!data.length){const n=this.num('forecast');if(n!=null)data=[{temperature:this.num('water')??n},{temperature:n}];}const vals=data.map(p=>number(p.temperature??p.temp??p.value)).filter(v=>v!=null);if(!vals.length)return '<p class="empty">Prognose ikke tilgængelig</p>';const ready=this.num('ready');const min=Math.floor(Math.min(...vals,ready??Infinity)-1),max=Math.ceil(Math.max(...vals,ready??-Infinity)+1),span=Math.max(1,max-min);const x=i=>36+i*500/Math.max(1,vals.length-1),y=v=>150-(v-min)/span*120;return `<svg viewBox="0 0 560 185" role="img" aria-label="Forventet vandtemperatur"><line x1="35" y1="150" x2="545" y2="150" class="axis"/>${ready==null?'':`<line x1="35" y1="${y(ready)}" x2="545" y2="${y(ready)}" class="threshold"/><text x="38" y="${y(ready)-6}">Badeklar ${this.fmt(ready)} °C</text>`}<path d="${vals.map((v,i)=>`${i?'L':'M'} ${x(i)} ${y(v)}`).join(' ')}" class="line"/>${vals.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="4" class="dot"><title>${this.fmt(v)} °C</title></circle>`).join('')}</svg><div class="legend"><span>Forventet temperatur</span><span>Nøjagtighed: ${this.txt('accuracy')}</span></div>`;}
  async mountCamera(){const host=this.shadowRoot.getElementById('camera');if(!host||this.cameraCard||!this.ha)return;const entity=this.config.camera;const s=this.ha.states[entity];if(!s){host.innerHTML='<div class="empty">Kamera ikke tilgængeligt</div>';return;}try{const helpers=await window.loadCardHelpers();if(!host.isConnected)return;const card=await helpers.createCardElement({type:'picture-elements',camera_image:entity,camera_view:'live',elements:[],aspect_ratio:'16:9',tap_action:{action:'more-info'}});card.hass=this.ha;host.replaceChildren(card);this.cameraCard=card;}catch(e){host.innerHTML='<div class="empty">Livekamera kunne ikke indlæses</div>';console.warn('Poolkamera',e);}}
  async call(service,entity,data={}){try{const [domain,name]=service.split('.');await this.ha.callService(domain,name,{entity_id:entity,...data});this.feedback('Handling udført');}catch(e){this.feedback(`Handling mislykkedes: ${e.message||e}`);}}
  feedback(text){const el=this.shadowRoot.getElementById('feedback');if(!el)return;el.textContent=text;el.classList.add('show');clearTimeout(this.feedbackTimeout);this.feedbackTimeout=setTimeout(()=>el.classList.remove('show'),4000);}
  click(e){const el=e.target.closest('[data-script],[data-toggle],[data-after],[data-pump],[data-pool-tab],[data-nav]');if(!el)return;if(el.dataset.poolTab!==undefined){e.preventDefault();if(el.dataset.poolTab!=='pool'){savePoolTab(el.dataset.poolTab);history.pushState(null,'',el.href);window.dispatchEvent(new Event('location-changed'));}return;}if(el.dataset.nav!==undefined){e.preventDefault();history.pushState(null,'',el.href);window.dispatchEvent(new Event('location-changed'));return;}if(el.dataset.pump!==undefined){this.call('input_select.select_option',this.config.mode,{option:this.on('pump')?'Fra (til jeg tænder)':'1 time'});return;}if(el.dataset.toggle){this.call('input_boolean.toggle',this.config[el.dataset.toggle]);return;}if(el.dataset.after!==undefined){this.call('script.turn_on','script.pool_efterbad_start');return;}if(el.dataset.script){const key=el.dataset.script;if(['backwash','rinse','finish','prepare'].includes(key)&&!window.confirm('Bekræft at multiventilen står korrekt, og pumpen er stoppet før ventilen flyttes.'))return;this.call('script.turn_on',ACTIONS[key]);}}
  change(e){if(e.target.matches('[data-mode]'))this.call('input_select.select_option',this.config.mode,{option:e.target.value});}
  getCardSize(){return 18;}
}
HAPoolCard.css = `
:host{display:block;--pool-bg:var(--lovelace-background,var(--primary-background-color));--pool-card-bg:var(--dashboard-card-bg,var(--ha-card-background,var(--card-background-color)));--pool-border:var(--dashboard-border-neutral,var(--divider-color));--pool-accent:var(--dashboard-accent,var(--primary-color));--pool-success:var(--dashboard-success,var(--success-color));--pool-warning:var(--dashboard-warning,var(--warning-color));--pool-danger:var(--dashboard-danger,var(--error-color));--pool-muted:var(--secondary-text-color);--pool-text:var(--primary-text-color);font-family:var(--primary-font-family,inherit)}
*{box-sizing:border-box}ha-card{padding:16px;background:var(--pool-card-bg);color:var(--pool-text);box-shadow:var(--ha-card-box-shadow,0 8px 24px -12px rgba(0,0,0,.5));border:var(--ha-card-border-width,1px) solid var(--pool-border);border-radius:var(--ha-card-border-radius,18px)}button,select{font:inherit}.top{display:flex;align-items:center;justify-content:space-between;gap:16px 24px;flex-wrap:wrap;margin-bottom:18px}.brand{display:flex;align-items:center;gap:14px;min-width:0}.brand-mark{display:grid;place-items:center;width:46px;height:46px;border-radius:14px;color:var(--pool-accent);background:color-mix(in srgb,var(--pool-accent) 12%,transparent);border:1px solid color-mix(in srgb,var(--pool-accent) 32%,transparent)}.brand-mark ha-icon{--mdc-icon-size:26px}.brand h1{margin:0;font-size:26px;line-height:1.1;font-weight:700;letter-spacing:-.015em}.brand p{margin:3px 0 0;font-size:13.5px;color:var(--pool-muted)}.tabs{display:flex;gap:4px;padding:4px;border-radius:14px;background:var(--ha-card-background,var(--card-background-color));border:1px solid var(--divider-color,var(--pool-border));box-shadow:var(--ha-card-box-shadow,none);overflow-x:auto;scrollbar-width:none;max-width:100%}.tabs::-webkit-scrollbar{display:none}.tab{display:flex;align-items:center;gap:8px;padding:9px 16px;border-radius:10px;color:var(--pool-muted);font-size:14px;font-weight:550;white-space:nowrap;text-decoration:none;transition:color .18s ease,background-color .18s ease}.tab ha-icon{--mdc-icon-size:18px;color:var(--disabled-text-color,var(--pool-muted))}.tab:hover{color:var(--pool-text);background:var(--contrast1,color-mix(in srgb,var(--pool-text) 4%,transparent))}.tab.on{color:var(--pool-text);background:var(--dashboard-tab-selected-bg,color-mix(in srgb,var(--pool-accent) 14%,transparent));box-shadow:inset 0 0 0 1px var(--dashboard-tab-selected-border,var(--pool-accent)),0 0 18px -8px var(--pool-accent)}.tab.on ha-icon{color:var(--dashboard-icon-active,var(--pool-accent))}.tab:focus-visible{outline:2px solid var(--pool-accent);outline-offset:2px}.title{display:flex;gap:14px;align-items:center;margin-bottom:16px}.title>ha-icon{--mdc-icon-size:38px;color:var(--pool-accent)}h1{font-size:22px;margin:0;line-height:1.2}p{margin:0}.title p{font-size:12px;color:var(--pool-muted);margin-top:4px}.title a{margin-left:auto}.title a,.winter a{color:var(--pool-accent);text-decoration:none;display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700}.title a ha-icon,.winter a ha-icon{--mdc-icon-size:17px}.dashboard{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px}.kpis{grid-column:1/-1;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}.kpi,.panel{background:transparent;border:0;border-radius:var(--ha-card-border-radius,18px)}.kpi{display:flex;flex-direction:column;gap:5px;min-width:0;padding:14px}.kpi ha-icon{color:var(--pool-accent);--mdc-icon-size:25px}.kpi.good ha-icon{color:var(--pool-success)}.kpi span,.kpi small{font-size:11px;color:var(--pool-muted)}.kpi strong{font-size:clamp(16px,1.5vw,23px);line-height:1.2;overflow-wrap:anywhere}.panel{padding:14px;min-width:0}.panel h2{display:flex;align-items:center;gap:8px;font-size:15px;margin:0 0 12px}.panel h2 ha-icon{color:var(--pool-accent);--mdc-icon-size:20px}.camera-panel,.pump-panel{grid-column:span 6}.history-panel,.forecast-panel,.service-panel,.advice-panel{grid-column:span 6}.winter-panel{grid-column:1/-1}.live{margin-left:auto;color:var(--pool-success);font-size:11px}.camera-frame{aspect-ratio:16/9;overflow:hidden;border-radius:12px;background:color-mix(in srgb,var(--pool-text) 8%,var(--pool-card-bg))}.camera-frame>*{width:100%;height:100%}.presence,.pump-controls,.timers,.actions,.workflow,.advice-grid,.winter-stats{display:grid;gap:8px}.presence{grid-template-columns:1fr 1fr;margin-top:10px}.chip,.statebox,.metric,.mode-label,.timers span,.advice-row,.winter-stats span{border:1px solid var(--pool-border);border-radius:10px;background:color-mix(in srgb,var(--pool-accent) 4%,var(--pool-card-bg));padding:9px}.chip{display:grid;grid-template-columns:20px 1fr;gap:2px 7px;font-size:11px}.chip ha-icon{grid-row:span 2;--mdc-icon-size:19px;color:var(--pool-muted)}.chip b{color:var(--pool-muted)}.chip.detected{border-color:var(--pool-success)}.chip.detected b,.chip.detected ha-icon{color:var(--pool-success)}.pump-controls{grid-template-columns:1fr 1fr}.statebox{display:grid;grid-template-columns:23px 1fr;gap:2px 7px;text-align:left;color:var(--pool-text);font-size:11px}.statebox ha-icon{grid-row:span 2;color:var(--pool-accent)}.statebox b{font-size:13px}.statebox.good b{color:var(--pool-success)}.statebox.warn b{color:var(--pool-warning)}button.statebox{cursor:pointer}.mode-label{font-size:11px}.mode-label select{display:block;width:100%;margin-top:5px;padding:6px;background:var(--pool-card-bg);color:var(--pool-text);border:1px solid var(--pool-border);border-radius:7px}.metric{margin-top:9px;font-size:11px}.metric b{float:right}.progress{height:6px;background:var(--pool-border);border-radius:8px;overflow:hidden;margin-top:10px}.progress i{display:block;height:100%;background:var(--pool-accent)}.timers{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:9px}.timers span{font-size:11px}.timers b{float:right}.actions{grid-template-columns:repeat(4,1fr);margin-top:9px}.actions button,.phase{border:1px solid var(--pool-border);border-radius:9px;background:color-mix(in srgb,var(--pool-accent) 11%,var(--pool-card-bg));color:var(--pool-text);padding:9px;cursor:pointer;font-size:11px}.actions button:disabled,.phase:disabled{opacity:.43;cursor:default}.notice{margin-top:9px}.warn{color:var(--pool-warning)}svg{width:100%;height:auto;display:block;max-height:220px}svg .axis{stroke:var(--pool-border)}svg .line{fill:none;stroke:var(--pool-accent);stroke-width:3}svg .dot{fill:var(--pool-accent)}svg .bar{fill:color-mix(in srgb,var(--pool-accent) 55%,transparent)}svg .threshold{stroke:var(--pool-warning);stroke-dasharray:5 4}svg text{fill:var(--pool-muted);font-size:10px}.legend{display:flex;gap:18px;color:var(--pool-muted);font-size:11px}.workflow{grid-template-columns:repeat(5,minmax(0,1fr))}.workflow .phase{min-width:0;padding-left:4px;padding-right:4px}.workflow .phase b{min-width:0;max-width:100%;font-size:clamp(9px,2.4vw,13px);letter-spacing:0}.phase{display:flex;flex-direction:column;align-items:center;gap:4px}.phase.ready{border-color:var(--pool-accent)}.phase.danger.ready{border-color:var(--pool-danger);color:var(--pool-danger)}.phase ha-icon{--mdc-icon-size:20px}.phase small{align-self:flex-start;color:var(--pool-muted)}.hint,.empty{color:var(--pool-muted);font-size:11px;margin-top:10px}.advice-grid{grid-template-columns:1fr 1fr}.advice-row{display:grid;grid-template-columns:18px 1fr;gap:3px 7px;font-size:11px}.advice-row ha-icon{grid-row:span 2;color:var(--pool-accent);--mdc-icon-size:17px}.advice-row b{grid-column:2;overflow-wrap:anywhere}.winter{border:1px solid var(--pool-border);border-radius:10px;padding:10px}.winter.blocked,.winter.override{border-color:var(--pool-warning);background:color-mix(in srgb,var(--pool-warning) 8%,var(--pool-card-bg))}.winter-stats{grid-template-columns:repeat(4,1fr)}.winter-stats span{display:flex;flex-direction:column;gap:4px;font-size:11px}.winter-stats b{font-size:13px}.winter p{margin:10px 0;font-size:12px;color:var(--pool-muted)}.feedback{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);padding:8px 14px;border-radius:9px;background:var(--pool-card-bg);border:1px solid var(--pool-border);opacity:0;pointer-events:none}.feedback.show{opacity:1}
@media(max-width:1100px){.kpis{grid-template-columns:repeat(3,1fr)}}@media(max-width:700px){.kpis{grid-template-columns:repeat(2,1fr)}.camera-panel,.pump-panel,.history-panel,.forecast-panel,.service-panel,.advice-panel{grid-column:1/-1}.camera-panel{grid-row:1}.kpis{grid-row:2}.winter-panel{grid-row:3}.pump-panel{grid-row:4}.tabs{width:100%}.tab{flex:1 1 0;min-width:0;justify-content:center;padding:8px 6px;font-size:13px}.winter-stats{grid-template-columns:repeat(2,1fr)}}@media(max-width:380px){.kpis{grid-template-columns:1fr 1fr}.advice-grid{grid-template-columns:1fr}.workflow{gap:3px}.phase{padding:5px;font-size:9px}}
/* Tiles use the same design as the front page status buttons (custom:ha-home-status-card):
   accent edge that follows --dashboard-left-accent-width, card surface, shadow, big value on
   top, detail and label below, and a large faint drifting icon. Controls keep their own look. */
.kpi,.chip,.statebox,.mode-label,.metric,.timers span,.advice-row,.winter-stats span{--tile-accent:var(--state-info-icon,var(--info-color,#38bdf8));position:relative;isolation:isolate;overflow:hidden;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;align-items:stretch;gap:0;min-width:0;padding:10px 12px;border:0;border-left:calc(var(--dashboard-left-accent-width, 0) * 3px) solid color-mix(in srgb,var(--tile-accent) 78%,transparent);border-radius:15px;background:var(--surface,var(--ha-card-background,var(--card-background-color,#172536)));box-shadow:var(--dashboard-shadow-strong,var(--ha-card-box-shadow,0 8px 22px rgba(0,0,0,.22)));color:var(--gray800,var(--primary-text-color,#f8fafc));font:inherit;text-align:left}
.kpi{min-height:85px}
.kpi:nth-child(2){--tile-accent:var(--dashboard-icon-muted,var(--disabled-text-color,#64748b))}
.kpi.good{--tile-accent:var(--state-on-icon,var(--success-color,#20e3a2))}
.kpi:nth-child(3),.kpi:nth-child(6){--tile-accent:var(--orange,var(--warning-color,#fb923c))}
.kpi:nth-child(5){--tile-accent:var(--state-on-icon,var(--success-color,#20e3a2))}
.chip,.statebox,.timers span,.winter-stats span{--tile-accent:var(--dashboard-icon-muted,var(--disabled-text-color,#64748b))}
.chip.detected,.statebox.good{--tile-accent:var(--state-on-icon,var(--success-color,#20e3a2))}
.statebox.warn{--tile-accent:var(--warning-color,#f59e0b)}
.timers span:has(b[data-timer]){--tile-accent:var(--state-info-icon,var(--info-color,#38bdf8))}
.advice-row:nth-child(1){--tile-accent:var(--state-on-icon,var(--success-color,#20e3a2))}
.advice-row:nth-child(2){--tile-accent:var(--warning-color,#f59e0b)}
.advice-row:nth-child(4){--tile-accent:var(--orange,var(--warning-color,#fb923c))}
.advice-row:nth-child(6){--tile-accent:var(--dashboard-icon-muted,var(--disabled-text-color,#64748b))}
.winter-stats span:nth-child(2),.winter-stats span:nth-child(3){--tile-accent:var(--state-info-icon,var(--info-color,#38bdf8))}
.winter.blocked .winter-stats span:first-child,.winter.override .winter-stats span:first-child{--tile-accent:var(--warning-color,#f59e0b)}
.winter-stats span{border-radius:12px;background:color-mix(in srgb,var(--primary-text-color,#fff) 5%,var(--surface,var(--ha-card-background,var(--card-background-color,#172536))));box-shadow:0 4px 12px rgba(0,0,0,.14)}
.kpi strong,.chip b,.statebox b,.metric b,.timers b,.advice-row b,.winter-stats b{order:1;position:relative;z-index:2;display:block;float:none;min-width:0;margin:0;color:var(--gray800,var(--primary-text-color,#f8fafc));font-size:18px;font-weight:750;line-height:21px;overflow-wrap:anywhere}
.chip.detected b,.statebox.good b,.statebox.warn b{color:var(--gray800,var(--primary-text-color,#f8fafc))}
.metric .progress{order:2;position:relative;z-index:2;margin:6px 35px 4px 0;height:5px;background:color-mix(in srgb,var(--tile-accent) 18%,transparent)}
.metric .progress i{background:var(--tile-accent)}
.kpi small{order:3;position:relative;z-index:2;padding-right:35px;color:var(--gray600,var(--secondary-text-color,#a7b2c2));font-size:11px;line-height:14px}
.kpi span,.chip span,.statebox span,.metric .tl,.timers .tl,.advice-row span,.winter-stats .tl,.mode-label{order:4;position:relative;z-index:2;padding-right:35px;color:var(--gray700,var(--secondary-text-color,#cbd5e1));font-size:11px;font-weight:700;line-height:14px;font-style:normal;text-transform:none;letter-spacing:0}
.mode-label{order:0;justify-content:flex-start;gap:4px;padding-right:12px}
.mode-label select{position:relative;z-index:2;margin-top:2px}
.kpi>ha-icon,.chip>ha-icon,.statebox>ha-icon,.metric>ha-icon,.timers span>ha-icon,.advice-row>ha-icon,.winter-stats span>ha-icon{position:absolute;right:-10px;bottom:-10px;z-index:1;display:block;width:58px;height:58px;--mdc-icon-size:58px;margin:0;color:var(--tile-accent);opacity:.12;pointer-events:none;animation:poolTileDrift 5s ease-in-out infinite}
@keyframes poolTileDrift{50%{transform:translate(-4px,-3px) scale(1.04) rotate(-4deg);opacity:.22}}
@media(prefers-reduced-motion:reduce){.kpi>ha-icon,.chip>ha-icon,.statebox>ha-icon,.metric>ha-icon,.timers span>ha-icon,.advice-row>ha-icon,.winter-stats span>ha-icon{animation:none}}
.presence,.pump-controls,.timers,.advice-grid,.winter-stats{gap:10px}
.metric,.timers,.presence{margin-top:10px}
.winter{border:0;border-radius:15px;padding:0}
.winter.blocked,.winter.override{padding:10px;background:color-mix(in srgb,var(--pool-warning) 8%,transparent)}
@media(max-width:600px){.kpi,.chip,.statebox,.mode-label,.metric,.timers span,.advice-row,.winter-stats span{padding:9px}.kpi strong,.chip b,.statebox b,.metric b,.timers b,.advice-row b,.winter-stats b{font-size:16px;line-height:19px}.kpi small,.kpi span,.chip span,.statebox span,.metric .tl,.timers .tl,.advice-row span,.winter-stats .tl,.mode-label{font-size:10px;line-height:13px}.presence,.pump-controls,.timers,.advice-grid,.winter-stats,.kpis{gap:8px}}
`;
HAPoolCard.premiumCss = `
:host{display:block;container-type:inline-size;--ra:var(--dashboard-accent,var(--primary-color,#38bdf8));--rok:var(--dashboard-success,var(--success-color,#20e3a2));--rwarn:var(--dashboard-warning,var(--warning-color,#f59e0b));--rbad:var(--dashboard-danger,var(--error-color,#ff5d7a));--l:var(--divider-color,rgba(255,255,255,.12));--s:color-mix(in srgb,var(--primary-text-color) 4%,transparent);--in:color-mix(in srgb,var(--card-background-color,#191919) 55%,transparent);--m:var(--secondary-text-color);color:var(--primary-text-color);font-family:var(--primary-font-family,inherit)}
*{box-sizing:border-box}button,select{font:inherit;color:inherit}
ha-card{display:flex;flex-direction:column;gap:18px;padding:16px;background:var(--dashboard-card-bg,var(--ha-card-background,var(--card-background-color)));border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--l));border-radius:var(--ha-card-border-radius,18px);box-shadow:var(--ha-card-box-shadow,none)}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px 24px;flex-wrap:wrap}.brand{display:flex;align-items:center;gap:14px}.brand-mark{display:grid;place-items:center;width:46px;height:46px;border-radius:14px;color:var(--ra);background:color-mix(in srgb,var(--ra) 12%,transparent);border:1px solid color-mix(in srgb,var(--ra) 32%,transparent)}.brand-mark ha-icon{--mdc-icon-size:26px}h1{margin:0;font-size:26px;line-height:1.1;font-weight:700;letter-spacing:-.015em}.brand p{margin:3px 0 0;font-size:13.5px;color:var(--m)}
.tabs{display:flex;gap:4px;padding:4px;border-radius:14px;background:var(--ha-card-background,var(--card-background-color));border:1px solid var(--l)}.tab{display:flex;align-items:center;justify-content:center;gap:8px;padding:9px 16px;border-radius:10px;color:var(--m);font-size:14px;font-weight:550;text-decoration:none}.tab ha-icon{--mdc-icon-size:18px}.tab.on{color:var(--primary-text-color);background:var(--dashboard-tab-selected-bg,color-mix(in srgb,var(--ra) 14%,transparent));box-shadow:inset 0 0 0 1px var(--dashboard-tab-selected-border,var(--ra))}.tab.on ha-icon{color:var(--ra)}
.cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}.wide{grid-column:1/-1}
.panel{display:block;min-width:0;padding:18px;border-radius:20px;background:var(--s);border:1px solid var(--l)}h3{margin:0 0 12px;font-size:17px;font-weight:850}.lead{margin:0 0 10px;font-size:13.5px;line-height:1.4;color:var(--m)}.lead:empty{display:none}#forecast .lead,#runtime .bc+.lead,#winter .lead{margin:12px 0 0}
#pumpBody,#service,#winter{display:grid;gap:12px}.ph{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}.ph h3{margin:0}.live{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:700}.live i{width:8px;height:8px;border-radius:50%;background:var(--rbad)}
.sw{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:10px 14px;border-radius:15px;border:1px solid var(--l);background:var(--in);text-align:left;cursor:pointer}.sw>span{flex:1}.sw b{display:block;font-size:15px}.sw small{font-size:12.5px;color:var(--m)}.sw ha-icon{color:var(--m)}.sw.on ha-icon{color:var(--rok)}.sw.on{border-color:color-mix(in srgb,var(--rok) 50%,transparent)}.sw>i{position:relative;flex:none;width:42px;height:25px;border-radius:25px;background:color-mix(in srgb,var(--primary-text-color) 16%,transparent)}.sw>i::after{content:"";position:absolute;left:3px;top:3px;width:19px;height:19px;border-radius:50%;background:#fff;transition:transform .18s}.sw.on>i{background:var(--rok)}.sw.on>i::after{transform:translateX(17px)}
.note{display:flex;align-items:center;gap:11px;margin:0;padding:12px 14px;border-radius:15px;background:var(--in);border:1px solid var(--l);font-size:13.5px;line-height:1.4;color:var(--m)}.note ha-icon{flex:none;color:var(--ra)}.note.warn{border-color:color-mix(in srgb,var(--rwarn) 60%,transparent)}.note.warn ha-icon{color:var(--rwarn)}
.kv{display:flex;justify-content:space-between;gap:12px;font-size:14px;color:var(--m)}.kv b{color:var(--primary-text-color);font-variant-numeric:tabular-nums}.bar{height:8px;border-radius:8px;overflow:hidden;background:color-mix(in srgb,var(--primary-text-color) 10%,transparent)}.bar i{display:block;height:100%;border-radius:8px;background:var(--rok)}
.gos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.go{display:flex;align-items:center;justify-content:center;gap:9px;min-height:54px;padding:0 12px;border-radius:17px;border:1px solid var(--l);background:var(--in);color:inherit;font-size:14.5px;font-weight:800;text-decoration:none;cursor:pointer}.go.primary{background:color-mix(in srgb,var(--ra) 22%,transparent);border-color:color-mix(in srgb,var(--ra) 75%,transparent)}.go:active,.step:active:not(:disabled){transform:scale(.98)}.go ha-icon{--mdc-icon-size:21px}
.field{display:grid;gap:6px;font-size:13px;color:var(--m)}.field select{width:100%;min-height:48px;padding:0 12px;border:1px solid var(--l);border-radius:13px;background:var(--card-background-color,#191919);color:var(--primary-text-color);font-size:16px}
.li{display:grid;grid-template-columns:26px auto minmax(0,1fr);gap:12px;align-items:center;padding:12px 0;border-top:1px solid var(--l);font-size:14px}.li:first-child{border-top:0;padding-top:2px}.li ha-icon{color:var(--ra)}.li span{color:var(--m)}.li b{text-align:right;font-weight:700;overflow-wrap:anywhere}.li.ok ha-icon{color:var(--rok)}.li.warn ha-icon,.li.warn b{color:var(--rwarn)}
.lc-plot{position:relative;height:170px;margin-top:22px;border-bottom:1px solid var(--l)}.lc svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.ln{fill:none;stroke:var(--ra);stroke-width:2.5;stroke-linejoin:round;vector-effect:non-scaling-stroke}.th{stroke:var(--rwarn);stroke-width:1.5;stroke-dasharray:5 5;vector-effect:non-scaling-stroke}.lc em{position:absolute;right:0;transform:translateY(-120%);font-style:normal;font-size:12px;color:var(--m)}.lc-plot>i{position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--ra);box-shadow:0 0 0 2px var(--card-background-color,#191919)}.lc-plot>i b{position:absolute;left:50%;bottom:13px;transform:translateX(-50%);font-size:13px;font-style:normal;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums}
.xs{display:flex;margin-top:8px}.xs span{flex:1 1 0;min-width:0;text-align:center;font-size:12px;color:var(--m)}
.bc{display:flex;gap:8px;height:190px}.bc-c{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:6px}.bc-c b{font-size:13px;min-height:16px;font-variant-numeric:tabular-nums}.bc-c span{flex:1;display:flex;align-items:flex-end;justify-content:center;width:100%;border-bottom:1px solid var(--l)}.bc-c i{width:min(28px,70%);border-radius:4px 4px 0 0;background:var(--ra)}.bc-c small{font-size:12px;color:var(--m);text-align:center}
.camera-frame{aspect-ratio:16/9;overflow:hidden;border-radius:15px;background:#05080c;display:grid}.camera-frame>*{width:100%;min-height:0}.empty{display:grid;place-items:center;color:var(--m);font-size:14px}.pres{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:12px}.pres:empty{display:none}.pres span{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--m)}.pres .on{color:var(--primary-text-color);font-weight:700}.pres .on ha-icon{color:var(--rwarn)}
summary{display:flex;align-items:center;gap:12px;list-style:none;cursor:pointer}summary::-webkit-details-marker{display:none}summary h3{flex:1;margin:0}summary span{font-size:13.5px;color:var(--m)}details[open] summary{margin-bottom:14px}details[open] summary ha-icon{transform:rotate(180deg)}
.steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.step{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:82px;padding:8px 4px;border-radius:18px;border:1px solid var(--l);background:var(--in);font-size:13.5px;cursor:pointer}.step small{position:absolute;left:10px;top:8px;font-size:12px;color:var(--m)}.step ha-icon{color:var(--ra)}.step:disabled{opacity:.45;cursor:default}.step.ready{border-color:color-mix(in srgb,var(--ra) 75%,transparent);background:color-mix(in srgb,var(--ra) 18%,transparent)}.step.danger{min-height:56px;flex-direction:row;border-color:color-mix(in srgb,var(--rbad) 60%,transparent)}.step.danger ha-icon{color:var(--rbad)}
.feedback{position:fixed;left:50%;bottom:110px;z-index:20;transform:translate(-50%,20px);padding:12px 18px;border-radius:15px;background:var(--card-background-color,#222);border:1px solid var(--l);box-shadow:0 10px 30px rgba(0,0,0,.4);font-size:14px;opacity:0;pointer-events:none;transition:.2s}.feedback.show{opacity:1;transform:translate(-50%,0)}
button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid var(--ra);outline-offset:2px}
@container(max-width:760px){.cols{grid-template-columns:minmax(0,1fr)}.tabs{width:100%}.tab{flex:1 1 0}}
@container(max-width:420px){ha-card{padding:12px;gap:16px}.panel{padding:14px}.steps{grid-template-columns:repeat(2,minmax(0,1fr))}.xs span,.bc-c small{font-size:11px}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
`;
if(!customElements.get('ha-pool-card'))customElements.define('ha-pool-card',HAPoolCard);
window.customCards=window.customCards||[];window.customCards.push({type:'ha-pool-card',name:'HA Pool Card',description:'Pooldrift, historik og vinterblokering',preview:true});
console.info(`HA POOL CARD v${VERSION}`);

})();
