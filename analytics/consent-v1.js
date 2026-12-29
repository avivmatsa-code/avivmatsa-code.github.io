/* AMIS visit analytics v1.0 — explicit consent, clean canonical landings only. */
(() => {
  'use strict';
  const config = document.currentScript?.dataset;
  if (!config || !/^G-[A-Z0-9]+$/.test(config.gaId || '') || !config.root || !config.title) return;
  const id = config.gaId;
  const root = new URL(config.root, 'https://avivmatsa-code.github.io');
  const title = config.title;
  const token = /^[a-f0-9]{32}$/i.test(config.cfToken || '') ? config.cfToken : null;
  // No aliases, queries, hashes, room links, player details, or subroutes.
  const isRoot = () => location.origin === root.origin && location.pathname === root.pathname &&
    location.search === '' && location.hash === '' && root.search === '' && root.hash === '';
  const key = 'amis-analytics-consent-v1-' + id;
  const disableKey = 'ga-disable-' + id;
  window[disableKey] = true;
  if (!isRoot()) return;
  const prefix = 'amis_' + id.slice(2).toLowerCase();
  const privacySignal = navigator.globalPrivacyControl === true ||
    [navigator.doNotTrack, window.doNotTrack, navigator.msDoNotTrack].some(v =>
      ['1', 'yes'].includes(String(v).toLowerCase()));
  let choice = null;
  try { choice = localStorage.getItem(key); } catch (_) {}
  if (choice !== 'yes' && choice !== 'no') choice = null;
  let gaStarted = false, cfStarted = false, gaTag, cfTag;
  let host, shadow, panel, toggle;
  const language = config.language === 'en' ? 'en' : 'he';
  const t = language === 'en' ? {
    privacy: 'Privacy', heading:'Visit measurement',
    intro:'Optional visit measurement uses Google Analytics (with analytics cookies) and Cloudflare Web Analytics (without cookies). No advertising or activity, answers, audio, room or player details are measured. Cloudflare is limited to clean entry pages and origin-only referrers. You can change your choice any time.',
    blocked:'Visit measurement is disabled by your browser privacy preference. No analytics tags will be loaded.',
    accept:'Allow measurement', reject:'No measurement', close:'Close',
    stopped:'Future measurement is disabled. Google Analytics is stopped now. Cloudflare may finish measurement of the already-started visit. Reopen the page for a clean no-measurement session; reloading may discard unsaved work.',
    restart:'Your permission is saved for the next visit. Reopen the page to start a new measurement session. Reloading may discard unsaved work.',
    resume:'Keep working', reload:'Reload now', google:'Google privacy policy', cf:'Cloudflare privacy policy'
  } : {
    privacy:'פרטיות', heading:'מדידת ביקורים',
    intro:'מדידת ביקורים אופציונלית באמצעות Google Analytics (עוגיות מדידה) ו־Cloudflare Web Analytics (ללא עוגיות). אין פרסום או איסוף של פעילות, תשובות, אודיו, חדרים ושחקנים. Cloudflare מוגבל לדפי כניסה נקיים ולמקור הפניה ללא נתיב. ניתן לשנות את הבחירה בכל עת.',
    blocked:'המדידה כבויה בהתאם להעדפת הפרטיות בדפדפן. לא יוטענו תגי מדידה.',
    accept:'אישור מדידה', reject:'ללא מדידה', close:'סגירה',
    stopped:'מדידה עתידית כבויה, ו־Google Analytics הופסק כעת. Cloudflare עשוי להשלים את מדידת הביקור שכבר החל. פתיחה מחדש תבטיח טעינה ללא מדידה; טעינה מחדש עלולה לאפס עבודה שלא נשמרה.',
    restart:'האישור נשמר לביקור הבא. פתיחה מחדש תתחיל מדידה חדשה; טעינה מחדש עלולה לאפס עבודה שלא נשמרה.',
    resume:'המשך עבודה', reload:'טעינה מחדש', google:'פרטיות Google', cf:'פרטיות Cloudflare'
  };
  const canUseCF = () => {
    if (!token || !isRoot()) return false;
    if (!document.referrer) return true;
    try {
      const r = new URL(document.referrer);
      // The vendor can read the document referrer directly. Do not load its
      // beacon when that value contains a path, query, fragment or credentials.
      return ['http:', 'https:'].includes(r.protocol) && !r.username && !r.password &&
        (document.referrer === r.origin || document.referrer === r.origin + '/');
    } catch (_) { return false; }
  };
  function removeCookies() {
    // Do not delete other apps' cookies on this shared GitHub Pages origin.
    const names = new Set([prefix + '_ga', prefix + '_ga_' + id.slice(2)]);
    for (const part of document.cookie.split(';')) {
      const name = part.split('=')[0].trim();
      if (name.startsWith(prefix + '_ga')) names.add(name);
    }
    for (const name of names) for (const path of [root.pathname, root.pathname.replace(/\/$/, '') || '/']) {
      document.cookie = name + '=; Max-Age=0; Path=' + path + '; SameSite=Lax; Secure';
      document.cookie = name + '=; Max-Age=0; Path=' + path + '; Domain=' + location.hostname + '; SameSite=Lax; Secure';
    }
  }
  function stop() {
    window[disableKey] = true;
    removeCookies();
    gaTag?.remove();
    cfTag?.remove();
  }
  function start() {
    if (privacySignal || choice !== 'yes' || !isRoot()) return;
    // One manual page_view per consenting document, never duplicate on changes.
    if (!gaStarted) {
      gaStarted = true;
      window[disableKey] = false;
      window.dataLayer = window.dataLayer || [];
      const gtag = function () { window.dataLayer.push(arguments); };
      window.gtag = gtag;
      gtag('consent', 'default', { analytics_storage:'granted', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied' });
      const fields = { page_location:root.href, page_title:title, page_referrer:'',
        allow_google_signals:false, allow_ad_personalization_signals:false,
        cookie_domain:'none', cookie_path:root.pathname, cookie_prefix:prefix,
        cookie_expires:7776000, cookie_update:false };
      gtag('set', fields);
      gtag('js', new Date());
      gtag('config', id, {...fields, send_page_view:false});
      gtag('event', 'page_view', {send_to:id, page_location:root.href, page_title:title, page_referrer:''});
      gaTag = document.createElement('script'); gaTag.async = true; gaTag.referrerPolicy = 'no-referrer';
      gaTag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
      document.head.appendChild(gaTag);
    }
    if (!cfStarted && canUseCF()) {
      cfStarted = true;
      cfTag = document.createElement('script'); cfTag.type = 'module'; cfTag.async = true;
      cfTag.referrerPolicy = 'origin';
      cfTag.setAttribute('data-cf-beacon', JSON.stringify({token,spa:false}));
      cfTag.src = 'https://static.cloudflareinsights.com/beacon.min.js';
      document.head.appendChild(cfTag);
    }
  }
  function closePanel() {
    panel.hidden = true;
    toggle.hidden = false;
    toggle.setAttribute('aria-expanded','false');
  }
  function link(label,url) {
    const a = document.createElement('a'); a.href=url; a.textContent=label; a.target='_blank';
    a.rel='noopener noreferrer'; return a;
  }
  function button(label,action) {
    const b = document.createElement('button'); b.type='button'; b.textContent=label; b.addEventListener('click',action); return b;
  }
  function show(mode='settings') {
    panel.replaceChildren();
    const h = document.createElement('strong'); h.textContent=t.heading; panel.append(h);
    const p = document.createElement('p'); p.textContent=privacySignal?t.blocked:mode==='stopped'?t.stopped:mode==='restart'?t.restart:t.intro;
    panel.append(p);
    const links=document.createElement('div'); links.className='links';
    links.append(link(t.google,'https://policies.google.com/privacy'), link(t.cf,'https://www.cloudflare.com/privacypolicy/'));
    panel.append(links);
    const actions=document.createElement('div'); actions.className='actions';
    if (privacySignal) actions.append(button(t.close,closePanel));
    else if (mode==='stopped'||mode==='restart') actions.append(button(t.resume,closePanel),button(t.reload,()=>location.reload()));
    else {
      actions.append(button(t.accept,()=>choose('yes')),button(t.reject,()=>choose('no')));
      if (choice!==null) actions.append(button(t.close,closePanel));
    }
    panel.append(actions);
    panel.hidden=false; toggle.hidden=true;
    toggle.setAttribute('aria-expanded','true');
  }
  function choose(value) {
    if (privacySignal || !isRoot()) return;
    const alreadyStopped = choice === 'no' && gaStarted;
    choice=value;
    try { localStorage.setItem(key,value); } catch (_) {}
    if (value==='yes') {
      // If a live document already withdrew, wait until a fresh load before
      // restarting. Never create a second page_view in this document.
      if (!alreadyStopped && !gaStarted) start();
      if (alreadyStopped) { show('restart'); return; }
      closePanel();
    } else {
      const started=gaStarted||cfStarted;
      stop();
      if (started) show('stopped'); else closePanel();
    }
  }
  function setup() {
    if (!isRoot() || !document.body) return;
    host=document.createElement('div'); host.id='amis-analytics-privacy';
    shadow=host.attachShadow({mode:'open'});
    const style=document.createElement('style'); style.textContent=`
      :host { all:initial; position:fixed; inset:auto 10px 10px auto; z-index:2147483000; color-scheme:light; font:14px/1.5 Arial,sans-serif; user-select:auto; }
      [hidden] { display:none !important; }
      aside { background:#fff; color:#142531; width:min(370px,calc(100vw - 20px)); box-sizing:border-box; max-height:calc(100dvh - 20px); overflow:auto; padding:13px; border:1px solid #8798a4; border-radius:12px; box-shadow:0 6px 22px #0005; }
      strong { font-weight:700; font-size:15px; } p { margin:7px 0 10px; }
      .links,.actions { display:flex; gap:8px; flex-wrap:wrap; margin:6px 0; }
      a { color:#125789; text-decoration:underline; font-size:12px; }
      button { font:600 13px/1.3 Arial,sans-serif; color:#142531; background:#eff6fa; border:1px solid #698797; border-radius:8px; padding:7px 10px; cursor:pointer; min-height:36px; }
      button:focus-visible,a:focus-visible { outline:3px solid #176cbd; outline-offset:2px; }
      .toggle { min-height:30px; padding:5px 8px; font-size:12px; box-shadow:0 2px 6px #0004; }
      @media(max-width:480px){ aside{font-size:13px} .actions button{flex:1} }
    `;
    const wrapper=document.createElement('div'); wrapper.dir=language==='he'?'rtl':'ltr'; wrapper.lang=language;
    // Do not let the privacy UI trigger game keyboard/pointer handlers.
    for(const name of ['keydown','keyup','pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','click'])
      wrapper.addEventListener(name,e=>e.stopPropagation());
    toggle=button(t.privacy,()=>show()); toggle.className='toggle'; toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-controls','amis-analytics-panel');
    panel=document.createElement('aside'); panel.id='amis-analytics-panel'; panel.setAttribute('aria-label',t.heading); panel.hidden=true;
    wrapper.append(panel,toggle); shadow.append(style,wrapper); document.body.append(host);
    if (privacySignal || choice==='no') { stop(); return; }
    if (choice==='yes') { start(); return; }
    show();
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',setup,{once:true}); else setup();
})();
