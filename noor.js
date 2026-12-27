(() => {
  if (location.origin !== 'https://noor.moe.gov.sa' || !/^\/noor\//i.test(location.pathname)
    || /\/(?:login|logout|logon|signout)(?:\.aspx)?\/?$/i.test(location.pathname)
    || globalThis.TaqareeriNoorHost?.isConnected) return;

  const clean = value => String(value ?? '').replace(/[\u061c\u200e\u200f]/g, '').trim().replace(/\s+/g, ' ');
  const key = value => clean(value).normalize('NFKC').replace(/[أإآ]/g, 'ا')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/ة/g, 'ه')
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));
  const host = document.createElement('div');
  host.id = 'taqareeri-noor';
  const shadow = host.attachShadow({ mode: 'closed' });
  const style = new CSSStyleSheet();
  style.replaceSync(
    '.launch{position:fixed;inset:auto auto 22px 22px;z-index:2147483647;background:#12484c;color:#fff;border:0;border-radius:40px;box-shadow:0 4px 18px #12393c40;padding:11px 19px;display:flex;align-items:center;gap:9px}' +
    'button,select,input{font:inherit}button{cursor:pointer}button:disabled{cursor:default;opacity:.55} .launch img{width:24px;height:24px} :focus-visible{outline:2px solid #0758a9;outline-offset:3px}' +
    ':host{font:15px/1.55 Tahoma,Arial,sans-serif;color:#183338}dialog{width:min(1080px,calc(100vw - 34px));max-width:none;max-height:90vh;max-height:90dvh;padding:0;border:0;border-radius:17px;background:#f2f7f6;color:inherit;box-shadow:0 14px 55px #122e3240} dialog::backdrop{background:#132d3a8c}' +
    'header{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#12393d;color:white;padding:15px 23px} h1,h2,p{margin:0}h1{font-size:1.45em}h2{font-size:1.06em}main{padding:18px;display:grid;gap:14px}' +
    'button:not(.launch), select, input:not([type=file]){border:1px solid #a8c0bc;border-radius:7px;background:white;color:inherit;padding:6px 11px}header button:not(.launch){background:transparent;color:white} .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:13px}' +
    '.card{--accent:#12665d;--tint:#e0f3ec;border:1px solid #d2e2df;border-top:4px solid var(--accent);border-radius:13px;background:white;padding:13px;display:grid;gap:9px;align-content:start} .card h2{color:var(--accent);display:flex;gap:8px;align-items:center} .card h2 span{background:var(--tint);border-radius:8px;min-width:26px;text-align:center} .card small{color:#435b5d} .card input,.card select{max-width:100%;min-width:0} .classes{--accent:#1e5e9d;--tint:#e7f1fc} .check{--accent:#695099;--tint:#f1eafa}' +
    '.attendance{--accent:#ac4d16;--tint:#fff0dd}.guidance{--accent:#ab3e68;--tint:#fbe8f1}.grades{--accent:#4544a2;--tint:#ecebff}.exams{--accent:#775b0e;--tint:#faf1cf}.integration{--accent:#167177;--tint:#def4f3} .card button:not(.launch),.card a{background:var(--tint);color:var(--accent);border-color:transparent;text-align:start} .card a{border-radius:7px;padding:6px 11px;text-decoration:none} .card button:hover,.card a:hover{filter:brightness(.97)}.tool-header{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.tool-header h2{margin-inline-end:auto}' +
    '.results{background:white;border:1px solid #d2e2df;border-radius:13px;overflow:auto} .results[hidden]{display:none} .result-head{padding:10px 13px;background:#e7f2f0} table{width:100%;border-collapse:collapse} th,td{text-align:start;padding:7px 11px;border-bottom:1px solid #e6eeec;white-space:normal}td:not(:first-child){text-align:center} th:not(:first-child){text-align:center}tbody tr:nth-child(even){background:#f7faf9}'
  );
  style.insertRule('.dialog-top{position:sticky;top:0;z-index:3}', style.cssRules.length);
  style.insertRule('.noor-message{display:flex;align-items:center;gap:10px;padding:9px 18px;color:#254d4b;background:#e3f0ec}', style.cssRules.length);
  style.insertRule('.noor-message[hidden]{display:none}', style.cssRules.length);
  style.insertRule('.noor-message[data-kind="success"]{color:#185d35;background:#e0f4e7}', style.cssRules.length);
  style.insertRule('.noor-message[data-kind="error"]{color:#8b2727;background:#fce7e5}', style.cssRules.length);
  style.insertRule('.noor-message[data-kind="warning"]{color:#6c4b00;background:#fff1c8}', style.cssRules.length);
  style.insertRule('.noor-message-icon{display:grid;place-items:center;flex:0 0 23px;height:23px;border:1px solid currentColor;border-radius:50%;font-weight:700}', style.cssRules.length);
  style.insertRule('.noor-progress{display:grid;grid-template-columns:minmax(0,1fr) 5ch;align-items:center;gap:9px;padding:0 18px 9px;background:#e3f0ec;color:#254d4b;font-variant-numeric:tabular-nums}', style.cssRules.length);
  style.insertRule('.noor-progress[hidden]{display:none}', style.cssRules.length);
  style.insertRule('.noor-progress progress{width:100%;height:10px;border:0;border-radius:9px;overflow:hidden;accent-color:#13776b}', style.cssRules.length);
  style.insertRule('.noor-progress progress::-webkit-progress-bar{background:#cadfda}', style.cssRules.length);
  style.insertRule('.noor-progress progress::-webkit-progress-value{background:#13776b}', style.cssRules.length);
  style.insertRule('.placement-link-state{display:flex;align-items:center;gap:7px;color:#496061}', style.cssRules.length);
  style.insertRule('.placement-link-state::before{content:"";width:10px;height:10px;border-radius:50%;background:#9aaba8}', style.cssRules.length);
  style.insertRule('.placement-link-state.linked{color:#16643c}', style.cssRules.length);
  style.insertRule('.placement-link-state.linked::before{background:#239653;box-shadow:0 0 0 3px #daf2e2}', style.cssRules.length);
  style.insertRule('.distribution{--accent:#3873a0;--tint:#e8f3fa}', style.cssRules.length);
  shadow.adoptedStyleSheets = [style];
  const element = (tag, text, attributes = {}) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  };
  const button = (text, click, className = '') => {
    const node = element('button', text, { type: 'button', class: className });
    node.addEventListener('click', click);
    return node;
  };

  const dialog = element('dialog', null, { dir: 'rtl', 'aria-labelledby': 'noor-title' });
  const launch = button('خدمات تقاريري | نور', () => {
    if (!dialog.open) dialog.showModal();
  }, 'launch');
  launch.prepend(element('img', null, { src: chrome.runtime.getURL('icons/taqareeri-48.png'), alt: '' }));
  const heading = element('header');
  const title = element('h1', 'خدمات تقاريري في نور', { id: 'noor-title' });
  title.prepend(element('img', null, { src: chrome.runtime.getURL('icons/taqareeri-48.png'), width: '40', height: '40', alt: '' }));
  heading.append(title, button('إغلاق', () => dialog.close()));
  const main = element('main');
  const cards = element('div', null, { class: 'cards' });
  const illustrations = {
    classes: '<circle cx="27" cy="18" r="6"/><circle cx="43" cy="20" r="5"/><path d="M15 37q0-12 12-12t12 12zm24-10q12-4 13 9H42"/>',
    distribution: '<rect x="26" y="6" width="14" height="10" rx="2"/><path d="M33 16v7m-17 7v-7h34v7"/><rect x="10" y="30" width="13" height="9" rx="2"/><rect x="43" y="30" width="13" height="9" rx="2"/>',
    check: '<rect x="17" y="9" width="29" height="31" rx="4"/><rect x="24" y="6" width="15" height="7" rx="2"/><path d="m23 25 5 5 12-13"/>',
    guidance: '<path d="M11 12q11-3 21 4 10-7 22-4v23q-12-3-22 4-10-7-21-4zm21 4v23"/><path d="m16 20 10 3m12 0 10-3"/>',
    attendance: '<rect x="13" y="11" width="38" height="28" rx="4"/><path d="M13 19h38M22 7v8m20-8v8m-18 13 5 4 10-9"/>',
    grades: '<path d="M13 8v29h40"/><rect x="20" y="26" width="6" height="11"/><rect x="31" y="19" width="6" height="18"/><rect x="42" y="10" width="6" height="27"/>',
    exams: '<path d="M18 6h24l6 7v26H18zm24 0v8h6M23 20h16m-16 6h10m4 6 3 3 8-9"/>',
    integration: '<path d="m28 28-3 3a7 7 0 0 1-10-10l9-9a7 7 0 0 1 10 0m3 6 3-3a7 7 0 0 1 10 10l-9 9a7 7 0 0 1-10 0m-5-8 12-12"/>',
  };
  function illustration(name) {
    const graphic = element('span', null, { class: 'section-art', 'aria-hidden': 'true' });
    graphic.innerHTML = `<svg viewBox="0 0 66 46" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="33" cy="24" r="20" fill="currentColor" opacity=".09" stroke="none"/>${illustrations[name]}</svg>`;
    return graphic;
  }
  function card(title, icon, className, description) {
    const section = element('section', null, { class: 'card ' + className });
    const titleNode = element('h2');
    titleNode.append(illustration(className), title);
    section.append(titleNode);
    if (description) section.append(element('small', description));
    cards.append(section);
    return section;
  }

  const status = element('p', null, { role: 'status', 'aria-atomic': 'true', class: 'noor-message', id: 'noor-status', hidden: '' });
  const statusIcon = element('span', null, { class: 'noor-message-icon', 'aria-hidden': 'true' });
  const statusText = element('span');
  status.append(statusIcon, statusText);
  const progressRow = element('div', null, { class: 'noor-progress', hidden: '' });
  const progressBar = element('progress', null, { max: '100', 'aria-label': 'تقدّم العملية في نور' });
  const percentText = element('bdi', null, { 'aria-hidden': 'true' });
  const percentFormat = new Intl.NumberFormat('ar-SA', { style: 'percent', maximumFractionDigits: 0 });
  progressRow.append(progressBar, percentText);
  const messages = {
    success: ['✓', 'تمت العملية'],
    error: ['×', 'لم تتم العملية'],
    warning: ['!', 'تنبيه'],
    progress: ['…', 'جاري التنفيذ'],
  };
  function notify(kind, detail, percent = 0) {
    detail = globalThis.TaqareeriAlertText(detail);
    const [icon, title] = messages[kind];
    const showProgress = kind === 'progress' || (kind === 'success' && status.dataset.kind === 'progress');
    status.dataset.kind = kind;
    statusIcon.textContent = icon;
    statusText.replaceChildren(element('strong', title), detail ? ' · ' + detail : '');
    status.hidden = false;
    progressRow.hidden = !showProgress;
    if (showProgress) {
      const value = kind === 'success' ? 100 : Math.min(99, Math.max(0, Math.round(percent)));
      progressBar.value = value;
      percentText.textContent = percentFormat.format(value / 100);
    } else {
      progressBar.removeAttribute('value');
      percentText.textContent = '';
    }
  }
  const results = element('section', null, { class: 'results', hidden: '' });
  globalThis.TaqareeriNoorServices({ element, button, card, clean, key, dialog, notify, results });
  const groups = [
    ['الطلاب والإرشاد', ['classes', 'distribution', 'check', 'guidance']],
    ['الغياب والانضباط', ['attendance']],
    ['الدرجات والتقارير', ['grades', 'exams']],
    ['التحقق من الاتصال', ['integration']],
  ];
  const navigation = element('nav', null, { class: 'service-nav', 'aria-label': 'أقسام خدمات نور' });
  function selectGroup(index) {
    for (const section of cards.children) {
      section.hidden = !groups[index][1].some(name => section.classList.contains(name));
    }
    Array.from(navigation.children).forEach((item, position) => {
      item.setAttribute('aria-pressed', String(position === index));
    });
  }
  groups.forEach(([label, names], index) => {
    const tab = button(label, () => selectGroup(index), names[0]);
    tab.prepend(illustration(names[0]));
    navigation.append(tab);
  });
  selectGroup(0);
  style.insertRule('.card[hidden]{display:none}', style.cssRules.length);
  style.insertRule('.service-nav{display:flex;flex-wrap:wrap;gap:6px}', style.cssRules.length);
  style.insertRule('.service-nav button[aria-pressed=true]{background:#125e58;color:white;border-color:#125e58}', style.cssRules.length);
  style.insertRule('.results{max-height:52vh}', style.cssRules.length);
  style.insertRule('.result-head{position:sticky;top:0;z-index:1}', style.cssRules.length);
  const layout = new CSSStyleSheet();
  layout.replaceSync(`
    main {display:grid;grid-template-columns:12.5rem minmax(0,1fr);align-items:start;gap:16px;padding:20px}
    .service-nav {grid-column:1;grid-row:1 / span 2;display:grid;align-content:start;
      gap:5px;background:#fff;padding:8px;border:1px solid #d2e2df;border-radius:12px}
    .service-nav button {text-align:start;border:0;padding:10px 12px}
    .cards,.results {grid-column:2;min-width:0}
    .cards {grid-template-columns:repeat(auto-fit,minmax(min(225px,100%),1fr))}
    .card {padding:16px;gap:8px;border-top-width:1px;border-inline-start:4px solid var(--accent)}
    .card h2 {margin-bottom:4px}
    .card button:not(:disabled):hover {background:var(--accent);color:white}
    .term-picker {display:flex;align-items:center;gap:12px;padding:8px 18px;background:#fff6da}
    .results:has(iframe) {max-height:none}
    .report-settings {display:flex;align-items:center;flex-wrap:wrap;gap:10px 16px;padding:10px 13px;border-bottom:1px solid #d2e2df}
    .grade-reader{justify-content:space-between}
    .grade-reader .report-settings{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));width:100%;padding:0 0 12px;align-items:end}
    .grade-reader label[hidden]{display:none}
    .grade-reader label:not([hidden]){display:grid;gap:5px;min-width:0;font-weight:600}
    .grade-reader select{width:100%;min-width:0;font-weight:400}
    .grade-reader .report-settings button:not(.launch){color:white;background:#12665d;padding:8px}
    .audit-metrics{display:flex;flex-wrap:wrap;gap:12px;padding:13px}
    .audit-metrics b{background:#e8f5f2;color:#115c56;padding:7px 16px;border-radius:7px}
    .audit-metrics b:last-child{color:#864212;background:#fff2dc}
    .grade-audit th{background:#153f43;color:white}
    .audit-class{padding:12px 16px}
    .audit-class h2{border-right:4px solid #127969;padding:4px 10px;color:#15454a}
    .audit-class table{margin:12px 0}
    .grade-audit th.audit-subject{background:#dcefe9;color:#174f49;text-align:right}
    .grade-audit td:nth-last-child(2){color:#904208;font-weight:bold}
    .grade-audit tbody td:last-child{background:#ffe3e3;color:#a21320;text-align:center}
    .grade-audit td:last-child div{text-align:center;font-weight:bold;margin:4px 0}
    .grade-audit td:nth-child(2){font-weight:bold}
    @media(max-width:740px) {
      main {display:flex;flex-direction:column;padding:10px}
      .cards,.results,.service-nav {width:100%;box-sizing:border-box}
      .service-nav {grid-template-columns:1fr 1fr}
    }
    dialog {width:min(1110px,calc(100vw - 24px));background:#f5f8f7;border:1px solid #c5d8d3;scrollbar-width:thin}
    .dialog-top header {background:radial-gradient(ellipse at 8% 125%,#31706b,transparent 54%),linear-gradient(112deg,#143e46,#113b3b);padding:19px 24px}
    #noor-title {display:flex;align-items:center;gap:10px}
    #noor-title img {flex:none;border-radius:8px}
    .placement-link-state[data-state=connected]::before {background:#239653}
    .placement-link-state[data-state=error]::before {background:#b72f32}
    .placement-link-state[data-state=checking]::before {background:#b2760a}
    @media(prefers-reduced-motion:no-preference) {
      .placement-link-state:is([data-state=checking],[data-state=connected])::before {animation:connection-pulse 1.4s ease-out infinite}
      @keyframes connection-pulse {from {box-shadow:0 0 0 0 currentColor} to {box-shadow:0 0 0 6px transparent}}
    }
    main {display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
    .service-nav,.cards,.results {grid-column:1;grid-row:auto}
    .service-nav {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:5px;gap:4px;background:#e7eeec;border-radius:14px;border:0}
    .service-nav button {display:flex;justify-content:center;align-items:center;gap:6px;background:transparent;border-radius:10px;font-weight:600}
    .service-nav button[aria-pressed=true] {color:#104f49;background:#fff;box-shadow:0 2px 7px #10392b19}
    .section-art {display:inline-flex;align-items:center;justify-content:center;flex:none}
    .section-art svg {width:100%;height:100%}
    .service-nav .section-art {width:32px;height:26px;color:var(--accent,#21655f)}
    .cards {grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
    .card {min-width:0;overflow:hidden;border:1px solid #d6e3df;border-radius:16px;box-shadow:0 3px 12px #204e4110;padding:0 16px 16px;gap:7px}
    .card h2 {margin:0 -16px 4px;padding:10px 15px;gap:10px;background:linear-gradient(105deg,white,var(--tint));border-bottom:1px solid #e4ebe8}
    .card h2 .section-art {width:58px;height:44px;background:transparent}
    .card button:not(.launch) {display:flex;align-items:center;justify-content:space-between;color:#21434a;background:#fff;border:1px solid #dae6e2;padding:8px 11px}
    .card button::after {content:'‹';font:20px Arial;color:var(--accent)}
    .card button:not(:disabled):hover {background:var(--tint);color:var(--accent);border-color:var(--accent)}
    .card small {line-height:1.6}
    .cards:has(>.card:only-of-type),.cards:has(>.attendance:not([hidden])),.cards:has(>.integration:not([hidden])) {grid-template-columns:1fr}
    @media(max-width:660px){.service-nav{grid-template-columns:repeat(2,minmax(0,1fr))}.cards{grid-template-columns:1fr}.service-nav button{justify-content:flex-start}}
    @media(prefers-reduced-motion:no-preference){
      dialog {opacity:0;transform:translateY(8px);transition:opacity .16s ease,transform .16s ease,overlay .16s allow-discrete,display .16s allow-discrete}
      dialog[open]{opacity:1;transform:none}
      @starting-style {dialog[open]{opacity:0;transform:translateY(8px)}}
      .card:not([hidden]),.results:not([hidden]){animation:noor-reveal .18s ease-out}
      @keyframes noor-reveal{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
    }
  `);
  shadow.adoptedStyleSheets = [style, layout];
  main.append(navigation, cards, results);
  const top = element('div', null, { class: 'dialog-top' });
  top.append(heading, status, progressRow);
  dialog.append(top, main);
  shadow.append(launch, dialog);
  document.getElementById(host.id)?.remove();
  document.body.append(host);
  globalThis.TaqareeriNoorHost = host;
})();
