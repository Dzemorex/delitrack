'use strict';

/* ══ CONSTANTS ══ */
const VAT_DIVISOR=1.23, VAT_APPS=['uber','bolt'];
const APP_LABELS={glovo:'Glovo',wolt:'Wolt',uber:'Uber Eats',bolt:'Bolt Food'};
const APP_ORDER=['glovo','wolt','uber','bolt'];
const ZUS=157.56, APP_FEE=30, TAX_RATE=0.085, TAX_DEDUCT=0.915;

const pln=v=>v.toFixed(2)+' PLN';
const fmt2=v=>v.toFixed(2);

/* ══ CALC ══ */
function calcRecord(r){
  let raw=0,adj=0,orders=0;
  for(const[app,d]of Object.entries(r.appData||{})){
    orders+=d.orders||0;
    const e=d.earnings||0;
    raw+=e; adj+=VAT_APPS.includes(app)?e/VAT_DIVISOR:e;
  }
  const h=(r.hours||0)+(r.minutes||0)/60;
  return{rawEarnings:raw,adjustedEarnings:adj,totalOrders:orders,
         totalHoursF:h,hourlyRaw:h>0?raw/h:0,hourlyAdj:h>0?adj/h:0};
}

function formatDate(iso){if(!iso)return'—';const[y,m,d]=iso.split('-');return`${d}.${m}.${y}`;}
function formatHours(h,m){return`${h}h ${m}m`;}

/* ══ STORAGE — localStorage ══ */
let records=[], fuelInvoices=[];
function loadAll(){
  try{records=JSON.parse(localStorage.getItem('dt_records')||'[]');}catch{records=[];}
  try{fuelInvoices=JSON.parse(localStorage.getItem('dt_invoices')||'[]');}catch{fuelInvoices=[];}
  // migrate legacy
  records=records.map(r=>{
    if(!r.appData){const a=r.apps[0]||'glovo';r.appData={[a]:{orders:r.orders||0,earnings:r.rawEarnings||0}};delete r.rawEarnings;delete r.orders;}
    return r;
  });
  saveRecords();
}
function saveRecords(){localStorage.setItem('dt_records',JSON.stringify(records));}
function saveInvoices(){localStorage.setItem('dt_invoices',JSON.stringify(fuelInvoices));}

/* ══ LANGUAGE ══ */
let lang='en';
function applyTranslations(){
  const ispl=lang==='pl';
  document.getElementById('langToggle').textContent=ispl?'🇬🇧 EN':'🇵🇱 PL';
  const tabs=document.querySelectorAll('.tab');
  const labels=ispl?['Rekordy','+ Dodaj','Tydzień','◈ Evel','Statystyki']:['Records','+ Add','Week','◈ Evel','Stats'];
  tabs.forEach((t,i)=>{if(labels[i])t.textContent=labels[i];});
  tabs[3].classList.add('tab-ev');
  renderRecords(); renderWeek(); renderStats(); renderEvelstar();
}
document.getElementById('langToggle').addEventListener('click',()=>{lang=lang==='en'?'pl':'en';applyTranslations();});

