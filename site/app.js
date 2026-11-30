/* Naftalan Kuryer — local-first functional mobile demo.
   A shared backend, protected courier login and GPS tracking are required for production. */
(() => {
  'use strict';
  const APP_KEY = 'nk-demo-v2';
  const CATEGORIES = [
    {id:'restaurant',name:'Restoran',desc:'İstədiyiniz yeməklər',image:'food.png',card:'s-food',icon:'utensils'},
    {id:'market',name:'Market',desc:'Gündəlik alış-veriş',image:'market.png',card:'s-market',icon:'shopping-cart'},
    {id:'pharmacy',name:'Aptek',desc:'Aptekdən sifariş',image:'pharmacy.png',card:'s-pharmacy',icon:'cross'},
    {id:'parcel',name:'Digər',desc:'Bağlama və digər sifarişlər',image:'parcel.png',card:'s-parcel',icon:'route'}
  ];
  const STATUS = {new:'Yeni sifariş',accepted:'Qəbul edildi',preparing:'Hazırlanır',onroad:'Yoldadır',delivered:'Çatdırıldı',cancelled:'Ləğv edildi'};
  const VALID_STATES = new Set(Object.keys(STATUS));
  const DEFAULT_COURIER = {name:'İlkin', phone:'+994 50 990 40 37'};
  const money = amount => `${Number(amount||0).toLocaleString('az-AZ',{minimumFractionDigits:2,maximumFractionDigits:2})} ₼`;
  const escapeHtml = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Venue list will be populated when the business list is supplied. No invented establishments.
  const VENUES = window.NK_VENUES && typeof window.NK_VENUES==='object' ? window.NK_VENUES : {};
  const venuesFor = type => Array.isArray(VENUES[type]) ? VENUES[type].filter(v=>v && typeof v.name==='string') : [];
  const COURIER_PANEL = document.body.dataset.panel === 'courier';

  const params = new URLSearchParams(location.search);
  let state = readState();
  const ui = {
    page: (location.hash.replace('#','') || 'home').split('/')[0],
    service: 'restaurant',

    selectedOrder: location.hash.startsWith('#track/') ? decodeURIComponent(location.hash.slice(7)) : null,
    courierSegment:'new',
    orderFilter:'all',
    search:'',
    draft:{customerName:state.name||'',venueId:'manual',venueName:'',pickup:'',dropoff:'',pickupCoords:null,dropoffCoords:null,phone:state.phone||'',details:'',notes:''},
    modal:null,
    locationPicker:null,
    chosenMapCoords:null,
    chosenMapAddress:''
  };
  const CUSTOMER_PAGES = new Set(['home','new','orders','track','profile']);
  const COURIER_PAGES = new Set(['courier','history','settings']);
  const pages = COURIER_PANEL ? COURIER_PAGES : CUSTOMER_PAGES;
  const defaultPage = COURIER_PANEL ? 'courier' : 'home';
  if(COURIER_PANEL) document.title='İlkin | Naftalan Kuryer — Kuryer paneli';
  if(ui.page==='catalog'&&!COURIER_PANEL){ui.page='new';ui.service=location.hash.includes('pharmacy')?'pharmacy':'market';history.replaceState(null,'','#new');}
  if(!pages.has(ui.page)) ui.page=defaultPage;

  function readState(){
    try {
      const raw = JSON.parse(localStorage.getItem(APP_KEY) || '{}');
      return {
        orders:Array.isArray(raw.orders)?raw.orders.filter(o=>o&&typeof o.id==='string'&&VALID_STATES.has(o.status)).slice(-200):[],
        online:raw.online!==false,
        fee:Number.isFinite(Number(raw.fee))?Number(raw.fee):2.5,
        phone:typeof raw.phone==='string'?raw.phone:'',
        name:typeof raw.name==='string'?raw.name:'',
        alerts:raw.alerts!==false,
        courierName:typeof raw.courierName==='string'&&raw.courierName.trim()?raw.courierName:DEFAULT_COURIER.name,
        courierPhone:DEFAULT_COURIER.phone
      };
    } catch { return {orders:[],online:true,fee:2.5,phone:'',name:'',alerts:true,courierName:DEFAULT_COURIER.name,courierPhone:DEFAULT_COURIER.phone}; }
  }
  const persist=()=>{try{localStorage.setItem(APP_KEY,JSON.stringify(state));}catch{toast('Yaddaşa yazmaq mümkün olmadı.');}};
  const findOrder=id=>state.orders.find(o=>o.id===id);
  const safeDate=date=>{try{return new Date(date).toLocaleString('az-AZ',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}catch{return '—';}};
  const cat=id=>CATEGORIES.find(c=>c.id===id)||CATEGORIES[0];
  const icons={
    'home':'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    'list':'<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4.5v-2h6v2M8 11h8M8 15h8"/>',
    'pin':'<path d="M20 10c0 5.2-8 12-8 12S4 15.2 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>',
    'bell':'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    'user':'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2z"/>',
    'search':'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    'arrow-right':'<path d="M4 12h16m-8-8 8 8-8 8"/>',
    'chevron-right':'<path d="m9 5 7 7-7 7"/>',
    'chevron-left':'<path d="m15 5-7 7 7 7"/>',
    'chevron-down':'<path d="m6 9 6 6 6-6"/>',
    'check':'<path d="m4 12 5 5L20 6"/>',
    'shopping-cart':'<circle cx="9" cy="20" r="1"/><circle cx="19" cy="20" r="1"/><path d="M2 4h3l3 11h12l2-8H6"/>',
    'utensils':'<path d="M4 2v9m4-9v9m-4-3h4m-2 3v11M15 22V2c5 0 6 5 6 9h-6"/>',
    'cross':'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
    'route':'<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a4 4 0 0 0 0-8h-4a4 4 0 0 1 0-8"/>',
    'package':'<path d="m12 2 9 5-9 5-9-5zM3 7v10l9 5 9-5V7M12 12v10"/>',
    'phone':'<path d="M7 2h3l2 5-3 2a17 17 0 0 0 6 6l2-3 5 2v3a5 5 0 0 1-5 5C9 21 3 15 2 7a5 5 0 0 1 5-5z"/>',
    'wallet':'<rect x="3" y="6" width="18" height="15" rx="3"/><path d="M3 10V5a2 2 0 0 1 2-2h12M15 13h6v5h-6a2.5 2.5 0 0 1 0-5z"/>',
    'note':'<path d="M14 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9M8 15l2 1 10-10-3-3L7 13z"/>',
    'clock':'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    'truck':'<path d="M3 7h11v11H3zM14 11h4l3 4v3h-7M7 18a2 2 0 1 0 4 0M16 18a2 2 0 1 0 4 0"/>',
    'map':'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16"/>',
    'coins':'<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 2 16 2 16 0V6M4 12v6c0 2 16 2 16 0v-6"/>',
    'settings':'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    'alert':'<path d="m12 3 10 18H2zM12 9v5M12 18h.01"/>',
    'close':'<path d="M5 5l14 14M19 5 5 19"/>',
    'message':'<path d="M21 11.5A8.5 8.5 0 0 1 12.5 20a9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3 8.5 8.5 0 0 1 21 11.5z"/>',
    'refresh':'<path d="M21 7v5h-5M3 17v-5h5M6 8a8 8 0 0 1 14-1M18 16a8 8 0 0 1-14 1"/>',
    'shield':'<path d="m12 2 8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5zM9 12l2 2 4-4"/>',
    'external':'<path d="M13 4h7v7M20 4 9 15M20 14v6H4V4h6"/>',
    'volume':'<path d="M4 9h4l5-5v16l-5-5H4zM16 9a4 4 0 0 1 0 6"/>',
    'copy':'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"/>',
    'logout':'<path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M15 7l5 5-5 5M20 12H9"/>'
  };
  const icon=(id,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${icons[id]||icons.package}</svg>`;
  const brand=()=>`<span class="brand" aria-label="Naftalan Kuryer"><svg viewBox="0 0 64 53" fill="none" aria-hidden="true"><path d="M2 22h16M6 30h12M10 38h8" stroke="currentColor" stroke-width="3.8" stroke-linecap="round"/><circle cx="26" cy="41" r="7" stroke="currentColor" stroke-width="4"/><circle cx="51" cy="41" r="7" stroke="currentColor" stroke-width="4"/><path d="M26 41h14l5-13h8l5 13M31 17l6 11-6 10M34 17l12 2" stroke="currentColor" stroke-width="4.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29" cy="8" r="6" fill="currentColor"/><path d="m30 17 7 9 9 1" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg><span class="brand-divider"></span><span class="brand-name">Naftalan<br/>Kuryer</span></span>`;
  const hero=(heroClass,content,extra='')=>`<div class="hero ${heroClass} ${extra}"><img class="hero-photo" src="/assets/naftalan-monument.jpg" alt="Naftalan şəhərinin abidəsi"/><div class="hero-shade"></div><div class="hero-content">${content}</div></div>`;
  const header=()=>`<div class="brand-line">${brand()}<div class="hero-actions"><button data-action="location" class="location-pill" aria-label="Xidmət ərazisi: Naftalan">${icon('pin','sm')} Naftalan ${icon('chevron-down','sm')}</button><button data-action="notifications" class="notification-btn" aria-label="Bildirişlər">${icon('bell')}${state.orders.some(o=>o.status==='new')?'<i class="notification-dot"></i>':''}</button></div></div>`;
  const button=(text,action,cls='primary-btn',attrs='')=>`<button type="button" class="${cls}" data-action="${action}" ${attrs}>${text}</button>`;
  const nav=()=>`<nav class="bottom-nav" aria-label="Əsas menyu">${(COURIER_PANEL ? [
    ['courier','home','Bu gün'],['history','list','Tarixçə'],['settings','settings','Ayarlar']
  ] : [
    ['home','home','Ana səhifə'],['orders','list','Sifarişlər'],['track','pin','İzləmə'],['profile','user','Profil']
  ]).map(([page,ic,label])=>`<button data-page="${page}" ${ui.page===page?'class="selected" aria-current="page"':''}>${icon(ic)}<span>${label}</span></button>`).join('')}</nav>`;
  const screen=(body,navbar=true)=>`<div class="shell"><main class="screen ${navbar?'':'no-nav'}">${body}</main>${navbar?nav():''}</div>`;
  const bakuDate=value=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Baku',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
  const isToday=date=>bakuDate(date)===bakuDate(Date.now());
  const dateHeading=()=>new Intl.DateTimeFormat('az-AZ',{timeZone:'Asia/Baku',weekday:'long',day:'numeric',month:'long'}).format(new Date());

  function homePage(){
    const cards=CATEGORIES.filter(c=>(`${c.name} ${c.desc}`).toLocaleLowerCase('az').includes(ui.search.toLocaleLowerCase('az'))).map(c=>
      `<button class="service-card ${c.card}" data-service="${c.id}"><strong class="service-name">${c.name}</strong><span class="service-arrow">${icon('chevron-right','sm')}</span><img src="/assets/${c.image}" alt="" loading="lazy"/></button>`).join('');
    return screen(`${hero('home-hero',`${header()}<div class="home-heading"><h1>Naftalanda<br/>sürətli<br/>çatdırılma!</h1><div class="scribble"></div><p>Obyekti seçin, sifarişi yazın, İlkin çatdırsın.</p></div>`)}
      <section class="home-main"><div class="searchbar">${icon('search')}<input id="service-search" name="service-search" placeholder="Haradan sifariş etmək istəyirsiniz?" aria-label="Xidmət axtar" value="${escapeHtml(ui.search)}" /></div><div class="services">${cards||'<p class="muted small">Uyğun xidmət tapılmadı.</p>'}</div>
      <button class="big-cta" data-page="new"><span class="big-cta-icon">${icon('package','lg')}</span><strong>Yeni sifariş yarat</strong><span class="round-arrow">${icon('arrow-right')}</span></button>
      <button type="button" class="home-courier-call" data-action="call-courier">${icon('phone')}<span><strong>İlkinə zəng et</strong><small>Kuryerlə telefonla əlaqə</small></span>${icon('chevron-right','sm')}</button>
      <div class="banner-info" style="margin-top:18px">${icon('shield')} <span>Naftalan üzrə çatdırılma • Ödəniş yalnız nağd</span></div><p class="demo-note">Demo versiya: sifariş məlumatları bu cihazda saxlanılır.</p></section>`);
  }

  function formField(id,label,placeholder,ic,inputType='text',required=false){
    const value=escapeHtml(ui.draft[id]);
    const input=id==='notes'||id==='details'?`<textarea id="${id}" name="${id}" rows="2" ${required?'required':''} placeholder="${placeholder}">${value}</textarea>`:
      `<input id="${id}" name="${id}" type="${inputType}" ${required?'required':''} ${id==='phone'?'inputmode="tel" autocomplete="tel"':''} value="${value}" placeholder="${placeholder}" />`;
    return `<div class="field"><span class="field-icon">${icon(ic)}</span><div class="field-control"><label for="${id}">${label}${required?' <span class="req">*</span>':''}</label>${input}</div></div>`;
  }
  function placeSelector(){
    const options=venuesFor(ui.service);
    const active=options.find(v=>String(v.id)===ui.draft.venueId);
    const placeLabel=ui.service==='restaurant'?'Restoran':ui.service==='market'?'Market':ui.service==='pharmacy'?'Aptek':'Obyekt / məkan';
    return `<section class="venue-chooser"><div class="venue-chooser-top"><span class="venue-chooser-icon">${icon('pin')}</span><div><h3>${placeLabel} seçimi</h3><p>${options.length?`${options.length} məkan siyahıdadır — yaxud adını özünüz yazın.`:'Obyekt siyahısı hələ əlavə edilməyib. Adını özünüz yazın.'}</p></div></div>
      ${options.length?`<label class="mini-label" for="venue-select">Siyahıdan obyekt</label><select id="venue-select" class="field-plain"><option value="manual">Özüm yazacağam</option>${options.map(v=>`<option value="${escapeHtml(v.id)}" ${String(v.id)===ui.draft.venueId?'selected':''}>${escapeHtml(v.name)}</option>`).join('')}</select>`:''}
      <label class="mini-label" for="venueName">Obyektin adı *</label><input class="field-plain" id="venueName" name="venueName" maxlength="120" required value="${escapeHtml(ui.draft.venueName)}" placeholder="Məsələn: sifariş verəcəyiniz məkanın adı" ${active?'readonly':''}/>
      <p class="venue-hint">${icon('note','sm')} Sifariş verəcəyiniz obyektin adını qeyd edin. Məhsulları ayrıca seçməyə ehtiyac yoxdur.</p></section>`;
  }
  function setService(next){
    if(!CATEGORIES.some(x=>x.id===next))return;
    if(ui.service!==next){ui.service=next;ui.draft.venueId='manual';ui.draft.venueName='';ui.draft.pickup='';ui.draft.pickupCoords=null;}
  }

  function locationAssist(field,label){
    const added=ui.draft[field+'Coords'];
    return `<div class="field-tools">${button(icon('pin','sm')+' '+label,`geo-${field}`,'pill-link')}${button(icon('map','sm')+' Xəritədən ünvan seç',`map-select-${field}`,'pill-link')}${added?`<span class="demo-pill">${icon('check','sm')} Konum əlavə edildi</span>`:''}</div>`;
  }
  const courierBadge=()=>`<span class="avatar avatar-empty">${icon('user')}</span>`;
  let pickerMap=null;
  let pickerSelectPoint=null;
  function pickerMarkup(){
    const field=ui.locationPicker;
    const label=field==='pickup'?'Götürülmə yerini seç':'Çatdırılma yerini seç';
    return `<div class="map-dialog-backdrop" role="presentation"><section class="map-dialog" role="dialog" aria-modal="true" aria-labelledby="map-picker-title"><div class="map-dialog-head"><div><h2 id="map-picker-title">${label}</h2><p>Nöqtəni seçin və lazım olsa markeri sürüşdürün.</p></div><button type="button" data-action="map-pick-close" aria-label="Bağla" class="map-dialog-close">${icon('close')}</button></div><div id="picker-map" class="picker-map" role="application" aria-label="Naftalan xəritəsi"></div><div class="map-address-entry"><label for="picker-address">Küçə, bina və ya orientir (istəyə bağlı)</label><input id="picker-address" type="text" maxlength="200" autocomplete="street-address" placeholder="Məsələn: küçə, bina 12, blok 2" value="${escapeHtml(ui.chosenMapAddress)}"/><p>Xəritədə seçilmiş nöqtə dəqiq konum kimi göndəriləcək.</p></div><div class="map-dialog-foot"><div id="chosen-location" class="chosen-location">${ui.chosenMapCoords?`Seçildi: ${ui.chosenMapCoords.lat}, ${ui.chosenMapCoords.lng}`:'Xəritədə bir nöqtə seçin'}</div><div class="map-dialog-actions">${button(icon('pin','sm')+' Cari konumum','map-my-location','pill-link')}${button(icon('check','sm')+' Ünvanı əlavə et','map-pick-save','primary-btn')}</div></div></section></div>`;
  }
  function initPickerMap(){
    const el=document.getElementById('picker-map');
    if(!el)return;
    if(!window.L){el.innerHTML='<div class="map-dialog-unavailable">Xəritə kitabxanası yüklənmədi. İnternet bağlantısını yoxlayın.</div>';return;}
    const initial=ui.chosenMapCoords||{lat:40.5064,lng:46.8212};
    pickerMap=window.L.map(el,{zoomControl:true}).setView([initial.lat,initial.lng],15);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(pickerMap);
    let marker=null;
    function select(lat,lng){
      const coords={lat:Number(lat.toFixed(6)),lng:Number(lng.toFixed(6))};
      ui.chosenMapCoords=coords;
      if(marker)marker.setLatLng([coords.lat,coords.lng]);
      else {marker=window.L.marker([coords.lat,coords.lng],{draggable:true}).addTo(pickerMap);marker.on('dragend',()=>{const p=marker.getLatLng();select(p.lat,p.lng);});}
      const hint=document.getElementById('chosen-location');if(hint)hint.textContent=`Seçildi: ${coords.lat}, ${coords.lng}`;
    }
    pickerSelectPoint=select;
    if(ui.chosenMapCoords)select(initial.lat,initial.lng);
    pickerMap.on('click',evt=>select(evt.latlng.lat,evt.latlng.lng));
    setTimeout(()=>{if(pickerMap)pickerMap.invalidateSize();},80);
  }
  function openPicker(field){
    ui.locationPicker=field;
    ui.chosenMapCoords=ui.draft[field+'Coords']||null;
    const existing=String(ui.draft[field]||'');
    ui.chosenMapAddress=/^(Konum əlavə edildi|Xəritədən seçilmiş konum|Xəritədə seçilmiş nöqtə)/.test(existing)?'':existing;
    render();
  }
  function closePicker(){if(pickerMap){pickerMap.remove();pickerMap=null;}pickerSelectPoint=null;ui.locationPicker=null;ui.chosenMapCoords=null;ui.chosenMapAddress='';render();}
  function applyPickedLocation(){
    if(!ui.chosenMapCoords){toast('Əvvəlcə xəritədə nöqtə seçin.');return;}
    const field=ui.locationPicker;
    const coords=ui.chosenMapCoords;
    const addressInput=document.getElementById('picker-address');
    const typed=String(addressInput?addressInput.value:ui.chosenMapAddress).trim().slice(0,200);
    ui.draft[field+'Coords']=coords;
    ui.draft[field]=typed||`Xəritədə seçilmiş nöqtə (${coords.lat}, ${coords.lng})`;
    closePicker();
    toast('Ünvan və xəritə konumu sifarişə əlavə edildi.');
  }
  function newOrderPage(){
    const examples={
      restaurant:'Məsələn: 2 porsiya toyuq dönəri, 1 ayran. Lavaşda olsun.',
      market:'Məsələn: 2 ədəd çörək, 1 L süd, 6 yumurta, 1 Coca-Cola.',
      pharmacy:'Məsələn: məhsulun adı, dozası, qablaşdırma və miqdarı.',
      parcel:'Məsələn: 1 kiçik bağlama, sənədlər və ya başqa ehtiyacınız.'
    };
    return screen(`${hero('order-hero top-light',`<div class="sub-brand"><button data-page="home" class="top-back" aria-label="Geri">${icon('chevron-left')}</button>${brand()}<span style="width:35px"></span></div><div class="curve-edge"></div>`)}
      <section class="page-main order-content"><div class="section-header"><div><h1>Yeni sifariş</h1><p class="manual-order-sub">Məkanı seçin, nə istədiyinizi özünüz yazın.</p></div></div>
      <div class="order-cats">${CATEGORIES.map(c=>`<button type="button" class="order-cat ${c.id===ui.service?'active':''}" data-service="${c.id}">${icon(c.icon)}<span>${c.name}</span></button>`).join('')}</div>
      <form id="new-order-form" class="order-form" novalidate>
      ${placeSelector()}
      ${formField('pickup','Götürülmə ünvanı','Obyektin yerləşdiyi ünvan (bilirsinizsə)','pin','text',false)}
      ${locationAssist('pickup','Cari yerimdən götürülmə')}
      ${formField('details','Nə sifariş etmək istəyirsiniz?',examples[ui.service],'note','text',true)}
      ${formField('dropoff','Çatdırılma ünvanı','Küçə, bina, mənzil və ya ünvan təsviri','pin','text',true)}
      ${locationAssist('dropoff','Konumumu əlavə et')}
      ${formField('customerName','Adınız','Adınızı daxil edin','user','text',true)}
      ${formField('phone','Əlaqə nömrəsi','+994 50 123 45 67','phone','tel',true)}
      ${formField('notes','Əlavə qeyd','İstəyə görə məlumat (məsələn, qapı kodu)','note')}
      ${ui.service==='pharmacy'?`<div class="banner-info medicine-note">${icon('alert')} Resept tələb olunan dərmanlar yalnız aptekin müvafiq yoxlamasından sonra verilə bilər.</div>`:''}
      <div class="pay-method"><span class="wallet">${icon('wallet')}</span><div><strong>Ödəniş: Nağd</strong><p>Məhsulların qiyməti burada göstərilmir; alışdan əvvəl dəqiqləşdirilir.</p></div>${icon('check','sm')}</div>
      <div class="summary"><div class="summary-line"><span>Çatdırılma haqqı (demo)</span><strong>${money(state.fee)}</strong></div></div>
      <button class="primary-btn submit-order" type="submit">${icon('check')} WhatsApp ilə göndər ${icon('arrow-right')}</button>
      <p class="demo-note">WhatsApp açılacaq. Sifarişin İlkinə çatması üçün açılan mesajda Göndər düyməsini basın. Demo sifarişləri fərqli telefonlar arasında sinxronlaşmır.</p>
      </form></section>`,false);
  }
  function orderProductList(order){
    const list=Array.isArray(order.products)?order.products:[];
    if(!list.length)return '';
    return `<div class="legacy-products"><strong>Əvvəlki sifarişin siyahısı</strong><p>${list.map(p=>`${Number(p.quantity)||1} × ${escapeHtml(p.brand||'')} ${escapeHtml(p.name||'')}`).join(' · ')}</p></div>`;
  }
  function details(order){return `<div class="details-list"><span>${icon('pin','sm')} <b>Obyekt:</b> ${escapeHtml(order.venueName||'—')} · <b>Götürülmə:</b> ${escapeHtml(order.pickup||'Ünvan qeyd edilməyib')}</span><span>${icon('pin','sm')} <b>Çatdırılma:</b> ${escapeHtml(order.dropoff)}</span>${orderProductList(order)}${order.details?`<span>${icon('note','sm')} <b>Sifariş:</b> ${escapeHtml(order.details)}</span>`:''}${order.notes?`<span>${icon('note','sm')} ${escapeHtml(order.notes)}</span>`:''}</div>`;}
  const orderSummary=order=>`<div class="order-card-top"><span class="order-type-icon">${icon(cat(order.service).icon)}</span><div><h3>${escapeHtml(order.venueName||cat(order.service).name)}</h3><p>${cat(order.service).name} · ${safeDate(order.createdAt)} · ${STATUS[order.status]}</p></div><span class="order-number">#${escapeHtml(order.id)}</span></div>`;
  const statusChip=order=>`<span class="chip ${order.status==='delivered'?'status':''}">${order.status==='delivered'?icon('check','sm'):icon('clock','sm')}${STATUS[order.status]}</span>`;
  function ordersPage(){
    const orders=[...state.orders].reverse().filter(o=>ui.orderFilter==='all'||o.status===ui.orderFilter);
    return screen(`<section class="simple-page"><div class="simple-top"><h1>Sifarişlərim</h1>${brand()}</div><div class="filters">${[['all','Hamısı'],['new','Yeni'],['accepted','Qəbul edildi'],['onroad','Yoldadır'],['delivered','Çatdırıldı']].map(([k,v])=>`<button data-filter="${k}" class="${ui.orderFilter===k?'active':''}">${v}</button>`).join('')}</div><div class="orders-list" style="margin-top:15px">${orders.length?orders.map(o=>`<article class="order-card">${orderSummary(o)}${details(o)}<div class="order-card-foot" style="margin-top:11px">${statusChip(o)}${button('İzlə '+icon('chevron-right','sm'),'track-order','small-outline-btn',`data-id="${escapeHtml(o.id)}"`)}</div></article>`).join(''):`<div class="empty">${icon('package')}<h3>Hələ sifariş yoxdur</h3><p>Yeni sifariş yaradın, o burada görünəcək.</p>${button('Sifariş yarat','new','pill-link')}</div>`}</div><p class="demo-note">Sifarişlər yalnız bu brauzerin yaddaşında saxlanılır.</p></section>`);
  }
  function mapMarkup(order){
    return `<div class="map-card" aria-label="Sifariş marşrutunun nümunəvi sxemi"><svg class="map-art" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sxematik marşrut xəritəsi"><rect width="400" height="200" fill="#f2f6fa"/><path d="M0 0h90l-20 67L0 100M215 0l-28 55 28 45 90-55M0 147l89-26 38 79H0M295 200l-12-90 117-37V0" fill="#dfefd8"/><g fill="none" stroke="#fff" stroke-width="11"><path d="M-12 25 420 147M-12 100 420 25M-15 178 415 105M80-15 145 215M180-15 237 215M318-15 350 215"/><path d="M5 0 86 200M0 70 400 168"/></g><g fill="none" stroke="#d5e1ea" stroke-width="1.5"><path d="M-12 25 420 147M-12 100 420 25M-15 178 415 105M80-15 145 215M180-15 237 215M318-15 350 215"/></g><path d="M40 106L88 106 109 129 145 129 168 93 216 92 260 119 293 119 320 88 357 88" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 106L88 106 109 129 145 129 168 93 216 92 260 119 293 119 320 88 357 88" fill="none" stroke="#0573e9" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="40" cy="106" r="10" fill="#fff" stroke="#0573e9" stroke-width="5"/><circle cx="357" cy="88" r="10" fill="#fff" stroke="#f84a60" stroke-width="5"/><circle cx="216" cy="92" r="16" fill="#deeeff" stroke="#c4e2ff" stroke-width="4"/><text x="204" y="99" font-size="21">🛵</text><text x="130" y="174" font-family="Arial" font-size="22" fill="#b4bfd0" font-weight="bold">Naftalan</text></svg><span class="map-overlay map-start"><span class="map-marker">${icon('utensils','sm')}</span> Götürülmə yeri</span><span class="map-overlay map-end"><span class="map-marker">${icon('home','sm')}</span> Çatdırılma</span><span class="map-route-caption">${order&&(order.pickupCoords||order.dropoffCoords)?'Konum əlavə olunub • ':'Sxematik görüntü • '}canlı GPS deyil</span>${order?`<button data-action="maps" data-id="${escapeHtml(order.id)}" class="map-open">${icon('external','sm')} Xəritədə aç</button>`:''}</div>`;
  }
  function trackingPage(){
    const order=findOrder(ui.selectedOrder)||[...state.orders].reverse()[0];
    const statuses=['accepted','preparing','onroad','delivered'];
    const current=order?(order.status==='new'?-1:statuses.indexOf(order.status)):-1;
    return screen(`${hero('track-hero top-light',`<div class="sub-brand"><button data-page="orders" class="top-back" aria-label="Geri">${icon('chevron-left')}</button>${brand()}<span style="width:35px"></span></div><div class="hero-title-bottom"><h1>Sifarişin izlənməsi</h1><p>Sifarişinizin çatdırılma mərhələlərini izləyin.</p></div>`)}
      <section class="tracking-content">${order?`<div class="stepper">${statuses.map((s,i)=>`<div class="step ${i<current?'done':''} ${i===current?'active':''}"><span class="step-bubble">${icon(i<current?'check':s==='accepted'?'check':s==='preparing'?'utensils':s==='onroad'?'truck':'pin','sm')}</span><label>${STATUS[s]}</label></div>`).join('')}</div>${mapMarkup(order)}<div class="eta-card">${icon('clock','lg')}<div><span>Hazırkı vəziyyət</span><br/><strong>${STATUS[order.status]}</strong></div></div><div class="info-card"><div class="courier-person">${courierBadge()}<div><h3>${escapeHtml(state.courierName || DEFAULT_COURIER.name)}</h3><p>${['new'].includes(order.status)?'Sifariş kuryerin təsdiqini gözləyir':'Sifarişinizin icrası davam edir'}${state.courierPhone?` · ${escapeHtml(state.courierPhone)}`:''}</p></div><button type="button" class="call-square" data-action="call-courier" title="İlkinə zəng et" aria-label="İlkinə zəng et">${icon('phone')}</button></div></div><div class="info-card">${orderSummary(order)}${details(order)}<p class="small muted">Ödəniş: nağd · ${money(order.fee)} (sınaq tarifi)</p></div><div class="action-buttons">${button(icon('phone','sm')+' İlkinə zəng et','call-courier','primary-btn',`data-id="${escapeHtml(order.id)}"`)}${button(icon('message','sm')+' WhatsApp-a göndər','whatsapp-order','outline-btn',`data-id="${escapeHtml(order.id)}"`)}</div>`:
      `<div class="empty">${icon('pin','lg')}<h3>İzlənəcək sifariş yoxdur</h3><p>Əvvəlcə yeni çatdırılma sifarişi yaradın.</p>${button('Yeni sifariş yarat','new','pill-link')}</div>`}</section>`,false);
  }
  const courierEligible=o=>o.status==='new';
  const working=o=>['accepted','preparing','onroad'].includes(o.status);
  function courierOrderCard(order){
    let controls='';
    if(order.status==='new') controls=button('Qəbul et '+icon('arrow-right','sm'),'accept','small-blue-btn',`data-id="${escapeHtml(order.id)}"`);
    if(order.status==='accepted') controls=button('Hazırlanır','preparing','small-blue-btn',`data-id="${escapeHtml(order.id)}"`);
    if(order.status==='preparing') controls=button('Yola çıx','onroad','small-blue-btn',`data-id="${escapeHtml(order.id)}"`);
    if(order.status==='onroad') controls=button('Çatdırıldı '+icon('check','sm'),'delivered','small-blue-btn',`data-id="${escapeHtml(order.id)}"`);
    return `<article class="order-card">${orderSummary(order)}<div class="addr-lines"><div class="addr-line customer-name-line">${icon('user','sm')} ${escapeHtml(order.customerName||'Müştəri')} · ${escapeHtml(order.phone)}</div><div class="addr-line">${icon('pin','sm')}<strong>${escapeHtml(order.venueName||cat(order.service).name)}</strong> · ${escapeHtml(order.pickup||'Ünvan yazılmayıb')}</div><div class="addr-line">${icon('pin','sm')}<strong>${escapeHtml(order.dropoff)}</strong></div>${Array.isArray(order.products)&&order.products.length?orderProductList(order):''}${order.details?`<div class="addr-line manual-order-detail">${icon('note','sm')}<strong>Sifariş:</strong> ${escapeHtml(order.details)}</div>`:''}</div><div class="order-card-foot"><span class="chip">${icon('wallet','sm')} ${money(order.fee)}</span>${controls}</div><div class="order-card-foot courier-card-actions" style="margin-top:10px">${button(icon('phone','sm')+' Müştəriyə zəng et','call-info','small-outline-btn',`data-id="${escapeHtml(order.id)}"`)}${button(icon('map','sm')+' Xəritədə aç','maps','small-outline-btn',`data-id="${escapeHtml(order.id)}"`)}</div>${order.notes?`<p class="courier-order-note">${icon('note','sm')} Qeyd: ${escapeHtml(order.notes)}</p>`:''}</article>`;
  }
  function courierPage(){
    const daily=[...state.orders].filter(o=>isToday(o.createdAt));
    const newOrders=[...daily].reverse().filter(courierEligible);
    const active=[...daily].reverse().filter(working);
    const deliveredToday=daily.filter(o=>o.status==='delivered');
    const rejectedToday=daily.filter(o=>o.status==='cancelled');
    const segments={new:newOrders,active,done:[...deliveredToday].reverse()};
    const relevant=segments[ui.courierSegment]||newOrders;
    return screen(`${hero('courier-hero top-light',`<div class="sub-brand">${brand()}<button data-page="settings" class="notification-btn" aria-label="Kuryer ayarları">${icon('settings')}</button></div><div class="courier-headline"><h1>Salam, İlkin!</h1><p>Gündəlik sifarişlərinizi buradan idarə edin.</p><div class="status-toggle"><button data-action="online" class="${state.online?'active':''}"><i class="dot"></i>Aktiv</button><button data-action="offline" class="${!state.online?'active':''}">Offline</button></div></div>`)}
      <section class="courier-main"><div class="courier-day-heading"><div><span>BUGÜN</span><h2>${dateHeading()}</h2></div>${button(icon('refresh','sm')+' Yenilə','refresh-courier','pill-link')}</div>
      <div class="metrics"><div class="metric">${icon('list')}<p>Gələn<br/>sifarişlər</p><strong>${daily.length}</strong></div><div class="metric">${icon('coins')}<p>Günlük<br/>gəlir</p><strong>${money(deliveredToday.reduce((s,o)=>s+Number(o.fee||0),0))}</strong></div><div class="metric">${icon('truck')}<p>Tamamlanan<br/>çatdırılma</p><strong>${deliveredToday.length}</strong></div></div>
      <div class="courier-mini-stats"><span>${icon('clock','sm')} Gözləyən: <b>${newOrders.length}</b></span><span>${icon('truck','sm')} İcrada: <b>${active.length}</b></span><span>${icon('close','sm')} Ləğv: <b>${rejectedToday.length}</b></span></div>
      ${!state.online?`<div class="banner-info" style="margin-top:15px">${icon('alert')} Offline rejim aktivdir. Yeni sifariş qəbulu dayandırılıb.</div>`:''}
      <div class="segment courier-segments"><button data-segment="new" class="${ui.courierSegment==='new'?'active':''}">Yeni (${newOrders.length})</button><button data-segment="active" class="${ui.courierSegment==='active'?'active':''}">İcrada (${active.length})</button><button data-segment="done" class="${ui.courierSegment==='done'?'active':''}">Bitən (${deliveredToday.length})</button></div>
      <div class="orders-list">${relevant.length?relevant.map(courierOrderCard).join(''):`<div class="empty">${icon('package')}<h3>${ui.courierSegment==='new'?'Yeni sifariş yoxdur':ui.courierSegment==='active'?'Hazırda aktiv sifariş yoxdur':'Bu gün tamamlanan sifariş yoxdur'}</h3><p>Günün sifarişləri burada göstəriləcək.</p></div>`}</div>
      <div class="panel-box courier-notes"><h3>${icon('bell','sm')} Bildirişlər</h3><p>Bildiriş icazəsini aktivləşdirə bilərsiniz. Bu demoda məlumatlar eyni brauzerin yaddaşında saxlanılır və telefonlar arasında ötürülmür.</p>${button(icon('bell','sm')+' Bildirişə icazə ver','permission','pill-link')}</div>
      <p class="demo-note">İlkinin gündəlik paneli • Təhlükəsiz giriş və server sinxronizasiyası hələ quraşdırılmayıb.</p></section>`);
  }
  function courierHistoryPage(){
    const history=[...state.orders].reverse();
    const current=history.filter(o=>isToday(o.createdAt));
    const previous=history.filter(o=>!isToday(o.createdAt));
    return screen(`<section class="simple-page"><div class="simple-top"><h1>Sifariş tarixçəsi</h1>${brand()}</div><div class="banner-info">${icon('clock')} Bu gün: <b>${current.length}</b> sifariş · Cəmi: <b>${history.length}</b></div>
      <div class="block-title"><h2>Bugünkü sifarişlər</h2></div><div class="orders-list">${current.length?current.map(courierOrderCard).join(''):'<p class="muted small">Bu gün sifariş yoxdur.</p>'}</div>
      <div class="block-title"><h2>Əvvəlki günlər</h2></div><div class="orders-list">${previous.length?previous.map(courierOrderCard).join(''):'<p class="muted small">Əvvəlki günlərdən sifariş yoxdur.</p>'}</div>
      <p class="demo-note">Tarixçə yalnız cari brauzerin yaddaşındadır.</p></section>`);
  }
  function profilePage(){
    return screen(`<section class="simple-page"><div class="simple-top"><h1>Profilim</h1>${brand()}</div>
      <div class="panel-box"><h3>${icon('user','sm')} Mənim məlumatlarım</h3><p>Sifariş zamanı əlaqə nömrəniz avtomatik yazılsın.</p><form id="profile-form" class="stack"><label class="mini-label" for="profile-name">Ad</label><input class="field-plain" id="profile-name" value="${escapeHtml(state.name)}" placeholder="Adınız" maxlength="50"/><label class="mini-label" for="profile-phone">Telefon</label><input class="field-plain" id="profile-phone" value="${escapeHtml(state.phone)}" placeholder="+994 50 123 45 67" inputmode="tel"/><button class="primary-btn" type="submit">${icon('check','sm')} Yadda saxla</button></form></div>
      <div class="panel-box"><h3>${icon('phone','sm')} Kuryerimiz — İlkin</h3><div class="courier-person" style="margin:10px 0">${courierBadge()}<div><strong>İlkin</strong><p>Yeganə kuryerimiz</p></div></div>${button(icon('phone','sm')+' İlkinə zəng et','call-courier','primary-btn')}<p style="margin-top:10px">Əlaqə: +994 50 990 40 37. Yeni sifarişlər WhatsApp-da bu nömrəyə göndərilir.</p></div>
      <div class="banner-info">${icon('shield')} Sifarişləriniz yalnız bu brauzerdə saxlanılır (demo).</div>
      <p class="footer-mark">Naftalan Kuryer · Müştəri paneli</p></section>`);
  }
  function settingsPage(){
    return screen(`<section class="simple-page"><div class="simple-top"><h1>Kuryer ayarları</h1><button data-page="courier" class="top-back" style="background:#e5f1ff" aria-label="Geri">${icon('chevron-left')}</button></div><div class="panel-box"><h3>Demo çatdırılma haqqı</h3><p>Bu qiymət yalnız yeni yaradılan sifarişlərə tətbiq edilir. İstehsal mühitində məsafə və qaydalar üzrə real tarif sistemi olmalıdır.</p><form id="fee-form" class="stack"><label for="fee" class="mini-label">Məbləğ (AZN)</label><input id="fee" name="fee" class="field-plain" type="number" min="0" max="999" step="0.1" required value="${state.fee}"/><button class="primary-btn" type="submit">${icon('check','sm')} Tarifi yadda saxla</button></form></div><div class="panel-box"><h3>${icon('truck','sm')} Kuryer məlumatı</h3><p>Hazırda sistemdə tək kuryer var: <strong>İlkin</strong>. Sifarişlər WhatsApp vasitəsilə bu nömrəyə yönləndirilir.</p><form id="courier-form" class="stack"><label for="courier-name" class="mini-label">Kuryer adı</label><input id="courier-name" class="field-plain" value="İlkin" readonly /><label for="courier-phone" class="mini-label">Kuryer nömrəsi</label><input id="courier-phone" name="courier-phone" class="field-plain" type="tel" inputmode="tel" placeholder="+994 50 123 45 67" value="${escapeHtml(DEFAULT_COURIER.phone)}" readonly/><p>Bu nömrə proqramda sabitdir.</p></form></div></section>`,false);
  }
  const render=()=>{
    if(ui.page==='home') document.getElementById('app').innerHTML=homePage();
    else if(ui.page==='new') document.getElementById('app').innerHTML=newOrderPage();
    else if(ui.page==='orders') document.getElementById('app').innerHTML=ordersPage();
    else if(ui.page==='track') document.getElementById('app').innerHTML=trackingPage();
    else if(ui.page==='courier') document.getElementById('app').innerHTML=courierPage();
    else if(ui.page==='history') document.getElementById('app').innerHTML=courierHistoryPage();
    else if(ui.page==='profile') document.getElementById('app').innerHTML=profilePage();
    else if(ui.page==='settings') document.getElementById('app').innerHTML=settingsPage();
    else {ui.page=defaultPage;render();}
    if(ui.locationPicker){document.getElementById('app').insertAdjacentHTML('beforeend',pickerMarkup());setTimeout(initPickerMap,0);}
  };
  function go(page,id){
    if(!pages.has(page)) return;
    if(page==='track'&&id) ui.selectedOrder=id;
    ui.page=page;
    history.replaceState(null,'',`#${page}${page==='track'&&id?'/'+encodeURIComponent(id):''}`);
    render();window.scrollTo({top:0,behavior:'instant'});
  }
  let toastTimer;
  function toast(message){const t=document.getElementById('toast');if(!t)return;clearTimeout(toastTimer);t.textContent=message;t.classList.add('show');toastTimer=setTimeout(()=>t.classList.remove('show'),3300);}
  function changeStatus(id,newStatus){
    if(!COURIER_PANEL||!VALID_STATES.has(newStatus)) return;
    const o=findOrder(id);if(!o)return;
    if(!state.online&&newStatus==='accepted'){toast('Sifariş qəbul etmək üçün aktiv rejimə keçin.');return;}
    const allowed={new:['accepted','cancelled'],accepted:['preparing','cancelled'],preparing:['onroad','cancelled'],onroad:['delivered'],delivered:[],cancelled:[]};
    if(!allowed[o.status].includes(newStatus)) {toast('Bu status dəyişikliyinə icazə verilmir.');return;}
    o.status=newStatus;o.updatedAt=new Date().toISOString();persist();render();toast(`#${o.id}: ${STATUS[newStatus]}`);
  }
  function buildWhatsAppOrderUrl(order){
    const pickupLocation=order.pickupCoords?('https://www.google.com/maps?q='+order.pickupCoords.lat+','+order.pickupCoords.lng):'';
    const deliveryLocation=order.dropoffCoords?('https://www.google.com/maps?q='+order.dropoffCoords.lat+','+order.dropoffCoords.lng):'';
    const lines=[
      '🛵 NAFTALAN KURYER — YENİ SİFARİŞ',
      'Sifariş №: '+order.id,
      'Xidmət: '+cat(order.service).name,
      'Obyekt: '+(order.venueName||'Qeyd edilməyib'),
      'Götürülmə ünvanı: '+(order.pickup||'Qeyd edilməyib'),
      pickupLocation?'Götürülmə xəritəsi: '+pickupLocation:'',
      'SİFARİŞ MƏTNİ:',
      order.details||'—',
      'Çatdırılma ünvanı: '+order.dropoff,
      deliveryLocation?'Çatdırılma konumu: '+deliveryLocation:'',
      'Müştəri: '+order.customerName,
      'Əlaqə: '+order.phone,
      order.notes?'Əlavə qeyd: '+order.notes:'',
      'Ödəniş: Nağd',
      'Çatdırılma haqqı (demo): '+money(order.fee)
    ];
    return 'https://wa.me/994509904037?text='+encodeURIComponent(lines.filter(Boolean).join('\n'));
  }
  function buildMapsUrl(order){
    const pickup=order.pickupCoords?`${order.pickupCoords.lat},${order.pickupCoords.lng}`:`${order.pickup}, Naftalan, Azərbaycan`;
    const drop=order.dropoffCoords?`${order.dropoffCoords.lat},${order.dropoffCoords.lng}`:`${order.dropoff}, Naftalan, Azərbaycan`;
    return 'https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(pickup)+'&destination='+encodeURIComponent(drop)+'&travelmode=driving';
  }
  function saveCurrentLocation(field){
    if(!navigator.geolocation){toast('Bu cihazda konum xidməti dəstəklənmir.');return;}
    toast('Konum alınır...');
    navigator.geolocation.getCurrentPosition(pos=>{
      const coords={lat:Number(pos.coords.latitude.toFixed(6)),lng:Number(pos.coords.longitude.toFixed(6))};
      ui.draft[field+'Coords']=coords;
      ui.draft[field]=`Konum əlavə edildi (${coords.lat}, ${coords.lng})`;
      render();
      toast('Konum uğurla əlavə olundu.');
    },()=>toast('Konum alınmadı. Cihazın icazələrini yoxlayın.'),{enableHighAccuracy:true,timeout:10000,maximumAge:60000});
  }
  function dialNumber(number,label='Nömrə'){
    const cleaned=String(number||'').trim();
    if(!cleaned){toast(label==='Kuryer nömrəsi'?'İlkinin nömrəsi hələ daxil edilməyib.':'Əlaqə nömrəsi daxil edilməyib.');return;}
    const result=confirm(`${label}: ${cleaned}
Zəng etmək istəyirsiniz?`);
    if(result) location.href='tel:'+cleaned.replace(/[^\d+]/g,'');
  }
  function notifyNewOrder(order){
    if(!state.alerts)return;
    if('Notification' in window && Notification.permission==='granted'&&document.visibilityState!=='visible'){
      try{new Notification('Naftalan Kuryer — yeni sifariş',{body:`#${order.id} · ${cat(order.service).name}`,icon:'/assets/icon.svg',tag:'nk-new-order'});}catch{};
    }
  }
  document.addEventListener('click',async e=>{
    const target=e.target.closest('button');if(!target)return;
    const id=target.dataset.id;
    if(target.dataset.service){setService(target.dataset.service);if(ui.page==='new')render();else go('new');return;}
    if(target.dataset.page){go(target.dataset.page);return;}
    if(target.dataset.segment&&COURIER_PANEL){ui.courierSegment=target.dataset.segment;render();return;}
    if(target.dataset.filter){ui.orderFilter=target.dataset.filter;render();return;}
    const action=target.dataset.action;
    if(!action)return;
    if(pages.has(action)){go(action);return;}
    if(action==='track-order'){if(!COURIER_PANEL)go('track',id);return;}
    if(action==='refresh-courier'&&COURIER_PANEL){state=readState();render();toast('Sifariş siyahısı yeniləndi.');return;}
    if(['accepted','preparing','onroad','delivered'].includes(action)){changeStatus(id,action);return;}
    if(action==='accept'&&COURIER_PANEL){changeStatus(id,'accepted');ui.courierSegment='active';render();return;}
    if((action==='online'||action==='offline')&&COURIER_PANEL){state.online=action==='online';persist();render();toast(state.online?'Aktiv rejim açıldı':'Offline rejimi aktivdir');return;}
    if(action==='location'){toast('Çatdırılma zonası: Naftalan şəhəri');return;}
    if(action==='geo-pickup'){saveCurrentLocation('pickup');return;}
    if(action==='geo-dropoff'){saveCurrentLocation('dropoff');return;}
    if(action==='map-select-pickup'){openPicker('pickup');return;}
    if(action==='map-select-dropoff'){openPicker('dropoff');return;}
    if(action==='map-pick-close'){closePicker();return;}
    if(action==='map-pick-save'){applyPickedLocation();return;}
    if(action==='map-my-location'){
      if(!navigator.geolocation){toast('Konum xidməti mövcud deyil.');return;}
      navigator.geolocation.getCurrentPosition(pos=>{
        const coords={lat:Number(pos.coords.latitude.toFixed(6)),lng:Number(pos.coords.longitude.toFixed(6))};
        if(pickerSelectPoint)pickerSelectPoint(coords.lat,coords.lng);
        else ui.chosenMapCoords=coords;
        if(pickerMap)pickerMap.setView([coords.lat,coords.lng],17);
      },()=>toast('Konum icazəsi verilmədi.'),{enableHighAccuracy:true,timeout:10000});return;
    }
    if(action==='maps'){const o=findOrder(id);if(o) window.open(buildMapsUrl(o),'_blank','noopener,noreferrer');return;}
    if(action==='notifications'){if(COURIER_PANEL)go('courier');else go('orders');return;}
    if(action==='permission'){
      if(!('Notification' in window)){toast('Bu brauzerdə bildiriş dəstəyi yoxdur.');return;}
      try{const p=await Notification.requestPermission();toast(p==='granted'?'Bildirişlərə icazə verildi.':'Bildiriş icazəsi verilmədi.');}catch{toast('Bildiriş icazəsi alınmadı.');}return;
    }
    if(action==='call-info'){
      const o=findOrder(id);if(o&&o.phone){dialNumber(o.phone,'Sifariş üçün əlaqə nömrəsi');}return;
    }
    if(action==='call-courier'){
      dialNumber(DEFAULT_COURIER.phone,'Kuryer nömrəsi');return;
    }
    if(action==='whatsapp-order'){
      const order=findOrder(id);
      if(order)window.location.assign(buildWhatsAppOrderUrl(order));
      return;
    }
    if(action==='support'){alert('Demo dəstək: sifarişlə bağlı əlaqə üçün kuryerə zəng bölməsindən istifadə edin.\nRəsmi dəstək nömrəsi hələ əlavə edilməyib.');return;}
    if(action==='clear-demo'&&COURIER_PANEL){
      if(confirm('Bu brauzerdə saxlanmış bütün sifarişlər həmişəlik silinsin?')){state.orders=[];persist();go('courier');toast('Sınaq sifarişləri silindi.');}return;
    }
  });
  document.addEventListener('input',e=>{
    if(e.target.id==='picker-address'){ui.chosenMapAddress=e.target.value;return;}
    if(e.target.id==='service-search'){
      ui.search=e.target.value;
      const cards=CATEGORIES.filter(c=>`${c.name} ${c.desc}`.toLocaleLowerCase('az').includes(ui.search.toLocaleLowerCase('az')));
      const container=document.querySelector('.services');
      if(container)container.innerHTML=cards.length?cards.map(c=>`<button class="service-card ${c.card}" data-service="${c.id}"><strong class="service-name">${c.name}</strong><span class="service-arrow">${icon('chevron-right','sm')}</span><img src="/assets/${c.image}" alt="" loading="lazy"/></button>`).join(''):'<p class="muted small">Uyğun xidmət tapılmadı.</p>';
      return;
    }
    if(['pickup','dropoff','phone','details','notes','venueName','customerName'].includes(e.target.id)){
      ui.draft[e.target.id]=e.target.value;
      if(e.target.id==='pickup')ui.draft.pickupCoords=null;
      if(e.target.id==='dropoff')ui.draft.dropoffCoords=null;
    }
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='venue-select'){
      const id=e.target.value;
      const item=venuesFor(ui.service).find(v=>String(v.id)===id);
      ui.draft.venueId=item?id:'manual';
      ui.draft.venueName=item?item.name:'';
      if(item&&item.address){ui.draft.pickup=item.address;ui.draft.pickupCoords=item.coords||null;}
      if(!item){ui.draft.pickup='';ui.draft.pickupCoords=null;}
      render();
    }
  });
  document.addEventListener('submit',e=>{
    if(e.target.id==='new-order-form'){
      e.preventDefault();
      const {pickup,dropoff,phone,details,notes,venueName,venueId,customerName}=ui.draft;
      if(!venueName.trim()){toast('Obyektin adını daxil edin.');document.getElementById('venueName')?.focus();return;}
      if(!details.trim()){toast('Nə sifariş etmək istədiyinizi yazın.');document.getElementById('details')?.focus();return;}
      if(!dropoff.trim()){toast('Çatdırılma ünvanını yazın və ya xəritədən seçin.');document.getElementById('dropoff')?.focus();return;}
      if(!customerName.trim()){toast('Adınızı daxil edin.');document.getElementById('customerName')?.focus();return;}
      const cleanPhone=phone.replace(/\D/g,'');
      if(cleanPhone.length<9||cleanPhone.length>13){toast('Düzgün əlaqə nömrəsi daxil edin.');document.getElementById('phone')?.focus();return;}
      const order={id:String(Date.now()).slice(-8),service:ui.service,venueId,venueName:venueName.trim().slice(0,120),customerName:customerName.trim().slice(0,80),pickup:pickup.trim().slice(0,200),dropoff:dropoff.trim().slice(0,200),pickupCoords:ui.draft.pickupCoords||null,dropoffCoords:ui.draft.dropoffCoords||null,details:details.trim().slice(0,1200),notes:notes.trim().slice(0,700),phone:phone.trim().slice(0,30),fee:state.fee,status:'new',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
      state.orders.push(order);state.phone=phone.trim();state.name=customerName.trim();persist();
      ui.draft={customerName:state.name,venueId:'manual',venueName:'',pickup:'',dropoff:'',pickupCoords:null,dropoffCoords:null,phone:state.phone,details:'',notes:''};
      ui.selectedOrder=order.id;go('track',order.id);notifyNewOrder(order);
      window.location.assign(buildWhatsAppOrderUrl(order));return;
    }
    if(e.target.id==='profile-form'){
      e.preventDefault();state.name=document.getElementById('profile-name').value.trim().slice(0,50);state.phone=document.getElementById('profile-phone').value.trim().slice(0,30);ui.draft.phone=state.phone;ui.draft.customerName=state.name;persist();toast('Profil yadda saxlanıldı.');return;
    }
    if(e.target.id==='fee-form'&&COURIER_PANEL){
      e.preventDefault();const value=Number(document.getElementById('fee').value);if(!Number.isFinite(value)||value<0||value>999){toast('Düzgün məbləğ yazın.');return;}
      state.fee=Math.round(value*100)/100;persist();go('settings');toast('Sınaq tarifi yeniləndi.');return;
    }
    if(e.target.id==='courier-form'&&COURIER_PANEL){
      e.preventDefault();toast('İlkinin nömrəsi proqramda sabitdir.');return;
    }
  });
  window.addEventListener('storage',event=>{
    if(event.key!==APP_KEY)return;
    const previous=state.orders.filter(o=>o.status==='new').map(o=>o.id);
    state=readState();render();
    const added=state.orders.find(o=>o.status==='new'&&!previous.includes(o.id));if(added){toast('Yeni sifariş daxil oldu!');notifyNewOrder(added);}
  });
  window.addEventListener('hashchange',()=>{
    const [newPage,selected]=location.hash.slice(1).split('/');
    if(pages.has(newPage)){ui.page=newPage;if(newPage==='track'&&selected)ui.selectedOrder=decodeURIComponent(selected);render();}
  });
  if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
  render();
})();