/* ══ TABS ══ */
let searchQuery='';
document.querySelectorAll('.tab').forEach(btn=>{
  btn.addEventListener('click',()=>{
    document.querySelectorAll('.tab').forEach(b=>b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t=>t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    if(btn.dataset.tab==='stats')renderStats();
    if(btn.dataset.tab==='week')renderWeek();
    if(btn.dataset.tab==='evelstar')renderEvelstar();
  });
});

/* ══ PER-APP FIELDS ══ */
function getFormApps(){return[...document.querySelectorAll('input[name="apps"]:checked')].map(c=>c.value);}
function renderPerAppFields(){
  const apps=getFormApps();
  const saved={};
  APP_ORDER.forEach(a=>{const o=document.getElementById(`fO_${a}`);if(o)saved[a]={o:o.value,e:document.getElementById(`fE_${a}`)?.value||''};});
  document.getElementById('perAppFields').innerHTML='';
  apps.forEach(app=>{
    const isVat=VAT_APPS.includes(app);const prev=saved[app]||{};
    const b=document.createElement('div');b.className='per-app-block';
    b.innerHTML=`<div class="per-app-header ${app}">${APP_LABELS[app]}</div>
    <div class="per-app-inputs">
      <div class="per-app-input-wrap"><label>${lang==='pl'?'Zamówienia':'Orders'}</label><input type="number" id="fO_${app}" min="0" placeholder="0" value="${prev.o||''}" /></div>
      <div class="per-app-input-wrap"><label>${lang==='pl'?'Zarobki':'Earnings'} (PLN)</label><input type="number" id="fE_${app}" min="0" step="0.01" placeholder="0.00" value="${prev.e||''}" /></div>
    </div>
    ${isVat?`<div class="vat-note" id="vn_${app}">${lang==='pl'?'÷1.23 — podaj brutto':'÷1.23 applied — enter gross'}</div>`:''}`;
    document.getElementById('perAppFields').appendChild(b);
    b.querySelectorAll('input').forEach(i=>i.addEventListener('input',()=>{if(isVat)updateVatNote(app);updatePreview();}));
  });
  updatePreview();
}
function updateVatNote(app){
  const n=document.getElementById(`vn_${app}`),e=document.getElementById(`fE_${app}`);
  if(!n||!e)return;
  const raw=parseFloat(e.value)||0;
  n.textContent=raw>0?`÷1.23 → ${pln(raw/VAT_DIVISOR)}`:(lang==='pl'?'÷1.23 — podaj brutto':'÷1.23 applied — enter gross');
}
document.querySelectorAll('input[name="apps"]').forEach(cb=>cb.addEventListener('change',renderPerAppFields));

/* ══ PREVIEW ══ */
function updatePreview(){
  const apps=getFormApps();
  const h=parseInt(document.getElementById('fHours').value)||0;
  const m=parseInt(document.getElementById('fMinutes').value)||0;
  let orders=0,raw=0,adj=0;
  apps.forEach(app=>{
    const o=document.getElementById(`fO_${app}`);
    const e=document.getElementById(`fE_${app}`);
    orders+=o?(parseInt(o.value)||0):0;
    const r=e?(parseFloat(e.value)||0):0;
    raw+=r; adj+=VAT_APPS.includes(app)?r/VAT_DIVISOR:r;
  });
  const th=h+m/60;
  document.getElementById('pOrders').textContent=orders||'—';
  document.getElementById('pRawEarnings').textContent=raw?pln(raw):'—';
  document.getElementById('pEarnings').textContent=adj?pln(adj):'—';
  document.getElementById('pHourlyRaw').textContent=th>0&&raw?pln(raw/th)+'/h':'—';
  document.getElementById('pHourlyBefore').textContent=th>0&&adj?pln(adj/th)+'/h':'—';
}
['fHours','fMinutes','fDistance'].forEach(id=>document.getElementById(id)?.addEventListener('input',updatePreview));

/* ══ SUBMIT ══ */
document.getElementById('addForm').addEventListener('submit',e=>{
  e.preventDefault();
  const apps=getFormApps();
  if(!apps.length){alert(lang==='pl'?'Wybierz aplikację.':'Pick at least one app.');return;}
  const appData={};let has=false;
  apps.forEach(app=>{
    const o=parseInt(document.getElementById(`fO_${app}`)?.value)||0;
    const earn=parseFloat(document.getElementById(`fE_${app}`)?.value)||0;
    appData[app]={orders:o,earnings:earn};
    if(o>0||earn>0)has=true;
  });
  if(!has){alert(lang==='pl'?'Podaj dane.':'Enter orders or earnings.');return;}
  records.push({id:Date.now(),date:document.getElementById('fDate').value,apps,appData,
    hours:parseInt(document.getElementById('fHours').value)||0,
    minutes:parseInt(document.getElementById('fMinutes').value)||0,
    distance:parseFloat(document.getElementById('fDistance').value)||0});
  saveRecords();
  document.getElementById('addForm').reset();
  document.getElementById('perAppFields').innerHTML='';
  document.getElementById('fDate').value=new Date().toISOString().slice(0,10);
  updatePreview();
  document.querySelector('[data-tab="records"]').click();
  renderRecords();
});

/* ══ RECORDS ══ */
function renderRecords(){
  const list=document.getElementById('recordsList');
  document.getElementById('headerMeta').textContent=records.length+(lang==='pl'?' rekordów':' records');
  const q=searchQuery.toLowerCase();
  const filtered=records.filter(r=>!q||r.date.includes(q)||formatDate(r.date).includes(q)||r.apps.some(a=>APP_LABELS[a].toLowerCase().includes(q)));
  if(!filtered.length){list.innerHTML=`<div class="empty-state"><span>${records.length?'🔍':'📦'}</span><p>${records.length?(lang==='pl'?'Brak wyników.':'No results.'):(lang==='pl'?'Brak rekordów.':'No records yet.')}</p></div>`;return;}
  const sorted=[...filtered].sort((a,b)=>b.date.localeCompare(a.date));
  list.innerHTML=sorted.map(r=>{
    const c=calcRecord(r);const ri=records.indexOf(r);
    const badges=r.apps.map(a=>`<span class="app-badge ${a}">${APP_LABELS[a]}</span>`).join('');
    const appLines=r.apps.map(a=>{const d=r.appData[a]||{};const adj=VAT_APPS.includes(a)?(d.earnings||0)/VAT_DIVISOR:(d.earnings||0);return`<div class="record-stat">${APP_LABELS[a]}<br><strong>${d.orders||0} · ${fmt2(adj)} PLN</strong></div>`;}).join('');
    return`<div class="record-card" data-idx="${ri}">
      <button class="record-del-btn" data-del="${ri}">✕</button>
      <div class="record-header"><span class="record-date">${formatDate(r.date)}</span><div class="record-apps">${badges}</div></div>
      <div class="record-grid">${appLines}</div>
      <div class="record-grid" style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border)">
        <div class="record-stat">${lang==='pl'?'Dystans':'Distance'}<br><strong>${r.distance||0} km</strong></div>
        <div class="record-stat">${lang==='pl'?'Czas':'Time'}<br><strong>${formatHours(r.hours,r.minutes)}</strong></div>
        <div class="record-stat">${lang==='pl'?'Zam.':'Orders'}<br><strong>${c.totalOrders}</strong></div>
      </div>
      <div class="record-net">
        <span>${lang==='pl'?'Brutto':'Gross'}: <strong style="color:var(--muted)">${pln(c.rawEarnings)}</strong></span>
        <span>${lang==='pl'?'Adj.':'Adj.'}: <strong style="color:var(--accent)">${pln(c.adjustedEarnings)}</strong></span>
      </div>
    </div>`;
  }).join('');
  list.querySelectorAll('.record-card').forEach(card=>card.addEventListener('click',e=>{if(e.target.closest('.record-del-btn'))return;openRecordModal(records[parseInt(card.dataset.idx)]);}));
  list.querySelectorAll('.record-del-btn').forEach(btn=>btn.addEventListener('click',async e=>{e.stopPropagation();if(confirm(lang==='pl'?'Usunąć?':'Delete?')){records.splice(parseInt(btn.dataset.del),1);saveRecords();renderRecords();}}));
}
document.getElementById('searchInput').addEventListener('input',e=>{searchQuery=e.target.value;renderRecords();});

/* ══ RECORD MODAL ══ */
function openRecordModal(r){
  const c=calcRecord(r);
  const appRows=r.apps.map(a=>{const d=r.appData[a]||{};const isVat=VAT_APPS.includes(a);const adj=isVat?(d.earnings||0)/VAT_DIVISOR:(d.earnings||0);const m=isVat?' <span style="color:var(--muted);font-size:9px">(÷1.23)</span>':'';return`<div class="modal-row"><span><span class="app-badge ${a}" style="margin-right:3px">${APP_LABELS[a]}</span>${d.orders||0} ${lang==='pl'?'zam.':'ord.'}</span><strong>${pln(adj)}${m}</strong></div>`;}).join('');
  document.getElementById('modalContent').innerHTML=`
    <div class="modal-head"><div class="modal-title">${formatDate(r.date)}</div><div class="modal-apps">${r.apps.map(a=>`<span class="app-badge ${a}">${APP_LABELS[a]}</span>`).join('')}</div></div>
    <div class="modal-body">
      <div class="modal-col">
        <div class="modal-section-title">${lang==='pl'?'Aplikacje':'Per-app'}</div>
        ${appRows}
        <div class="modal-row"><span>${lang==='pl'?'Łącznie':'Total orders'}</span><strong>${c.totalOrders}</strong></div>
        <div class="modal-row"><span>${lang==='pl'?'Brutto':'Gross'}</span><strong>${pln(c.rawEarnings)}</strong></div>
        <div class="modal-row"><span>${lang==='pl'?'Po kor.':'Adjusted'}</span><strong class="green">${pln(c.adjustedEarnings)}</strong></div>
      </div>
      <div class="modal-col">
        <div class="modal-section-title">${lang==='pl'?'Zmiana':'Shift'}</div>
        <div class="modal-row"><span>${lang==='pl'?'Czas':'Time'}</span><strong>${formatHours(r.hours,r.minutes)}</strong></div>
        <div class="modal-row"><span>${lang==='pl'?'Dystans':'Distance'}</span><strong>${r.distance||0} km</strong></div>
        <div class="modal-section-title" style="margin-top:8px">${lang==='pl'?'Stawki':'Rates'}</div>
        <div class="modal-row"><span>PLN/h gross</span><strong>${pln(c.hourlyRaw)}/h</strong></div>
        <div class="modal-row"><span>PLN/h adj.</span><strong class="green">${pln(c.hourlyAdj)}/h</strong></div>
      </div>
    </div>
    <div class="modal-foot">
      <div class="modal-foot-cell"><div class="modal-foot-label">${lang==='pl'?'Brutto':'Gross'}</div><div class="modal-foot-val">${pln(c.rawEarnings)}</div></div>
      <div class="modal-foot-cell"><div class="modal-foot-label">${lang==='pl'?'Adj.':'Adj.'}</div><div class="modal-foot-val green">${pln(c.adjustedEarnings)}</div></div>
      <div class="modal-foot-cell"><div class="modal-foot-label">PLN/h g.</div><div class="modal-foot-val">${pln(c.hourlyRaw)}</div></div>
      <div class="modal-foot-cell"><div class="modal-foot-label">PLN/h a.</div><div class="modal-foot-val green">${pln(c.hourlyAdj)}</div></div>
    </div>`;
  document.getElementById('modalOverlay').classList.add('open');
}
document.getElementById('modalClose').addEventListener('click',()=>document.getElementById('modalOverlay').classList.remove('open'));
document.getElementById('modalOverlay').addEventListener('click',e=>{if(e.target===document.getElementById('modalOverlay'))document.getElementById('modalOverlay').classList.remove('open');});

/* ══ WEEK ══ */
function toISO(d){const y=d.getFullYear();const m=String(d.getMonth()+1).padStart(2,'0');const dd=String(d.getDate()).padStart(2,'0');return`${y}-${m}-${dd}`;}
function addDays(d,n){const r=new Date(d);r.setDate(r.getDate()+n);return r;}
function getWeekStart(d){const dt=new Date(d);const day=dt.getDay();dt.setDate(dt.getDate()+((day===0)?-6:1-day));dt.setHours(0,0,0,0);return dt;}
function getWeekNum(d){const u=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const dn=u.getUTCDay()||7;u.setUTCDate(u.getUTCDate()+4-dn);const ys=new Date(Date.UTC(u.getUTCFullYear(),0,1));return Math.ceil((((u-ys)/86400000)+1)/7);}
function fmtShort(iso){const[,m,d]=iso.split('-');return`${d}.${m}`;}
let wkSearch='';

function getWeeks(){
  const map={};
  records.forEach(r=>{if(!r.date)return;const ws=toISO(getWeekStart(new Date(r.date+'T12:00:00')));if(!map[ws])map[ws]=[];map[ws].push(r);});
  return Object.entries(map).sort((a,b)=>b[0].localeCompare(a[0]));
}

function renderWeek(){
  const list=document.getElementById('wkList');
  let weeks=getWeeks();
  if(wkSearch){const q=wkSearch.toLowerCase();weeks=weeks.filter(([ws])=>{const we=toISO(addDays(new Date(ws+'T12:00:00'),6));return fmtShort(ws).includes(q)||fmtShort(we).includes(q)||String(getWeekNum(new Date(ws+'T12:00:00'))).includes(q);});}
  document.getElementById('wkYearLabel').textContent=weeks.length?weeks.length+(lang==='pl'?' tyg.':' wks'):'';
  if(!weeks.length){list.innerHTML=`<div class="empty-state"><span>📅</span><p>${lang==='pl'?'Brak rekordów.':'No records yet.'}</p></div>`;return;}
  list.innerHTML=weeks.map(([wsISO,wkRecs])=>{
    const wsDate=new Date(wsISO+'T12:00:00');const weDate=addDays(wsDate,6);const weISO=toISO(weDate);
    let gross=0,adj=0,orders=0,hoursF=0;const appAgg={};const days=new Set();
    wkRecs.forEach(r=>{const c=calcRecord(r);gross+=c.rawEarnings;adj+=c.adjustedEarnings;orders+=c.totalOrders;hoursF+=c.totalHoursF;days.add(r.date);r.apps.forEach(a=>{if(!appAgg[a])appAgg[a]={adj:0,orders:0};const d=r.appData[a]||{};const raw=d.earnings||0;appAgg[a].adj+=VAT_APPS.includes(a)?raw/VAT_DIVISOR:raw;appAgg[a].orders+=d.orders||0;});});
    const hh=Math.floor(hoursF),mm=Math.round((hoursF-hh)*60);
    const ha=hoursF>0?adj/hoursF:0;
    const allApps=APP_ORDER.filter(a=>appAgg[a]);
    const badges=allApps.map(a=>`<span class="app-badge ${a}">${APP_LABELS[a]}</span>`).join('');
    const appLines=allApps.map(a=>`<div class="record-stat">${APP_LABELS[a]}<br><strong>${appAgg[a].orders} · ${fmt2(appAgg[a].adj)} PLN</strong></div>`).join('');
    return`<div class="wk-card" data-ws="${wsISO}">
      <div class="wk-card-header">
        <span class="wk-card-range">${fmtShort(wsISO)} – ${fmtShort(weISO)}.${weDate.getFullYear()}</span>
        <div style="display:flex;align-items:center;gap:5px"><span class="wk-card-num">${lang==='pl'?'Tyg.':'Wk'} ${getWeekNum(wsDate)}</span>${badges}</div>
      </div>
      <div class="record-grid">${appLines}</div>
      <div class="record-grid" style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border)">
        <div class="record-stat">${lang==='pl'?'Zamów.':'Orders'}<br><strong>${orders}</strong></div>
        <div class="record-stat">${lang==='pl'?'Dni':'Days'}<br><strong>${days.size}</strong></div>
        <div class="record-stat">${lang==='pl'?'Czas':'Time'}<br><strong>${hh}h ${mm}m</strong></div>
        <div class="record-stat">PLN/h<br><strong>${fmt2(ha)}</strong></div>
        <div class="record-stat">${lang==='pl'?'Brutto':'Gross'}<br><strong style="color:var(--muted)">${pln(gross)}</strong></div>
        <div class="record-stat">${lang==='pl'?'Adj.':'Adj.'}<br><strong style="color:var(--accent)">${pln(adj)}</strong></div>
      </div>
    </div>`;
  }).join('');
  list.querySelectorAll('.wk-card').forEach(card=>card.addEventListener('click',()=>{const ws=card.dataset.ws;const recs=getWeeks().find(([w])=>w===ws)?.[1]||[];openWeekModal(ws,recs);}));
}
document.getElementById('wkSearchInput').addEventListener('input',e=>{wkSearch=e.target.value;renderWeek();});

function openWeekModal(wsISO,wkRecs){
  const wsDate=new Date(wsISO+'T12:00:00');const weDate=addDays(wsDate,6);const weISO=toISO(weDate);
  let gross=0,adj=0,orders=0,hoursF=0;const appAgg={};const byDay={};
  wkRecs.forEach(r=>{const c=calcRecord(r);gross+=c.rawEarnings;adj+=c.adjustedEarnings;orders+=c.totalOrders;hoursF+=c.totalHoursF;if(!byDay[r.date])byDay[r.date]={gross:0,adj:0,orders:0,h:0};byDay[r.date].gross+=c.rawEarnings;byDay[r.date].adj+=c.adjustedEarnings;byDay[r.date].orders+=c.totalOrders;byDay[r.date].h+=c.totalHoursF;r.apps.forEach(a=>{if(!appAgg[a])appAgg[a]={gross:0,adj:0,orders:0};const d=r.appData[a]||{};const raw=d.earnings||0;appAgg[a].gross+=raw;appAgg[a].adj+=VAT_APPS.includes(a)?raw/VAT_DIVISOR:raw;appAgg[a].orders+=d.orders||0;});});
  const hh=Math.floor(hoursF),mm=Math.round((hoursF-hh)*60);
  const hr=hoursF>0?gross/hoursF:0,ha=hoursF>0?adj/hoursF:0;
  const allApps=APP_ORDER.filter(a=>appAgg[a]);
  const DN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const DNpl=['Nie','Pon','Wt','Śr','Czw','Pt','Sob'];
  const dn=lang==='pl'?DNpl:DN;
  const appRows=allApps.map(a=>{const d=appAgg[a];const m=VAT_APPS.includes(a)?' <span style="color:var(--muted);font-size:9px">(÷1.23)</span>':'';return`<div class="modal-row"><span><span class="app-badge ${a}" style="margin-right:3px">${APP_LABELS[a]}</span>${d.orders} ${lang==='pl'?'zam.':'ord.'}</span><strong>${pln(d.adj)}${m}</strong></div>`;}).join('');
  const weekISOs=Array.from({length:7},(_,i)=>toISO(addDays(wsDate,i)));
  const dayRows=weekISOs.filter(iso=>byDay[iso]).map(iso=>{const d=byDay[iso];const dh=Math.floor(d.h),dm=Math.round((d.h-dh)*60);const dayN=dn[new Date(iso+'T12:00:00').getDay()];return`<div class="modal-row"><span>${dayN} ${fmtShort(iso)}</span><strong>${pln(d.adj)} · ${dh}h${dm>0?' '+dm+'m':''}</strong></div>`;}).join('');
  document.getElementById('modalContent').innerHTML=`
    <div class="modal-head"><div class="modal-title">${fmtShort(wsISO)} – ${fmtShort(weISO)}</div><div class="modal-apps">${allApps.map(a=>`<span class="app-badge ${a}">${APP_LABELS[a]}</span>`).join('')}</div></div>
    <div class="modal-body">
      <div class="modal-col"><div class="modal-section-title">${lang==='pl'?'Aplikacje':'Per-app'}</div>${appRows}<div class="modal-row"><span>${lang==='pl'?'Zam. łącznie':'Total orders'}</span><strong>${orders}</strong></div><div class="modal-row"><span>${lang==='pl'?'Brutto':'Gross'}</span><strong>${pln(gross)}</strong></div><div class="modal-row"><span>${lang==='pl'?'Adj.':'Adjusted'}</span><strong class="green">${pln(adj)}</strong></div></div>
      <div class="modal-col"><div class="modal-section-title">${lang==='pl'?'Dni':'Days'}</div>${dayRows}<div class="modal-section-title" style="margin-top:6px">${lang==='pl'?'Stawki':'Rates'}</div><div class="modal-row"><span>${lang==='pl'?'Czas':'Time'}</span><strong>${hh}h ${mm}m</strong></div><div class="modal-row"><span>PLN/h gross</span><strong>${pln(hr)}/h</strong></div><div class="modal-row"><span>PLN/h adj.</span><strong class="green">${pln(ha)}/h</strong></div></div>
    </div>
    <div class="modal-foot">
      <div class="modal-foot-cell"><div class="modal-foot-label">${lang==='pl'?'Brutto':'Gross'}</div><div class="modal-foot-val">${pln(gross)}</div></div>
      <div class="modal-foot-cell"><div class="modal-foot-label">${lang==='pl'?'Adj.':'Adj.'}</div><div class="modal-foot-val green">${pln(adj)}</div></div>
      <div class="modal-foot-cell"><div class="modal-foot-label">PLN/h g.</div><div class="modal-foot-val">${pln(hr)}</div></div>
      <div class="modal-foot-cell"><div class="modal-foot-label">PLN/h a.</div><div class="modal-foot-val green">${pln(ha)}</div></div>
    </div>`;
  document.getElementById('modalOverlay').classList.add('open');
}

/* ══ STATS ══ */
function renderStats(){
  if(!records.length){['sTotalShifts','sTotalOrders'].forEach(id=>document.getElementById(id).textContent='0');['sTotalRaw','sTotalEarnings'].forEach(id=>document.getElementById(id).textContent='0.00 PLN');['sAvgHourlyRaw','sAvgHourlyBefore'].forEach(id=>document.getElementById(id).textContent='—');document.getElementById('sTotalDistance').textContent='0 km';document.getElementById('sTotalHours').textContent='0h 0m';document.getElementById('appBreakdown').innerHTML='';return;}
  let orders=0,raw=0,adj=0,hf=0,dist=0,shr=0,sha=0;const ac={},ae={},ao={};
  records.forEach(r=>{const c=calcRecord(r);orders+=c.totalOrders;raw+=c.rawEarnings;adj+=c.adjustedEarnings;hf+=c.totalHoursF;dist+=r.distance||0;shr+=c.hourlyRaw;sha+=c.hourlyAdj;r.apps.forEach(a=>{ac[a]=(ac[a]||0)+1;const d=r.appData[a]||{};const a2=VAT_APPS.includes(a)?(d.earnings||0)/VAT_DIVISOR:(d.earnings||0);ae[a]=(ae[a]||0)+a2;ao[a]=(ao[a]||0)+(d.orders||0);});});
  const th=Math.floor(hf),tm=Math.round((hf-th)*60);
  document.getElementById('sTotalShifts').textContent=records.length;
  document.getElementById('sTotalOrders').textContent=orders;
  document.getElementById('sTotalRaw').textContent=pln(raw);
  document.getElementById('sTotalEarnings').textContent=pln(adj);
  document.getElementById('sAvgHourlyRaw').textContent=pln(shr/records.length)+'/h';
  document.getElementById('sAvgHourlyBefore').textContent=pln(sha/records.length)+'/h';
  document.getElementById('sTotalDistance').textContent=dist.toFixed(1)+' km';
  document.getElementById('sTotalHours').textContent=`${th}h ${tm}m`;
  const items=APP_ORDER.filter(a=>ac[a]).map(a=>`<div class="breakdown-item"><span class="app-badge ${a}">${APP_LABELS[a]}</span><span style="font-size:12px;color:var(--muted)">${ao[a]} ${lang==='pl'?'zam.':'ord.'}</span><span class="breakdown-count">${pln(ae[a])}</span></div>`).join('');
  document.getElementById('appBreakdown').innerHTML=items?`<div class="breakdown-title">${lang==='pl'?'Aplikacje':'Per-app'}</div>${items}`:'';
}

/* ══ EVELSTAR ══ */
let evYear=new Date().getFullYear(),evMonth=new Date().getMonth();
const MN_EN=['January','February','March','April','May','June','July','August','September','October','November','December'];
const MN_PL=['Styczeń','Luty','Marzec','Kwiecień','Maj','Czerwiec','Lipiec','Sierpień','Wrzesień','Październik','Listopad','Grudzień'];

function evMonthRecs(){return records.filter(r=>{if(!r.date)return false;const d=new Date(r.date);return d.getFullYear()===evYear&&d.getMonth()===evMonth;});}
function evMonthInvs(){return fuelInvoices.filter(i=>{if(!i.date)return false;const d=new Date(i.date);return d.getFullYear()===evYear&&d.getMonth()===evMonth;});}

function renderEvelstar(){
  const mn=lang==='pl'?MN_PL:MN_EN;
  document.getElementById('evMonthLabel').textContent=`${mn[evMonth]} ${evYear}`;
  const recs=evMonthRecs();const invs=evMonthInvs();
  const fuelTotal=invs.reduce((s,i)=>s+(i.amount||0),0);
  const invCount=invs.length;
  document.getElementById('evFuelCount').textContent=invCount>0?`${invCount} ${lang==='pl'?'faktur':'invoices'}`:(lang==='pl'?'Brak faktur':'No invoices');
  renderInvoiceList(invs);
  if(!recs.length){
    document.getElementById('evEmpty').classList.add('visible');
    document.getElementById('evFuel').textContent=fuelTotal>0?'− '+pln(fuelTotal):'0.00 PLN';
    document.getElementById('evZus').textContent='− '+pln(ZUS);
    ['evGross','evVatCut','evAdj','evPartner','evTax','evNet'].forEach(id=>document.getElementById(id).textContent='—');
    document.getElementById('evNetSub').textContent='—';
    document.getElementById('evWaterfall').innerHTML='';document.getElementById('evBreakdown').innerHTML='';
    return;
  }
  document.getElementById('evEmpty').classList.remove('visible');
  let gross=0,adj=0;const appsUsed=new Set();const perApp={};
  recs.forEach(r=>{const c=calcRecord(r);gross+=c.rawEarnings;adj+=c.adjustedEarnings;r.apps.forEach(a=>{appsUsed.add(a);if(!perApp[a])perApp[a]={gross:0,adj:0,orders:0};const d=r.appData[a]||{};const raw=d.earnings||0;perApp[a].gross+=raw;perApp[a].adj+=VAT_APPS.includes(a)?raw/VAT_DIVISOR:raw;perApp[a].orders+=d.orders||0;});});
  const vatCut=gross-adj,partnerFee=appsUsed.size*APP_FEE;
  const taxBase=(adj-fuelTotal)*TAX_DEDUCT,tax=Math.max(0,taxBase*TAX_RATE);
  const takeHome=adj-fuelTotal-partnerFee-ZUS-tax;
  document.getElementById('evGross').textContent=pln(gross);
  document.getElementById('evVatCut').textContent='− '+pln(vatCut);
  document.getElementById('evAdj').textContent=pln(adj);
  document.getElementById('evFuel').textContent=fuelTotal>0?'− '+pln(fuelTotal):'0.00 PLN';
  document.getElementById('evPartnerLabel').textContent=`${lang==='pl'?'Opłata partnerska':'Partnership fee'} (${appsUsed.size} × 30 PLN)`;
  document.getElementById('evPartner').textContent='− '+pln(partnerFee);
  document.getElementById('evZus').textContent='− '+pln(ZUS);
  document.getElementById('evTax').textContent='− '+pln(tax);
  document.getElementById('evNet').textContent=pln(takeHome);
  document.getElementById('evNet').style.color=takeHome>=0?'var(--green)':'var(--red)';
  document.getElementById('evNetSub').textContent=`${recs.length} ${lang==='pl'?'zmian':'shifts'} · ${appsUsed.size} ${lang==='pl'?'aplik.':'apps'} · ${lang==='pl'?'podatek':'tax'} ${pln(tax)}`;
  const bars=[
    {label:lang==='pl'?'Adj.':'Adj.',val:adj,color:'var(--accent)',pct:100},
    {label:lang==='pl'?'Paliwo':'Fuel',val:fuelTotal,color:'var(--red)',pct:adj>0?(fuelTotal/adj)*100:0},
    {label:lang==='pl'?'Partner':'Partner',val:partnerFee,color:'#ff8c42',pct:adj>0?(partnerFee/adj)*100:0},
    {label:'ZUS',val:ZUS,color:'#c084fc',pct:adj>0?(ZUS/adj)*100:0},
    {label:lang==='pl'?'Podatek':'Tax',val:tax,color:'#f472b6',pct:adj>0?(tax/adj)*100:0},
    {label:lang==='pl'?'Na rękę':'Take-home',val:takeHome,color:'var(--green)',pct:adj>0?(takeHome/adj)*100:0},
  ];
  document.getElementById('evWaterfall').innerHTML=bars.map(b=>`<div class="ev-bar-row"><div class="ev-bar-label">${b.label}</div><div class="ev-bar-track"><div class="ev-bar-fill" style="width:${Math.max(0,b.pct).toFixed(1)}%;background:${b.color}"></div></div><div class="ev-bar-val">${pln(b.val)}</div></div>`).join('');
  const appRows=APP_ORDER.filter(a=>perApp[a]).map(a=>`<div class="ev-breakdown-row"><div class="ev-breakdown-cell"><span class="app-badge ${a}" style="font-size:9px">${APP_LABELS[a]}</span></div><div class="ev-breakdown-cell">${perApp[a].orders}</div><div class="ev-breakdown-cell">${pln(perApp[a].gross)}</div><div class="ev-breakdown-cell">${pln(perApp[a].adj)}</div></div>`).join('');
  document.getElementById('evBreakdown').innerHTML=appRows?`<div class="ev-breakdown-head"><span>${lang==='pl'?'Aplik.':'App'}</span><span>${lang==='pl'?'Zam.':'Orders'}</span><span>${lang==='pl'?'Brutto':'Gross'}</span><span>${lang==='pl'?'Adj.':'Adj.'}</span></div>${appRows}`:'';
}
document.getElementById('evPrevMonth').addEventListener('click',()=>{evMonth--;if(evMonth<0){evMonth=11;evYear--;}renderEvelstar();});
document.getElementById('evNextMonth').addEventListener('click',()=>{evMonth++;if(evMonth>11){evMonth=0;evYear++;}renderEvelstar();});

function renderInvoiceList(invs){
  const list=document.getElementById('evInvoiceList');
  if(!invs.length){list.innerHTML='';return;}
  list.innerHTML=[...invs].sort((a,b)=>a.date.localeCompare(b.date)).map(inv=>`<div class="ev-invoice-item"><span class="ev-invoice-date">${formatDate(inv.date)}</span><span class="ev-invoice-note">${inv.note||''}</span><span class="ev-invoice-amount">${pln(inv.amount)}</span><button class="ev-invoice-del" data-id="${inv.id}">✕</button></div>`).join('');
  list.querySelectorAll('.ev-invoice-del').forEach(btn=>btn.addEventListener('click',()=>{if(!confirm(lang==='pl'?'Usunąć fakturę?':'Delete invoice?'))return;fuelInvoices=fuelInvoices.filter(i=>i.id!==parseInt(btn.dataset.id));saveInvoices();renderEvelstar();}));
}
document.getElementById('evAddInvoiceBtn').addEventListener('click',()=>{const d=document.getElementById('fInvDate');if(!d.value){const nd=new Date(evYear,evMonth,new Date().getDate());d.value=nd.toISOString().slice(0,10);}document.getElementById('fuelModalOverlay').classList.add('open');});
document.getElementById('fuelModalClose').addEventListener('click',()=>document.getElementById('fuelModalOverlay').classList.remove('open'));
document.getElementById('fuelModalOverlay').addEventListener('click',e=>{if(e.target===document.getElementById('fuelModalOverlay'))document.getElementById('fuelModalOverlay').classList.remove('open');});
document.getElementById('fInvSave').addEventListener('click',()=>{
  const date=document.getElementById('fInvDate').value;
  const amount=parseFloat(document.getElementById('fInvAmount').value);
  if(!date){alert(lang==='pl'?'Podaj datę.':'Enter a date.');return;}
  if(!amount||amount<=0){alert(lang==='pl'?'Podaj kwotę.':'Enter an amount.');return;}
  fuelInvoices.push({id:Date.now(),date,amount,liters:parseFloat(document.getElementById('fInvLiters').value)||null,note:document.getElementById('fInvNote').value.trim()||null});
  saveInvoices();
  document.getElementById('fInvAmount').value='';document.getElementById('fInvLiters').value='';document.getElementById('fInvNote').value='';
  document.getElementById('fuelModalOverlay').classList.remove('open');
  renderEvelstar();
});

/* ══ EXPORT ══ */
document.getElementById('btnExportXlsx').addEventListener('click',()=>{
  if(!records.length){alert(lang==='pl'?'Brak rekordów.':'No records.');return;}
  const rows=[...records].sort((a,b)=>b.date.localeCompare(a.date)).map(r=>{
    const c=calcRecord(r);
    const row={'Date':formatDate(r.date),'Apps':r.apps.map(a=>APP_LABELS[a]).join(', '),'Orders':c.totalOrders,'Gross (PLN)':+c.rawEarnings.toFixed(2),'Adjusted (PLN)':+c.adjustedEarnings.toFixed(2),'Hours':r.hours,'Minutes':r.minutes,'Distance (km)':r.distance||0,'PLN/h gross':+c.hourlyRaw.toFixed(2),'PLN/h adj.':+c.hourlyAdj.toFixed(2)};
    APP_ORDER.forEach(a=>{if(r.appData[a]){const d=r.appData[a];const adj2=VAT_APPS.includes(a)?(d.earnings||0)/VAT_DIVISOR:(d.earnings||0);row[APP_LABELS[a]+' orders']=d.orders||0;row[APP_LABELS[a]+' earnings']=+adj2.toFixed(2);}});
    return row;
  });
  // simple CSV since no xlsx lib in PWA
  const keys=Object.keys(rows[0]);
  const csv=[keys.join(','),...rows.map(r=>keys.map(k=>`"${r[k]}"`).join(','))].join('\n');
  const blob=new Blob([csv],{type:'text/csv'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=`DeliTrack_${new Date().toISOString().slice(0,10)}.csv`;a.click();
  URL.revokeObjectURL(url);
});

/* ══ INIT ══ */
loadAll();
document.getElementById('fDate').value=new Date().toISOString().slice(0,10);
renderRecords();
renderWeek();
renderEvelstar();

if('serviceWorker' in navigator){
  window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
}
