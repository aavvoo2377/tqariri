globalThis.TaqareeriExams=async(root,school,data)=>{
  const E=ExamEngine,{need,norm}=E,scope=school.selectedSchoolId();
  if(!scope){root.textContent='اختر المدرسة في مدرستي ثم أعد فتح القسم.';return}
  if(root.examScope===scope&&root.childElementCount)return;
  root.examScope=scope;
  const prefix='exam.v1.'+scope+'.',store=chrome.storage.local,ctrl=new AbortController();
  const verify=()=>need(scope===school.selectedSchoolId()&&root.examScope===scope,'تغيّرت المدرسة. أعد فتح القسم.');
  const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
  const box=(...items)=>{const n=el('div','','exrow');n.append(...items);return n};
  const style=el('style',`
    #services:has(#exam-root:only-child),#services:has(.service-group:not([hidden]) #exam-root){width:min(1180px,96vw)}
    #services .service-list:has(#exam-root){grid-template-columns:minmax(0,1fr)}
    #exam-root{padding:clamp(13px,2vw,26px);line-height:1.7;color:#193d43;background:#fff}
    #exam-root *{box-sizing:border-box;min-width:0}
    #exam-root h3{font-size:20px;margin:0 0 12px;color:#123e46}
    #exam-root h4{margin:15px 0 7px;font-size:16px}
    #exam-root .exrow{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-block:10px}
    #exam-root .excounselors{border:1px solid #d5e4e3;border-radius:12px;padding:12px 16px;margin:14px 0}
    #exam-root .excounselors h4{margin:0}
    #exam-root .excounselors>.exrow{justify-content:space-between;margin:0}
    #exam-root .excounselors .exgrid>.exrow{align-items:end;margin:0}
    #exam-root .excounselors .exrow label{flex:1 1 145px}
    #exam-root .excounselors .exgrid{grid-template-columns:repeat(auto-fit,minmax(min(100%,285px),1fr))}
    #exam-root .exgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:14px;margin:14px 0}
    #exam-root .exschedule{container-type:inline-size;display:grid;gap:16px}
    #exam-root .exschedule-help{font-size:14px;color:#486564;margin:-5px 0 0}
    #exam-root .exday{border:1px solid #c4ded9;border-radius:20px;background:white;box-shadow:0 3px 8px #10423a08;overflow:hidden}
    #exam-root .exday:focus-within{border-color:#68a99c;box-shadow:0 0 0 2px #20887012}
    #exam-root .exday-top{display:flex;align-items:center;gap:16px;flex-wrap:wrap;background:#eff8f5;border-bottom:1px solid #d4e9e3;padding-inline-end:18px}
    #exam-root .exday-title{display:flex;align-items:center;justify-content:center;gap:10px;align-self:stretch;margin:0;padding:12px 18px 12px 26px;min-width:142px;min-height:56px;border-radius:40px 0 0 40px;color:white;background:linear-gradient(115deg,#087b70,#10514f);font-size:17px}
    #exam-root .exday-title svg{width:21px;height:21px;flex:none}
    #exam-root .exday-top label{width:150px}
    #exam-root .exday-top input[type=date]{padding:4px 10px;min-height:35px;font-weight:600;border-color:#c6ded8;border-radius:10px}
    #exam-root .exday-status{margin-inline-start:auto;color:#496966;font-size:13px}
    #exam-root .exday-status.ready{color:#086859;font-weight:650}
    #exam-root .experiod{display:grid;grid-template-columns:104px 260px minmax(0,1fr);align-items:center;gap:18px;padding:16px 18px}
    #exam-root .experiod+.experiod{border-top:1px dashed #bfd8d3}
    #exam-root .experiod-title{color:#11685c;font-size:14px;text-align:center;background:#e9f6f2;border:1px solid #c7e8de;border-radius:24px;padding:6px 8px;white-space:nowrap}
    #exam-root .experiod+.experiod .experiod-title{background:#edf4fb;border-color:#d0e1f1;color:#2d597e}
    #exam-root .extimes,#exam-root .exsubjects{display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))}
    #exam-root .exsubjects{grid-template-columns:repeat(var(--grades),minmax(0,1fr));border-inline-start:1px solid #d6e6e3;padding-inline-start:18px}
    #exam-root .experiod label{font-size:14px;color:#264a50;line-height:1.6;gap:6px}
    #exam-root .experiod input:not([type=checkbox]){padding:6px 10px;height:42px;border-radius:11px;font-weight:500;text-overflow:ellipsis}
    #exam-root .experiod input[type=time]{background:#f8fbfb;font-variant-numeric:tabular-nums}
    #exam-root .experiod input::placeholder{font-size:13px;color:#69817e}
    #exam-root .exschedule input:focus{outline:2px solid #098373;outline-offset:1px}
    #exam-root .exstaff{container-type:inline-size}
    #exam-root .exstaff-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:18px;align-items:start}
    #exam-root .exstaff-entry,#exam-root .exstaff-list{border:1px solid #c6dfda;border-radius:20px;overflow:hidden;box-shadow:0 3px 8px #10423a08}
    #exam-root .exstaff-entry{padding:20px;background:radial-gradient(circle at -28px -56px,transparent 108px,#d7ece6 109px 110px,transparent 111px 133px,#e0f1ec 134px 135px,transparent 136px),linear-gradient(130deg,#f8fcfa,#ebf7f4)}
    #exam-root .exstaff h4{display:flex;align-items:center;gap:10px;margin:0;color:#144d48}
    #exam-root .exstaff-entry h4 svg{padding:8px;width:39px;height:39px;border-radius:14px;color:#097766;background:#d4efe7}
    #exam-root .exstaff-entry p{margin:8px 0 16px;color:#446865;font-size:14px}
    #exam-root .exstaff-form{display:flex;gap:9px}
    #exam-root .exstaff-form input[type=text]{border-radius:12px;padding-inline:13px;height:44px}
    #exam-root .exstaff-form input:focus{outline:2px solid #098373;outline-offset:1px}
    #exam-root .exstaff button{display:flex;align-items:center;justify-content:center;gap:6px;flex:none;border-radius:12px}
    #exam-root .exstaff-form button:hover{background:#09574e}
    #exam-root .exstaff svg{width:17px;height:17px;flex:none}
    #exam-root .exstaff-list h4{padding:12px 17px;background:#eff8f5;border-bottom:1px solid #d9e9e5}
    #exam-root .exstaff-count{margin-inline-start:auto;padding:0 10px;min-width:31px;border-radius:16px;text-align:center;background:#12695e;color:white;font-size:14px}
    #exam-root .exstaff-list ol{max-height:340px;overflow:auto;margin:0;padding:0 16px;list-style:none}
    #exam-root .exstaff-list li{display:flex;align-items:center;gap:10px;padding:11px 0;font-size:15px;font-weight:600;overflow-wrap:anywhere}
    #exam-root .exstaff-list li+li{border-top:1px dashed #c8ded9}
    #exam-root .exstaff-list li span{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#e8f5f2;color:#11695e;font-size:13px}
    #exam-root .exstaff-list button{margin-inline-start:auto;padding:6px 10px;color:#a13932;background:white;border-color:#f0d5d1;font-size:13px}
    #exam-root .exstaff-list button:hover{background:#fff1ef;border-color:#dc998e}
    #exam-root .exstaff-empty{margin:14px;border:1px dashed #c9dfdb;border-radius:14px;padding:25px 10px;text-align:center;color:#506c69}
    #exam-root .exstaff-error:not(:empty){margin-top:10px;color:#a12c21}
    @container (max-width:780px){#exam-root .exstaff-layout{grid-template-columns:1fr;gap:14px}}
    @container (max-width:420px){
      #exam-root .exstaff-form{flex-direction:column}
      #exam-root .exstaff-entry{padding:14px}
      #exam-root .exstaff-list ol{padding:0 10px}
    }
    @container (max-width:900px){
      #exam-root .experiod{grid-template-columns:auto minmax(0,1fr);gap:12px 20px;padding:14px}
      #exam-root .extimes{width:min(100%,320px)}
      #exam-root .exsubjects{grid-column:1/-1;border:0;padding:0}
    }
    @container (max-width:560px){
      #exam-root .exday-top{padding-inline-end:10px;gap:7px}
      #exam-root .exday-title{padding:9px 12px 9px 19px;min-width:0;min-height:48px;font-size:15px;gap:6px}
      #exam-root .exday-top label{flex:1;max-width:145px}
      #exam-root .exday-status{display:none}
      #exam-root .experiod{grid-template-columns:1fr;gap:10px;padding:12px}
      #exam-root .experiod-title{justify-self:start;padding:3px 13px}
      #exam-root .extimes{width:100%}
      #exam-root .exsubjects{grid-template-columns:1fr;gap:8px}
      #exam-root .exsubjects label{display:grid;grid-template-columns:88px minmax(0,1fr);align-items:center}
    }
    #exam-root label{display:flex;flex-flow:column;gap:5px;font-size:14px}
    #exam-root select,#exam-root input:not([type=checkbox]){background:white;color:#133c42;border:1px solid #b9d1d0;padding:9px;border-radius:8px;font:inherit;width:100%}
    #exam-root .excheck{flex-direction:row;align-items:center;padding:7px;cursor:pointer}
    #exam-root input[type=checkbox]{accent-color:#107262;width:18px;height:18px;flex:none}
    #exam-root .exnote,#exam-root .exwarn,#exam-root .exerr{padding:12px 16px;background:#eef7f6;color:#155951;border-radius:10px;margin:10px 0}
    #exam-root .exwarn{background:#fff6e5;color:#82500e}
    #exam-root .exerr:not(:empty){background:#fff0ee;color:#a82d1d}
    #exam-root .exerr:empty{display:none}
    #exam-root .exbar{height:6px;background:#e3efee;border-radius:8px;overflow:hidden;margin:8px 0 18px}
    #exam-root .exbar div{height:100%;background:#0b8576;transition:width .2s}
    #exam-root .exhandouts{padding:14px 18px;border:1px solid #bbd9d4;border-radius:14px;background:#f6fbfa;margin:18px 0}
    #exam-root .exhandouts h4{margin:0;color:#075d58;font-size:18px}
    #exam-root .exhandouts label{flex:1 1 240px}
    #exam-root .exhandouts select{width:100%}
    #exam-root .exexport{height:10px;margin:9px 0}
    #exam-root .ex-download{padding:2px 4px}
    #exam-root .ex-download[hidden],#exam-root .exexport[hidden]{display:none}
    #exam-root .ex-dl-label{display:flex;align-items:center;gap:10px;color:#0a5d55}
    #exam-root .ex-dl-symbol{position:relative;isolation:isolate;display:inline-block;flex:0 0 42px;width:42px;height:42px;border-radius:50%;overflow:hidden;background:#088ba1;box-shadow:0 0 0 3px #fff,0 3px 9px #0c655233;margin:2px 3px}
    #exam-root .ex-dl-symbol::before,#exam-root .ex-dl-symbol::after{content:"";position:absolute;inset:0}
    #exam-root .ex-dl-symbol::before{width:300%;background:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22180%22%20height%3D%2290%22%20viewBox%3D%220%200%20180%2090%22%3E%0A%3Cg%20fill%3D%22%23b6f5cc%22%20stroke%3D%22%23dcffe8%22%20stroke-width%3D%22.6%22%20stroke-linejoin%3D%22round%22%3E%0A%3Cpath%20d%3D%22M3%2017L12%2011%2025%2010%2031%2013%2040%2010%2048%2015%2041%2019%2047%2023%2037%2027%2034%2033%2028%2035%2024%2040%2028%2044%2021%2042%2015%2035%2013%2026%207%2025%2012%2019Z%22%2F%3E%0A%3Cpath%20d%3D%22M28%2042L38%2041%2044%2046%2054%2049%2050%2058%2044%2061%2041%2069%2036%2076%2034%2066%2035%2057%2029%2051Z%22%2F%3E%0A%3Cpath%20d%3D%22M47%207L65%205%2060%2013%2052%2018%2049%2015Z%22%2F%3E%0A%3Cpath%20d%3D%22M76%2026L83%2021%2084%2015%2091%2012%2094%2017%20103%2014%20109%2016%20118%2012%20131%2012%20142%209%20159%2013%20174%2012%20170%2020%20161%2020%20158%2025%20151%2025%20154%2032%20147%2037%20142%2036%20138%2042%20134%2039%20130%2034%20125%2039%20123%2045%20119%2042%20115%2033%20109%2035%20103%2039%20100%2033%2094%2030%2090%2027%2087%2032%2083%2027Z%22%2F%3E%0A%3Cpath%20d%3D%22M76%2030L88%2029%2093%2032%2097%2040%20104%2040%2099%2046%2096%2054%2089%2064%2085%2062%2082%2050%2076%2047%2070%2046%2068%2038Z%22%2F%3E%0A%3Cpath%20d%3D%22M101%2053L103%2051%20101%2059%2099%2060Z%20M136%2045L145%2048%20140%2051Z%20M146%2057L155%2054%20161%2051%20167%2060%20164%2067%20154%2064%20146%2067Z%20M170%2068L175%2064%20172%2071Z%20M156%2026L158%2027%20154%2034Z%22%2F%3E%0A%3C%2Fg%3E%3Cpath%20d%3D%22M0%2023H180M0%2045H180M0%2067H180M18%200V90M54%200V90M90%200V90M126%200V90M162%200V90%22%20stroke%3D%22white%22%20stroke-opacity%3D%22.24%22%20stroke-width%3D%22.8%22%2F%3E%3C%2Fsvg%3E") repeat-x 0 0/84px 42px;animation:ex-globe 5s linear infinite;left:0;right:auto}
    #exam-root .ex-dl-symbol::after{background:radial-gradient(circle at 31% 25%,#ffffff75,transparent 35%,#054e5c24 55%,#012c48b0 82%);box-shadow:inset 0 0 4px #042d465c;border-radius:50%}
    #exam-root .ex-dl-number{margin-inline-start:auto;direction:rtl;font:bold 18px Arial;font-variant-numeric:tabular-nums;color:#08685d}
    #exam-root .ex-download .exexport{height:11px;background:#d3e8e4;margin:12px 0 3px;direction:rtl;border-radius:12px}
    #exam-root .ex-download .exexport div{background:linear-gradient(110deg,#08635f,#0b937a 36%,#61dbb8 52%,#0b937a 68%,#08635f) 0 0/240px 100%;transition:width .16s ease-out;animation:ex-sheen 1.25s linear infinite}
    @keyframes ex-globe{to{transform:translateX(-84px)}}
    @keyframes ex-sheen{to{background-position:-240px 0}}
    @media(prefers-reduced-motion:reduce){#exam-root .ex-dl-symbol::before,#exam-root .ex-download .exexport div{animation:none;transition:none}}
    #exam-root .exexport div{width:0;min-width:6px;border-radius:inherit}
    #exam-root .exexport:not(.done) div{background:linear-gradient(110deg,#0b8576 30%,#57d6b5 50%,#0b8576 70%) 0 0/180px 100%;animation:exam-export 1.2s linear infinite}
    @keyframes exam-export{to{background-position:-180px 0}}
    @media(prefers-reduced-motion:reduce){#exam-root .exexport:not(.done) div{animation:none;transition:none}}
    #exam-root .exscroll{overflow:auto;max-height:46vh;border:1px solid #d4e4e5;border-radius:10px;margin:12px 0}
    #exam-root table{width:100%;table-layout:auto;border-collapse:collapse;font-size:14px}
    #exam-root td,#exam-root th{text-align:center;vertical-align:middle;padding:8px;min-width:74px;white-space:normal;line-height:1.6}
    #exam-root td:first-child{min-width:140px}
    #exam-root th{background:#e9f4f2;position:sticky;top:0;z-index:1}
    #exam-root td label{min-width:90px;justify-content:center;align-items:center}
    #exam-root table :is(td,th) :is(input,select,textarea),#exam-root .exday :is(input,select){text-align:center;text-align-last:center;margin-inline:auto}
    #exam-root table :is(td,th) :is(.exbox,.excheck){justify-content:center;align-items:center}
    #exam-root .ex-doc{margin:22px 0 8px;border:1px solid #c5dbd8;border-radius:17px;padding:0 clamp(12px,2vw,22px) 16px;container-type:inline-size;background:#fff;box-shadow:0 5px 18px #133c4208}
    #exam-root .ex-doc-head,#exam-root .ex-doc-sub,#exam-root .ex-doc-footer{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}
    #exam-root .ex-doc-head{border-bottom:1px solid #dae9e6;padding:14px 0;margin-bottom:16px}
    #exam-root .ex-doc-head h4{font-size:18px;margin:0;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
    #exam-root .ex-doc-head small{color:#28675f;background:#e6f5f1;border-radius:20px;font-size:12px;padding:3px 10px}
    #exam-root .ex-doc :is(label,legend){font-weight:650;color:#193e44}
    #exam-root .ex-doc :is(select,input:not([type=checkbox]),textarea){display:block;width:100%;min-height:43px;border:1px solid #b9d1d0;padding:8px 11px;border-radius:9px;background:#fff;color:#183c43;font:inherit;font-weight:500}
    #exam-root .ex-doc textarea{resize:vertical;line-height:1.55}
    #exam-root .ex-doc :is(input,select,textarea):focus{outline:3px solid #d6f1eb;border-color:#12806c}
    #exam-root .ex-doc-grid,#exam-root .ex-date-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 18px}
    #exam-root .ex-doc-grid[data-cols="3"]{grid-template-columns:repeat(3,minmax(0,1fr))}
    #exam-root .ex-doc-grid[data-cols="1"]{grid-template-columns:1fr}
    #exam-root .ex-fields>.ex-doc-grid{margin-top:14px}
    #exam-root .ex-doc .ex-wide{grid-column:1/-1}
    #exam-root .ex-doc-sub{font-size:13px;color:#476769;margin-top:12px}
    #exam-root .ex-doc-sub button{padding:5px 10px;font-size:13px;color:#9b4339;border:1px solid #ebc9c6}
    #exam-root .ex-doc fieldset{padding:12px 16px 17px;border-radius:12px;background:#f7fbfa;border:1px solid #d2e5e1;margin:12px 0 0}
    #exam-root .ex-doc legend{float:none;width:auto;border:0;font-size:15px;color:#096959;padding:0 9px;margin:0}
    #exam-root .ex-doc-footer{margin-top:16px;padding-top:14px;border-top:1px solid #d8e6e3}
    #exam-root .ex-doc-footer .exrow{margin:0}
    #exam-root .ex-doc-footer .exrow button{min-height:40px;padding:8px 13px}
    #exam-root .ex-doc-footer .exrow:last-child:not(:only-child) button{font-size:13px}
    #exam-root .ex-date-edit{background:#f4faf9;border-radius:12px;padding:16px;margin-bottom:16px;border:1px solid #d2e4e1}
    #exam-root .ex-date-edit small{display:block;color:#456563}
    #exam-root .ex-date-list{margin:14px 0;grid-template-columns:repeat(auto-fit,minmax(min(100%,202px),1fr))}
    #exam-root .ex-date-list label{border:1px solid #d2e4e1;background:white;padding:12px;border-radius:10px}
    #exam-root .ex-date-list label b{flex:1}
    @container (max-width:680px){
      #exam-root .ex-doc .ex-doc-grid{grid-template-columns:minmax(0,1fr);gap:10px}
      #exam-root .ex-doc-footer .exrow{width:100%;gap:6px}
      #exam-root .ex-doc-footer .exrow button{flex:1 1 100px}
    }
    #exam-root .exroom,#exam-root .exissue{display:inline-block;padding:4px 10px;border-radius:8px;font-weight:600;background:#e4f5ee;color:#12624c}
    #exam-root .exissue{background:#fff1d7;color:#874400}
    #exam-root .exnav{border-top:1px solid #d9e7e5;margin-top:20px;padding-top:14px;justify-content:space-between}
    #exam-root button{font-weight:650}
    #exam-root details{border:1px solid #d5e4e3;border-radius:10px;padding:10px 14px;margin-block:10px}
    #exam-root summary{cursor:pointer;font-weight:700;color:#155951}
    #exam-root .ex-editors{border:1px solid #9ccfc7;border-radius:12px;background:#eef9f7;padding:14px;margin-block:12px}
    #exam-root .ex-editors h4{margin:0 0 10px}
    #exam-root .ex-editors details{background:white;padding:0;border:0}
    #exam-root .ex-editors summary{background:#116b61;color:white;padding:12px 16px;border-radius:9px}
    #exam-root .ex-editors details[open]>:not(summary){margin:12px}
    #exam-root .exmotion{animation:exam-float .8s ease-in-out infinite alternate;display:inline-block;color:#166f66;font-weight:700;font-size:22px}
    @keyframes exam-float{to{transform:translateY(-5px)}}@media(prefers-reduced-motion:reduce){#exam-root .exmotion{animation:none}}
  `);
  const body=el('div'),err=el('div','','exerr');err.role='alert';
  root.replaceChildren(style,body,err);
  const fail=e=>{err.textContent=e.message||'تعذر إكمال الخطوة.';err.scrollIntoView({block:'nearest'})};
  function button(text,action,primary=false){
    const b=el('button',text,primary?'primary':'');b.type='button';
    b.onclick=async()=>{b.disabled=true;err.textContent='';try{verify();await action()}catch(e){fail(e)}finally{b.disabled=false}};return b;
  }
  const note=(msg,warn=false)=>el('div',msg,warn?'exwarn':'exnote');
  const grid=(...nodes)=>{const g=el('div','','exgrid');g.append(...nodes);return g};
  const field=(title,obj,key,type='text',after)=>{
    const l=el('label',title),n=el('input');n.type=type;n.value=obj[key]??'';n.maxLength=150;
    if(type==='number'){n.min=0;n.max=10000}
    n.oninput=()=>{obj[key]=type==='number'?(key==='weeklyLoad'&&!n.value?null:Number(n.value)):n.value.trim()};n.onchange=()=>after?.();l.append(n);return l;
  };
  function select(title,choices,value,fn){
    const l=el('label',title),s=el('select');
    for(const item of choices){const [k,v]=Array.isArray(item)?item:[item,item];s.add(new Option(v,k))}
    s.value=String(value);s.onchange=()=>fn(s.value);l.append(s);return l;
  }
  function check(title,checked,fn){
    const l=el('label','','excheck'),n=el('input');n.type='checkbox';n.checked=!!checked;n.onchange=()=>fn(n.checked);l.append(n,title);return l;
  }
  function table(cols,rows){
    const wrap=el('div','','exscroll'),t=el('table'),head=t.createTHead().insertRow(),b=t.createTBody();
    cols.forEach(s=>head.append(el('th',s)));
    rows.forEach(row=>{const r=b.insertRow();row.forEach(v=>r.insertCell().append(v??''))});
    wrap.append(t);return wrap;
  }
  const fold=(title,...nodes)=>{const d=el('details');d.append(el('summary',title),...nodes);return d};
  const download=(blob,name)=>{const a=el('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)};
  let p,step=0,groups,runs;
  const specialIndex=s=>s.transfer==null?s.special:String(s.transfer).startsWith('special:')?Number(s.transfer.slice(8)):null;
  const backup=()=>download(new Blob([JSON.stringify(p)],{type:'application/json'}),'لجان الاختبارات - '+p.name+'.json');
  const sleep=n=>new Promise(resolve=>setTimeout(resolve,n));
  function progress(label,n){
    const bar=el('div','','exbar'),fill=el('div');fill.style.width=n+'%';bar.append(fill);
    body.replaceChildren(el('div','▤  '+n+'%','exmotion'),bar,el('h3',label));
  }
  async function home(){
    const keys=store.getKeys?(await store.getKeys()).filter(k=>k.startsWith(prefix)):null;
    const all=await store.get(keys);verify();
    const projects=Object.entries(all).filter(([k])=>k.startsWith(prefix)).map(([,v])=>v);
    const file=el('input');file.type='file';file.accept='.json';file.hidden=true;
    file.onchange=async()=>{try{
      const f=file.files[0];if(!f)return;
      need(f.size<8000000,'الملف كبير جدًا.');
      const x=JSON.parse(await f.text());verify();
      need(x.version===1&&x.scope===scope&&[0,1,2].includes(x.stage)&&Array.isArray(x.students)&&Array.isArray(x.teachers)&&Array.isArray(x.rooms)&&Array.isArray(x.dates)&&x.dates.length<=40&&x.count<=1000&&x.perRoom<=10,'اختر نسخة لجان سليمة تخص المدرسة الحالية.');
      need(x.students.every(s=>x.rooms[s.r]&&typeof s.name==='string')&&x.teachers.every(t=>typeof t.name==='string'&&Array.isArray(t.off)),'بيانات النسخة غير مكتملة.');
      need(!x.specialNames||Array.isArray(x.specialNames)&&x.specialNames.every(v=>typeof v==='string'),'راجع أسماء اللجان الخاصة.');
      need(!x.rollDates||typeof x.rollDates==='object'&&!Array.isArray(x.rollDates),'راجع تواريخ المناداة.');
      need(Array.isArray(x.special)&&Array.isArray(x.places)&&Array.isArray(x.roles)&&x.rooms.every((r,i)=>r.id===i&&(!r.grade||E.grades[x.stage].includes(r.grade)))&&x.teachers.every(t=>Array.isArray(t.links)&&t.links.every(a=>x.rooms[a.r]))&&x.dates.length&&x.dates.every(d=>E.weekday(d.date)<5&&Array.isArray(d.periods)&&d.periods.length<=2&&d.periods.every(a=>a.subjects&&a.start&&a.end)),'بيانات اللجان أو المواعيد غير مكتملة.');
      E.counselors(x);restoreSchedule(x);
      const restored=E.group(x),duty=E.duty(x,restored);
      need(duty.length,'لم تتضمن النسخة جدول اختبارات صالحًا.');
      p=x;p.start=p.dates[0].date;p.id=crypto.randomUUID();groups=restored;runs=duty;dashboard();
    }catch(e){fail(e)}finally{file.value=''}};
    body.replaceChildren(el('h3','كيف ترغب في بدء العمل؟'),box(button('إنشاء خطة جديدة',create,true),button('استرجاع نسخة احتياطية',()=>file.click()),file));
    if(projects.length)body.append(el('h4','الخطط المحفوظة على هذا الجهاز'));
    for(const x of projects)body.append(box(note([x.name,x.year,E.stages[x.stage],x.term].join(' · ')),button('فتح الخطة',()=>{restoreSchedule(x);p=x;groups=E.group(p);runs=E.duty(p,groups);dashboard(true)})));
    body.append(note('تُحفظ الخطط في هذا المتصفح. احتفظ بنسخة احتياطية في مكان آمن لأنها تتضمن أسماء الطلاب والمعلمين.'));
  }
  async function create(){
    progress('جلب بيانات المدرسة والطلاب والمعلمين',5);
    try{
      const db=await E.collect(school,data,scope,ctrl.signal,(a,b)=>progress('قراءة جداول الفصول',20+Math.round(75*a/b)));
      verify();
      p={...db,id:crypto.randomUUID(),version:1,scope,name:'اختبارات نهاية الفصل الدراسي',year:'',term:'الأول',round:'الأول',stage:-1,mix:false,count:1,capacity:30,first:1,special:[],places:[],roles:E.roles.map(()=>''),dates:[],perRoom:1,match:null,allowReserve:false,start:'',length:5,periods:2,time:'07:30',duration:90,break:30};
      step=1;render();
    }catch(e){await home();throw e}
  }
  const titles=['','بيانات الاختبار','الفصول المشمولة','طريقة توزيع الطلاب','اللجان الخاصة','بيانات المسؤولين','مواعيد الاختبارات','جدول الاختبارات','إعفاء المعلمين','ملاحظون إضافيون','أيام عدم التوافر','ضوابط الملاحظة'];
  const times=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  function prepareDays(){
    need(p.start&&E.weekday(p.start)<5,'اختر تاريخ أول اختبار من الأحد إلى الخميس.');
    need(num(p.length,1,40),'حدّد عدد أيام الاختبار من ١ إلى ٤٠.');
    const [h,m]=p.time.split(':').map(Number);
    need(p.time&&Number.isInteger(p.duration)&&p.duration>0&&Number.isInteger(p.break)&&p.break>=0&&h*60+m+p.periods*p.duration+(p.periods-1)*p.break<1440,'راجع وقت البداية والمدة والفاصل بين الفترات.');
    const key=[p.start,p.length,p.periods,p.duration,p.break,p.time].join('/');
    if(p.dayKey===key)return;
    const sameStart=p.start===p.dates[0]?.date;
    const dates=sameStart?p.dates.slice(0,p.length).map(d=>d.date):E.dates(p.start,p.length);
    if(dates.length<p.length)dates.push(...E.dates(dates.at(-1),1+p.length-dates.length).slice(1));
    const sameHours=p.dayKey?.split('/').slice(3).join('/')===[p.duration,p.break,p.time].join('/');
    p.dates=dates.map((date,i)=>({date,periods:Array.from({length:p.periods},(_,j)=>{
      if(sameHours&&p.dates[i]?.periods[j])return p.dates[i].periods[j];
      const at=h*60+m+j*(p.duration+p.break);return {start:times(at),end:times(at+p.duration),subjects:p.dates[i]?.periods[j]?.subjects||{}};
    })}));p.dayKey=key;
  }
  const num=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
  function validate(){
    if(step===1)need(p.stage>=0&&p.school&&p.name&&p.year,'أكمل المرحلة والمدرسة واسم الاختبار والعام الدراسي.');
    if(step===2){
      need(E.selected(p).length,'حدّد الصفوف المطلوبة.');
      need(!p.partial||p.ack,'راجع نقص البيانات وأكّد نطاق الخطة.');
      for(const t of p.teachers)if(!t.manual&&!t.edited)t.courses=E.stageCourses(p,t);
      if(!p.mix)p.count=E.regular(p).length;
    }
    if(step===3)need(num(p.first,1,999999)&&(!p.mix||num(p.count,1,1000)&&num(p.capacity,1,1000)),'راجع عدد اللجان والسعة ورقم الجلوس الأول.');
    if(step===4){
      need(p.special.every(place=>place?.trim()),'أدخل مقر كل لجنة خاصة قبل المتابعة.');
      need(p.special.every((_,i)=>E.selected(p).some(s=>specialIndex(s)===i)),'أضف طلابًا لكل لجنة خاصة أو احذف اللجنة الفارغة.');
      E.group(p);
    }
    if(step===5){
      need(p.roles.slice(0,3).every(Boolean),'أدخل اسم المدير ووكيل الشؤون التعليمية ووكيل شؤون الطلاب.');
      E.counselors(p);
    }
    if(step===6)prepareDays();
    if(step===7){
      const seen=new Set();
      for(const d of p.dates){
        need(d.date&&E.weekday(d.date)<5&&!seen.has(d.date),'اختر أيامًا دراسية مختلفة من الأحد إلى الخميس.');seen.add(d.date);
        let end='';
        for(const a of d.periods){
          need(a.start&&a.end&&a.start>=end&&a.end>a.start,'راجع ترتيب الفترات في '+d.date);end=a.end;
        }
        need(d.periods.some(a=>E.levels(p).some(g=>a.subjects[g])),'أدخل مادة واحدة على الأقل في '+d.date);
      }
      p.dates.sort((a,b)=>a.date.localeCompare(b.date));
      p.start=p.dates[0].date;
      p.dayKey=[p.start,p.length,p.periods,p.duration,p.break,p.time].join('/');
      need(E.levels(p).every(g=>p.dates.some(d=>d.periods.some(a=>a.subjects[g]))),'أضف اختبارًا لكل صف مشمول.');
    }
    if(step===10)need(E.available(p).length,'لا يوجد ملاحظون. أضف ملاحظًا أو راجع الإعفاءات.');
    if(step===11){
      need(p.match!==null&&num(p.perRoom,1,10) ,'حدّد آلية التوزيع وعدد الملاحظين.');
      need(p.teachers.every(t=>t.weeklyLoad==null||num(t.weeklyLoad,0,100)),'راجع الأنصبة الأسبوعية. أدخل عددًا صحيحًا لكل معلم أو اترك النصاب المجهول فارغًا.');
      need(!p.match||p.reviewed,'راجع إسنادات المواد وأكّد مطابقتها قبل الإنشاء.');
    }
  }
  async function generate(){
    progress('تثبيت اللجان وترقيم المقاعد',15);await sleep(180);groups=E.group(p);
    progress('مطابقة جدول الاختبارات مع الملاحظين',48);await sleep(180);runs=E.duty(p,groups);
    progress('فحص التعارضات وتجهيز النماذج',82);await sleep(150);
    need(new Set(groups.flatMap(g=>g.members.map(s=>s.id))).size===E.selected(p).length,'تعارض في توزيع الطلاب.');
    progress('اكتمل إنشاء اللجان',100);await sleep(180);dashboard();
  }
  function gradingTable(){
    const teams=E.grading(p);
    const label=t=>t.name+' ('+(t.weeklyLoad??'؟')+')';
    return table(['المادة','الصف','عدد المعلمين','رئيس اللجنة ونصاب المادة','المصححون','المراجع','معلمو الرصد'],teams.map(team=>[
      team.subject,team.grade+' ال'+E.stages[p.stage],team.teachers.length,team.chair?team.chair.name+(team.chairLoad?' ('+team.chairLoad+')':''):note('لم يكتمل إسناد المادة أو نصابها',true),team.graders.map(label).join('، ')||'—',
      team.reviewer?label(team.reviewer):note(team.reason,true),
      team.teachers.map(t=>t.name).join('، ')||'—'
    ]));
  }
  function scheduleEditor(levels){
    const schedule=el('div','','exschedule');
    schedule.style.setProperty('--grades',levels.length);
    schedule.append(el('p','اختر المادة أو اكتب اسمها، واترك الخانة فارغة إذا لم يكن للصف اختبار.','exschedule-help'));
    levels.forEach((g,i)=>{
      const dl=el('datalist');dl.id='exSub'+i;
      const subs=new Set(p.teachers.flatMap(t=>t.links.filter(a=>p.rooms[a.r].grade===g).map(a=>a.subject)));
      for(const s of subs.size?subs:p.subjects)dl.append(new Option(s,s));
      schedule.append(dl);
    });
    p.dates.forEach((d,index)=>{
      const card=el('div','','exday'),top=el('div','','exday-top');
      const title=el('h4','','exday-title'),day=el('span'),status=el('span','','exday-status');
      title.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7.5 3v4M16.5 3v4M3 10h18M8 14h1m3 0h1m3 0h.1M8 17.5h1m3 0h1"/></svg>';
      title.append(day);title.id='exday-'+index;
      card.setAttribute('role','group');card.setAttribute('aria-labelledby',title.id);
      const updateDay=()=>{day.textContent=E.weekday(d.date)<5?E.days[E.weekday(d.date)]+' · '+ExamPrint.hijri(d.date):'اختر يومًا دراسيًا'};
      const date=field('',d,'date','date',updateDay);
      date.lastChild.setAttribute('aria-label','تاريخ يوم الاختبار '+(index+1));
      date.lastChild.addEventListener('input',updateDay);
      const updateStatus=()=>{
        const count=d.periods.reduce((sum,a)=>sum+levels.filter(g=>a.subjects[g]).length,0);
        status.textContent=!count?'لم تُحدّد المواد بعد':count===1?'اختبار واحد':count===2?'اختباران':count+' اختبارات';
        status.classList.toggle('ready',!!count);
      };
      updateDay();updateStatus();
      top.append(title,date,status);card.append(top);
      d.periods.forEach((a,j)=>{
        const period=el('div','','experiod'),heading=el('strong',j?'الفترة الثانية':'الفترة الأولى','experiod-title');
        heading.id=title.id+'-'+j;
        period.setAttribute('role','group');period.setAttribute('aria-labelledby',heading.id);
        const times=el('div','','extimes'),subjects=el('div','','exsubjects');
        times.append(field('من',a,'start','time'),field('إلى',a,'end','time'));
        levels.forEach((g,i)=>{
          const label=field('الصف '+g,a.subjects,g);
          const input=label.lastChild;
          input.setAttribute('list','exSub'+i);input.placeholder='اختر المادة';
          input.addEventListener('input',updateStatus);
          subjects.append(label);
        });
        period.append(heading,times,subjects);card.append(period);
      });
      schedule.append(card);
    });
    return schedule;
  }
  function extraObservers(){
    const section=el('div','','exstaff'),layout=el('div','','exstaff-layout');
    const entry=el('div','','exstaff-entry'),form=el('div','','exstaff-form'),panel=el('div','','exstaff-list');
    const heading=el('h4','ملاحظ من خارج مدرستي'),title=el('h4','الأسماء المضافة'),count=el('span','','exstaff-count');
    const icon=path=>{
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
      svg.innerHTML='<path stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="'+path+'"/>';
      return svg;
    };
    heading.prepend(icon('M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M19 7v6m-3-3h6'));
    const list=el('ol'),empty=el('div','لم تُضف أي ملاحظ بعد. يمكنك المتابعة دون إضافة.','exstaff-empty');
    const input=el('input'),error=el('div','','exstaff-error');error.role='alert';
    input.type='text';input.maxLength=150;input.placeholder='اسم الملاحظ الإضافي';input.setAttribute('aria-label',input.placeholder);
    function refresh(){
      const teachers=p.teachers.filter(t=>t.manual);
      count.textContent=teachers.length;empty.hidden=!!teachers.length;list.replaceChildren();
      teachers.forEach((t,i)=>{
        const item=el('li'),remove=button('إزالة',()=>{
          p.teachers=p.teachers.filter(other=>other!==t);refresh();
          (list.querySelectorAll('button')[Math.min(i,list.children.length-1)]||input).focus();
        });
        remove.prepend(icon('M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'));
        remove.setAttribute('aria-label','إزالة '+t.name);
        item.append(el('span',i+1),t.name,remove);list.append(item);
      });
    }
    const add=button('إضافة ملاحظ',()=>{
      const name=input.value.trim();
      if(!norm(name)||p.teachers.some(t=>norm(t.name)===norm(name))){
        error.textContent=norm(name)?'هذا الاسم موجود في قائمة الملاحظين أو معلمي المدرسة.':'أدخل اسم الملاحظ.';
        input.focus();return;
      }
      p.teachers.push({id:Math.max(0,...p.teachers.map(t=>t.id))+1,name,off:[],manual:true,links:[],courses:''});
      error.textContent='';input.value='';refresh();list.scrollTop=list.scrollHeight;input.focus();
    },true);
    add.prepend(icon('M12 4v16M4 12h16'));
    input.oninput=()=>error.textContent='';
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();add.click()}};
    form.append(input,add);entry.append(heading,el('p','أضف من سيشارك في الملاحظة ولم يرد اسمه في قائمة المعلمين.'),form,error);
    count.setAttribute('aria-live','polite');title.append(count);panel.append(title,empty,list);
    refresh();layout.append(entry,panel);section.append(layout);return section;
  }
  function numberEditor(rooms,draft){
    const direct=!!draft,places=draft?.places??p.places;
    const order=E.committeeOrder(p,rooms),numbers=rooms.map((_,i)=>i+1);
    const refresh=()=>order.forEach((i,n)=>controls[i].lastChild.value=String(n+1));
    const updateOrder=value=>{
      if(direct){draft.roomOrder=value;return}
      if(p.assignmentOrder||p.rollDates||p.previousRollDates)Object.assign(p,E.renumber(p,value));
      else p.roomOrder=value;
    };
    const controls=rooms.map((_,i)=>select('',numbers,order.indexOf(i)+1,v=>{
      const from=order.indexOf(i),to=Number(v)-1;
      [order[from],order[to]]=[order[to],order[from]];
      updateOrder(order.map(j=>rooms[j][0]));
      refresh();
    }));
    const editor=fold(direct?'تعديل أرقام اللجان ومقارها':'أرقام اللجان العادية ومقارها',
      note('اختر رقم اللجنة لكل فصل. يتبادل الفصلان الرقمين تلقائيًا ويبقى كل فصل في مقرّه.'),
      button('استعادة الترقيم الافتراضي',()=>{
        updateOrder(undefined);
        numbers.forEach((n,i)=>order[i]=n-1);
        refresh();
      }),
      table(['الفصل','رقم اللجنة',direct?'المقر':'المقر (اختياري)'],rooms.map(([id],i)=>{
        const name=E.short(p.rooms[id].name),place=field('',places,i);
        place.lastChild.placeholder=name;
        place.lastChild.setAttribute('aria-label','مقر لجنة '+name);
        controls[i].lastChild.setAttribute('aria-label','رقم لجنة '+name);
        return [name,controls[i],place];
      })));
    return editor;
  }
  function chooseSeatOrder(first){
    const dialog=el('dialog');
    dialog.dir='rtl';
    dialog.style.cssText='border:1px solid #9ccfc7;border-radius:16px;padding:24px;max-width:min(540px,90vw);color:#164645';
    const choice=(title,value,primary=false)=>{
      const b=el('button',title,primary?'primary':'');
      b.type='button';b.onclick=()=>dialog.close(value);return b;
    };
    dialog.append(el('h4','هل تريد إعادة توليد أرقام الجلوس وفق ترتيب اللجان الحالي؟'),
      note('يبدأ الترقيم من '+first+' حسب ترتيب اللجان، ثم اللجان الخاصة. إذا سبق طباعة الكشوف، ستحتاج إلى إعادة طباعتها عند تغيير الأرقام.'),
      box(choice('إعادة التوليد والحفظ','generate',true),choice('حفظ بالأرقام الحالية','keep'),choice('إلغاء','cancel')));
    root.append(dialog);
    return new Promise(resolve=>{
      dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue)};
      dialog.showModal();
    });
  }
  function planEditors(){
    const panel=el('section','','ex-editors');
    panel.append(el('h4','تعديل الخطة مباشرة'));
    body.append(panel);
    const draft={places:[...p.places],special:[...p.special],roomOrder:p.roomOrder,dutySwaps:{...p.dutySwaps}};
    const rooms=E.regular(p);
    const editor=p.mix?fold('تعديل مقار اللجان',grid(...rooms.map((_,i)=>field('اللجنة '+(i+1),draft.places,i)))):numberEditor(rooms,draft);
    if(draft.special.length)editor.append(el('h4','مقار اللجان الخاصة'),grid(...draft.special.map((_,i)=>
      field('اللجنة '+(rooms.length+i+1)+' · '+(p.specialNames?.[i]||'خاصة'),draft.special,i))));
    const currentPlan=()=>({...(p.mix?p:E.renumber(p,draft.roomOrder)),...draft});
    async function persist(next,ask=false){
      need(draft.special.every(place=>place?.trim()),'أدخل مقر كل لجنة خاصة قبل الحفظ.');
      let updated=E.group(next);
      if(ask||updated.some((g,i)=>g.key!==groups[i]?.key)){
        const answer=await chooseSeatOrder(next.first);
        if(!editor.isConnected||!['generate','keep'].includes(answer))return;
        verify();
        if(answer==='generate'){
          next.seatOrder=updated.flatMap(g=>g.members.map(s=>s.id));
          updated=E.group(next);
        }
      }
      const duties=E.duty(next,updated);
      E.checkCalls(E.rollCalls(next,updated,duties));
      await store.set({[prefix+next.id]:next});
      if(!editor.isConnected)return;
      p=next;groups=updated;runs=duties;dashboard(true);
    }
    const commit=()=>button('حفظ تعديلات اللجان والملاحظين',()=>persist(currentPlan()),true);
    editor.append(box(commit(),button('إعادة توليد أرقام الجلوس',()=>persist(currentPlan(),true))));
    panel.append(editor);
    const search=el('input'),hits=el('div');
    search.type='search';search.placeholder='ابحث باسم الطالب أو رقم الجلوس';
    const label=g=>'اللجنة '+g.n+(g.special?' · '+(g.name||'خاصة'):'')+(g.place?' · '+g.place:'');
    const picked=new Map(),filters=box(),destination=box(),count=el('strong');
    let list=[],source='',transfer='';
    function updateSelection(){
      count.textContent='عدد المحددين '+picked.size;
      const origins=new Set(picked.values());
      const choices=list.filter(g=>!origins.has(g.key)).map(g=>[g.key,label(g)+' · '+g.members.length+' طالب']);
      if(!choices.some(([key])=>key===transfer))transfer='';
      destination.replaceChildren(select('النقل إلى',[['','اختر اللجنة'],...choices],transfer,v=>transfer=v));
    }
    function findStudents(){
      const q=norm(search.value);
      const rows=list.filter(g=>!source||source===g.key).flatMap(g=>g.members.filter(s=>
        !q||norm(s.name).includes(q)||norm(s.seat)===q
      ).map(s=>[check(s.name,picked.has(s.id),on=>{
        if(on)picked.set(s.id,g.key);else picked.delete(s.id);
        updateSelection();
      }),E.short(p.rooms[s.r].name),s.seat,label(g)]));
      hits.replaceChildren(rows.length?table(['تحديد الطالب','الفصل','رقم الجلوس','اللجنة الحالية'],rows):note('لا توجد نتائج.'));
    }
    search.oninput=findStudents;
    const transfers=fold('نقل طالب أو أكثر بين اللجان',
      note('حدّد الطلاب ثم اختر لجنة واحدة للنقل. يبقى التحديد أثناء البحث وتغيير اللجنة المعروضة. يحفظ النقل أيضًا تعديلات اللجان والملاحظين الحالية.'),
      filters,hits,box(count,button('مسح التحديد',()=>{picked.clear();updateSelection();findStudents()}),destination,
        button('نقل المحددين وحفظ',async()=>{
          need(picked.size,'حدّد طالبًا واحدًا على الأقل.');
          need(transfer,'اختر لجنة أخرى لنقل الطلاب المحددين.');
          const next=currentPlan();
          next.students=p.students.map(s=>picked.has(s.id)?{...s,transfer}:s);
          await persist(next,true);
        },true)));
    transfers.ontoggle=()=>{
      if(!transfers.open)return;
      list=E.group(currentPlan());
      filters.replaceChildren(select('عرض طلاب',[['','جميع اللجان'],...list.map(g=>[g.key,label(g)])],source,v=>{source=v;findStudents()}),search);
      updateSelection();findStudents();
    };
    if(groups.length>1)panel.append(transfers);
    const saveDraft=()=>persist(currentPlan());
    if(!runs.length)return saveDraft;
    const holder=el('div'),teachers=new Map(p.teachers.map(t=>[t.id,t.name]));
    let index=0;
    function show(){
      const plan=currentPlan();
      const r=E.duty(plan,E.group(plan))[index];
      const assigned=new Map(r.jobs.flatMap(j=>j.staffIds.map(id=>[id,j.n])));
      const choices=r.eligibleIds.map(id=>[id,teachers.get(id)+' · '+(assigned.has(id)?'اللجنة '+assigned.get(id):'احتياط')]);
      const rows=r.jobs.flatMap(j=>j.staffIds.map(id=>[j.n,j.place,teachers.get(id),
        select('',choices,id,v=>{
          const swaps=draft.dutySwaps[r.key]||[];
          draft.dutySwaps[r.key]=[...swaps,[id,Number(v)]];
          show();
        })]));
      holder.replaceChildren(table(['اللجنة','المقر','الملاحظ','تبديل مع'],rows),
        note('الاحتياط بعد التبديل · '+(r.reserve.join('، ')||'—')),
        button('استعادة التوزيع الافتراضي لهذه الفترة',()=>{delete draft.dutySwaps[r.key];show()}),commit());
    }
    const swaps=fold('تبديل الملاحظين',note('اختر ملاحظًا من لجنة أخرى أو من الاحتياط المتاح للملاحظة في الفترة نفسها.'),
      select('اليوم والفترة',runs.map((r,i)=>[i,[E.days[E.weekday(r.date)],ExamPrint.hijri(r.date),'الفترة '+(r.j+1),r.start].join(' · ')]),0,v=>{index=Number(v);show()}),holder);
    swaps.ontoggle=()=>{if(swaps.open)show()};
    panel.append(swaps);
    return saveDraft;
  }
  function render(){
    err.textContent='';const n=step;
    const bar=el('div','','exbar'),fill=el('div');fill.style.width=n/11*100+'%';bar.append(fill);
    body.replaceChildren(el('small','إعداد الخطة  ·  '+n+' من 11'),bar,el('h3',titles[n]));
    const add=(...nodes)=>body.append(...nodes);
    const teachers=E.available(p),list=E.selected(p),levels=E.levels(p);
    if(n===1)add(note(p.students.length+' طالبًا  ·  '+p.rooms.length+' مجموعة  ·  '+p.teachers.filter(t=>!t.manual).length+' معلمًا'),
      grid(select('المرحلة الدراسية',[[-1,'اختر المرحلة'],...E.stages.map((v,i)=>[i,v])],p.stage,v=>{
        if(p.stage!==+v)for(const t of p.teachers)if(!t.manual)t.edited=false;
        p.stage=+v;p.reviewed=false;
        p.rooms.forEach(r=>{r.grade=+v<0?'':E.grade(r.full||r.name,+v)});
      }),field('اسم المدرسة',p,'school'),field('اسم الاختبار',p,'name'),field('العام الدراسي الهجري',p,'year'),select('الفصل الدراسي',['الأول','الثاني','الثالث'],p.term,v=>p.term=v),select('الدور',['الأول','الثاني'],p.round,v=>p.round=v)));
    if(n===2){
      add(note('راجع الصف لكل فصل. اختر «غير مشمول» لاستبعاده من الخطة.'+(p.stage===0?' يبدأ جدول الابتدائي في النموذج المرفق بالصف الثالث.':'')));
      if(p.partial)add(note('تغطية الجلب جزئية. أعد المحاولة أو راجع القوائم المتاحة قبل المتابعة.',true),check('راجعت القوائم وأوافق على العمل بالبيانات المتاحة',p.ack,v=>p.ack=v));
      const counts=new Map();
      for(const s of p.students)counts.set(norm(s.name),(counts.get(norm(s.name))||0)+1);
      const similar=s=>counts.get(norm(s.name))>1;
      const rooms=E.orderedRooms(p.rooms);
      const current=s=>E.short(p.rooms[s.r].name);
      const source=s=>s.unplaced?s.issue||'الفصل غير متحقق في الخطة القديمة':current(s);
      const planRoom=s=>{
        if(!s.unplaced)return current(s);
        const choices=rooms.map(r=>[r.id,r.name==='بلا فصل'?'خارج الخطة':E.short(r.name)]);
        const label=select('',choices,s.r,v=>{
          s.r=+v;p.reviewed=false;p.ack=false;
          if(current(s)==='بلا فصل'){delete s.special;delete s.transfer}
          render();
        });
        label.querySelector('select').setAttribute('aria-label','فصل الخطة للطالب '+s.name+' · '+source(s));
        return label;
      };
      const review=(title,rows,message)=>{
        if(!rows.length)return;
        const details=fold(title+' · '+rows.length,note(message),table(['الطالب','الفصل في مدرستي','الفصل في الخطة'],
          rows.map(s=>[s.name,el('span',source(s),s.unplaced?'exissue':'exroom'),planRoom(s)])));
        details.open=true;add(details);
      };
      const duplicates=p.students.filter(similar).sort((a,b)=>norm(a.name).localeCompare(norm(b.name),'ar')||Number(!!a.unplaced)-Number(!!b.unplaced)||current(a).localeCompare(current(b),'ar',{numeric:true}));
      const sameRoom=duplicates.some((s,i)=>i&&norm(s.name)===norm(duplicates[i-1].name)&&current(s)===current(duplicates[i-1]));
      review('أسماء متشابهة',duplicates,'كل طالب يظهر مع فصله. لا تُضف الطالب غير المسكّن إلا بعد التحقق منه.'+
        (sameRoom?' يوجد تشابه في الاسم والفصل أيضًا. راجع السجلين في مدرستي قبل تخصيص لجنة خاصة.':''));
      review('طلاب يحتاجون مراجعة الفصل',p.students.filter(s=>s.unplaced&&!similar(s)),
        'اختيار الفصل هنا يخص خطة اللجان فقط. اترك الطالب خارج الخطة إذا لم تتأكد من فصله.');
      add(table(['الفصل','الطلاب','الصف',...(p.stage===2?['المسار']:[])],rooms.filter(r=>r.name!=='بلا فصل').map(r=>[E.short(r.name),p.students.filter(s=>s.r===r.id).length,select('',[['','غير مشمول'],...E.grades[p.stage]],r.grade,v=>{r.grade=v;p.reviewed=false}),...(p.stage===2?[field('',r,'track')]:[])])));
      add(fold('عرض أسماء الطلاب',table(['الطالب','الفصل'],p.students.map(s=>[s.name,current(s)==='بلا فصل'?source(s):current(s)]))));
    }
    if(n===3){
      add(note(list.length+' طالبًا في '+new Set(list.map(s=>s.r)).size+' فصلًا'),grid(select('كيف توزّع الطلاب؟',[[0,'كل فصل في لجنة مستقلة'],[1,'خلط الطلاب بين الفصول']],+p.mix,v=>{p.mix=!!+v;p.places=[];render()}),field('أول رقم جلوس',p,'first','number')));
      if(p.mix)add(grid(field('عدد اللجان العادية',p,'count','number'),field('الحد الأعلى للطلاب في كل لجنة',p,'capacity','number')),note('تُفحص السعة بعد نقل طلاب اللجان الخاصة.'));
      else add(note('يُحدّد عدد الطلاب في كل لجنة حسب عدد طلاب الفصل.'));
    }
    if(n===4){
      const rooms=E.regular(p),base=rooms.length;
      if(p.mix)add(fold('مقار اللجان العادية',grid(...rooms.map((_,i)=>field('اللجنة '+(i+1),p.places,i)))));
      else add(numberEditor(rooms));
      p.specialNames??=p.special.map(()=>'');
      add(note('هل تحتاج إلى لجان خاصة؟ عند إضافة الطالب ينتقل من لجنته الأصلية. يمكنك المتابعة دون إضافة.'),button('＋ إضافة لجنة خاصة',()=>{p.special.push('');p.specialNames.push('');render()}));
      p.special.forEach((place,i)=>{
        const number=base+i+1,assigned=list.filter(s=>specialIndex(s)===i),search=el('input'),hits=el('div');
        search.placeholder='ابحث باسم الطالب';search.type='search';
        search.oninput=()=>{hits.replaceChildren();if(!norm(search.value))return;
          const found=list.filter(s=>norm(s.name).includes(norm(search.value)));
          if(!found.length)hits.append('لا توجد نتائج.');
          found.slice(0,30).forEach(s=>hits.append(box(s.name+' · '+E.short(p.rooms[s.r].name),specialIndex(s)!=null?'مضاف في اللجنة '+(base+specialIndex(s)+1):button('إضافة للجنة '+number,()=>{delete s.transfer;s.special=i;render()},true))));
        };
        add(el('h4','اللجنة '+number+' · '+assigned.length+' طلاب'),box(field('اسم اللجنة الخاصة',p.specialNames,i),field('مقر اللجنة الخاصة',p.special,i),button('حذف اللجنة',()=>{
          p.special.splice(i,1);p.specialNames.splice(i,1);p.students.forEach(s=>{
            const target=specialIndex(s);
            if(s.transfer&&target===i)delete s.transfer;
            else if(s.transfer&&target>i)s.transfer='special:'+(target-1);
            if(s.special===i)delete s.special;else if(s.special>i)s.special--;
          });render();
        })),search,hits,...assigned.map(s=>box(s.name+' · '+E.short(p.rooms[s.r].name),button('إزالة',()=>{delete s.special;delete s.transfer;render()}))));
      });
    }
    if(n===5){
      const choices=el('datalist');choices.id='exTeachers';p.teachers.forEach(t=>choices.append(new Option(t.name,t.name)));
      const fields=E.roles.map((name,i)=>{const l=field(name,p.roles,i);l.lastChild.setAttribute('list',choices.id);return l});
      const section=el('div','','excounselors'),names=grid(),printing=el('div');
      const extra=p.extraCounselors??=[];
      function updateChoice(){
        const options=[p.roles[4],...extra].map((name,i)=>[i,name]).filter(([,name])=>name);
        printing.replaceChildren();
        if(!options.some(([i])=>i===p.counselorIndex)&&p.counselorIndex!=='all')p.counselorIndex=options[0]?.[0]??0;
        if(options.length<2){p.counselorIndex=options[0]?.[0]??0;return}
        printing.append(select('المقرّر في نموذج لجنة التحصيل الدراسي',[...options,['all','إظهار جميع الأسماء في الخانة نفسها']],p.counselorIndex,v=>p.counselorIndex=v==='all'?v:+v));
      }
      function showNames(){
        names.replaceChildren();
        for(let i=0;i<=extra.length;i++){
          const label=i?field('الموجه الطلابي '+(i+1),extra,i-1):field(E.roles[4],p.roles,4);
          const input=label.lastChild;
          input.setAttribute('list',choices.id);
          input.addEventListener('input',updateChoice);
          if(!extra.length){names.append(label);continue}
          const remove=button('إزالة',()=>{
            if(i===0)p.roles[4]=extra.shift();
            else extra.splice(i-1,1);
            if(p.counselorIndex!=='all'){
              if(p.counselorIndex===i)p.counselorIndex=0;
              else if(p.counselorIndex>i)p.counselorIndex--;
            }
            showNames();
          });
          remove.setAttribute('aria-label','إزالة الموجه الطلابي '+(i+1));
          names.append(box(label,remove));
        }
        updateChoice();
      }
      section.append(box(el('h4','الموجهون الطلابيون'),button('＋ إضافة موجه طلابي',()=>{
        extra.push('');showNames();names.querySelectorAll('input')[extra.length].focus();
      })),names,printing);
      showNames();
      add(note('أدخل أسماء المسؤولين كما ستظهر في النماذج. اترك التكليف غير المعتمد فارغًا.'),choices,grid(...fields.slice(0,4),fields[5]),section,fold('أعضاء اللجان والرصد والتصحيح',grid(...fields.slice(6,11),...fields.slice(14,20)),note('يُترك قرار تشكيل لجنة الإشراف والملاحظة (نموذج ٣) للتعبئة اليدوية. يُحدَّد أعضاء كل تخصص تلقائيًا من معلمي المادة في المرحلة. راجع التوزيع في الخطوة الأخيرة.'),grid(...fields.slice(24))));
    }
    if(n===6)add(grid(field('تاريخ أول اختبار',p,'start','date'),field('عدد أيام الاختبار',p,'length','number'),select('الفترات في اليوم',[1,2],p.periods,v=>p.periods=+v),field('بداية الاختبار',p,'time','time'),field('مدة الفترة بالدقائق',p,'duration','number'),field('الفاصل بالدقائق',p,'break','number')),note('يُتجاوز الجمعة والسبت. يمكنك تعديل التواريخ والأوقات في الخطوة التالية.'));
    if(n===7)add(scheduleEditor(levels));
    if(n===8)add(note('حدّد المعلمين المعفيين من الملاحظة والاحتياط.'),grid(...p.teachers.filter(t=>!t.manual).map(t=>check(t.name,t.exempt,v=>t.exempt=v))));
    if(n===9)add(extraObservers());
    if(n===10)add(note('ضع علامة على الأيام التي لا ترغب بتكليف الملاحظ فيها، بما فيها الاحتياط.'),table(['الملاحظ',...p.dates.map(d=>E.days[E.weekday(d.date)]+' '+d.date.slice(5))],teachers.map(t=>[t.name,...p.dates.map(d=>check('',t.off.includes(d.date),v=>{t.off=t.off.filter(k=>k!==d.date);if(v)t.off.push(d.date)}))])));
    if(n===11){
      add(grid(field('الملاحظون لكل لجنة',p,'perRoom','number'),note('يشمل الاحتياط جميع المتاحين غير المكلفين بالملاحظة في الفترة نفسها.')),select('كيف يُوزع الملاحظون؟',[['','اختر آلية التوزيع'],['0','التوزيع دون استبعاد معلمي المواد حسب جدول الاختبارات'],['1','استبعاد معلم المادة من الملاحظة يوم اختبارها في المرحلة']],p.match===null?'':+p.match,v=>{p.match=v===''?null:!!+v;render()}));
      if(p.match)add(check('إدراج معلمي المادة في الاحتياط فقط يوم اختبارها',p.allowReserve,v=>p.allowReserve=v),
        note('عند التفعيل يُكلّف معلمو المادة بالاحتياط في كل فترة متاحة. عند إلغاء التفعيل لا يُكلّفون بالملاحظة أو الاحتياط طوال يوم اختبار مادتهم.'));
      const preview=el('div');
      const refresh=()=>preview.replaceChildren(gradingTable());
      const staff=p.teachers.filter(t=>!t.manual||p.match);
      refresh();
      add(el('h4','لجان التصحيح والمراجعة والرصد'),
        note('لكل مادة وصف لجنة مستقلة من معلمي المادة في ذلك الصف. يراجع صاحب أقل نصاب أسبوعي، وعند التساوي تُوزّع المراجعات بينهم. رئيس اللجنة هو الأعلى نصابًا في المادة لهذا الصف. الرقم بجانب المصحح والمراجع هو النصاب الأسبوعي.'),
        preview);
      if(p.missing||p.partial)add(loadDetails());
      const assignments=fold('مراجعة المواد والأنصبة الأسبوعية',note('افصل بين مواد المعلم بفاصلة عربية. إضافة مادة هنا لا تسندها إلى صف جديد. تتطلب عضوية اللجنة إسناد المادة في جدول الصف. يشمل النصاب مجموع حصص المعلم في المدرسة.'),
        table(['المعلم','مواد المرحلة الدراسية','النصاب الأسبوعي'],staff.map(t=>[
          t.name,field('',t,'courses','text',()=>{t.edited=true;refresh()}),
          t.manual?'ملاحظ إضافي':field('',t,'weeklyLoad','number',refresh)
        ])));
      assignments.open=!!p.match||E.grading(p).some(team=>team.reason);
      add(assignments);
      if(p.match)add(check('راجعت مواد المعلمين وأسماء الاختبارات',p.reviewed,v=>p.reviewed=v));
    }
    const nav=box(button(n===1?'رجوع للبداية':'السابق',async()=>{if(n===1)await home();else{step--;render()}}),button(n===11?'إنشاء لجان الاختبارات':'التالي',async()=>{
      validate();if(n===11){try{await generate()}catch(e){render();throw e}}else{step++;render()}
    },true));nav.classList.add('exnav');add(nav);root.closest('dialog')?.scrollTo(0,0);
  }
  function loadDetails(){
    const rows=Array.isArray(p.loadIssues)?p.loadIssues.filter(r=>Array.isArray(r)&&r.length===3&&r.every(v=>typeof v==='string')):[];
    const details=[...rows];
    for(const t of p.teachers.filter(t=>!t.manual)){
      if(t.weeklyLoad==null)details.push([t.name,'النصاب الأسبوعي','لا يوجد عدد حصص مؤكد']);
      for(const a of t.links)if(!a.slots?.length)details.push([t.name, E.short(p.rooms[a.r].name)+' · '+a.subject,'عدد الحصص غير متوفر']);
    }
    if(!rows.length&&p.missing)details.push(['غير محدد','جداول الفصول','لم تُحفظ تفاصيل النقص. استخدم استكمال الإسنادات من مدرستي.']);
    if(p.partial)details.push(['غير محدد','قوائم المدرسة','الجلب جزئي. قد يشمل النقص بيانات الطلاب أو الفصول.']);
    return fold('عرض تفاصيل النقص في البيانات ('+details.length+')',table(['المعلم','الموضع','ما ينقص'],details));
  }
  function restoreSchedule(x){
    const dates=new Set();
    for(const d of x.dates){
      need(/^\d{4}-\d{2}-\d{2}$/.test(d.date)&&E.weekday(d.date)<5&&E.dates(d.date,1)[0]===d.date&&!dates.has(d.date),'تاريخ اختبار غير صالح أو مكرر في الخطة المحفوظة.');
      dates.add(d.date);
    }
    x.dates.sort((a,b)=>a.date.localeCompare(b.date));
    x.start=x.dates[0].date;
    // Restore the timetable first. Never silently reuse old call-sheet overrides.
    if(x.rollDates&&Object.keys(x.rollDates).length){
      x.previousRollDates=x.rollDates;
      x.rollDates={};
    }
  }
  function dashboard(stored=false,state){
    const jobs=runs.flatMap(r=>r.jobs),missing=jobs.flatMap(j=>j.names).filter(x=>!x).length;
    const saved=el('span',stored?'✓ خطة محفوظة على هذا الجهاز.':'لم تُحفظ التغييرات بعد.');
    body.replaceChildren(el('h3',p.name+' · '+p.school),note(groups.length+' لجنة  ·  '+E.selected(p).length+' طالبًا  ·  '+p.dates.length+' أيام  ·  '+jobs.length+' تكليف لجنة'),
      box(button('حفظ على الجهاز',()=>saveDraft(),true),button('تنزيل نسخة احتياطية',backup),button('تعديل الإجابات',()=>{step=1;p.reviewed=false;render()}),button('الخطط المحفوظة',home),saved),
      note('نوصي بحفظ الخطة وتنزيل نسخة احتياطية بعد أي تعديل.'));
    const saveDraft=planEditors();
    if(missing)body.append(note('التوزيع غير مكتمل. شواغر الملاحظة '+missing+'. راجع الإعفاءات أو أضف ملاحظين قبل الاعتماد.',true));
    if(E.grading(p).some(team=>team.reason||!team.chair))body.append(note('تحتاج بعض المواد إلى استكمال إسناد الرئاسة أو المراجعة. راجع لجان التصحيح والرصد.',true));
    if(p.missing||p.partial)body.append(loadDetails());
    const totals=E.dutyTotals(p,runs);
    const questions=E.questionAssignments(p);
    const declarations=E.courseDeclarations(p);
    const noCourses=p.teachers.filter(t=>!t.manual&&!declarations.some(d=>d.id===t.id));
    {
      const plan=p,info=note('إذا نقص اسم في خطة محفوظة، استكمل إسناد المواد من جداول الفصول. الإعفاء من الملاحظة لا يستبعد المعلم من التصحيح.');
      body.append(info,button('استكمال معلمي المواد والأنصبة من مدرستي',async()=>{
        info.textContent='جارٍ قراءة جداول المدرسة…';
        const db=await E.collect(school,data,scope,ctrl.signal,(n,max)=>info.textContent='قراءة الجداول '+n+' من '+max);
        verify();if(plan!==p||!info.isConnected)return;
        need(!db.partial,'لم تكتمل بيانات المدرسة. أعد المحاولة.');
        E.restoreLoads(p,db);p.loadIssues=db.loadIssues;p.missing=db.missing;
        runs=E.duty(p,groups);dashboard();
      }));
    }
    if(questions.uncovered.length)body.append(note('اختبارات بلا مُعدّ أسئلة بعد تطبيق شرط التكليف الواحد · '+questions.uncovered.map(a=>a.subject+' للصف '+a.grade).join('، '),true));
    const spread=totals.length?totals[0].total-totals.at(-1).total:0;
    const dateText=date=>{const b=el('bdi',ExamPrint.hijri(date)+' · '+date);b.dir='rtl';return b};
    body.append(box(note('تواريخ النماذج من جدول الاختبارات  ·  '+ExamPrint.hijri(p.dates[0].date)+' حتى '+ExamPrint.hijri(p.dates.at(-1).date)),
      button('مراجعة تواريخ الاختبارات وتعديلها',()=>{step=7;p.reviewed=false;render()})));
    if(p.previousRollDates&&Object.keys(p.previousRollDates).length)body.append(box(note('اعتمدنا تواريخ جدول الاختبارات. توجد تعديلات سابقة على تواريخ المناداة لم تُطبّق.'),
      button('استعادة تواريخ المناداة المعدلة',()=>{
        const rollDates={...p.previousRollDates,...p.rollDates};
        E.checkCalls(E.rollCalls({...p,rollDates},groups,runs));
        p.rollDates=rollDates;delete p.previousRollDates;dashboard();
      })));
    body.append(fold('اللجان والطلاب',...groups.map(g=>fold('اللجنة '+g.n+(g.special?' · '+(g.name||'خاصة')+' · المقر '+(g.place||'غير محدد'):'')+' · '+g.members.length+' طالبًا',table(['الطالب','الفصل','رقم الجلوس'],g.members.map(s=>[s.name,E.short(p.rooms[s.r].name),s.seat]))))),
      fold('جدول الاختبارات',table(['التاريخ','الفترة','الوقت',...E.levels(p)],runs.map(r=>[dateText(r.date),r.j+1,'من '+r.start+' إلى '+r.end,...E.levels(p).map(g=>r.subjects[g]||'—')]))),
      fold('تكليفات إعداد الأسئلة · '+questions.tasks.length,
        note('تكليف واحد لكل معلم في المادة والصف الأعلى نصابًا، بجمع حصص جميع شعب الصف المشمولة.'),
        ...(questions.unresolved.length?[note('لم تتوفر تفاصيل النصاب لاختيار تكليف واحد · '+questions.unresolved.join('، '),true)]:[]),
        table(['المعلم','المادة','الصف','الحصص الأسبوعية'],questions.tasks.map(a=>[a.name,a.subject,a.grade,a.load??'غير محدد']))),
      fold('لجان التصحيح والمراجعة والرصد',note('المراجع هو الأقل نصابًا أسبوعيًا بين معلمي المادة في الصف، والرئيس هو الأعلى نصابًا في تدريسها لهذا الصف.'),gradingTable()),
      fold('إقرارات إنهاء المقررات · '+declarations.length+' معلمًا',
        note('يعرض النموذج ١٧ جميع مواد الجدول المدرسي لكل معلم، بما فيها المواد التي لا اختبار لها.'),
        ...(noCourses.length?[note('لم تظهر مقررات دراسية لهؤلاء المعلمين بعد استبعاد حصص النشاط · '+noCourses.map(t=>t.name).join('، '),true)]:[]),
        table(['المعلم','المادة','الصف / المستوى',...(p.stage===2?['المسار']:[])],declarations.flatMap(t=>t.rows.map(a=>[t.name,a.subject,a.grade,...(p.stage===2?[a.track||'—']:[])])))),
      fold('توازن التكليفات · الفارق بين أعلى وأقل مجموع '+spread,
        note('تُحسب كل فترة ملاحظة أو احتياط تكليفًا واحدًا. يشمل الجدول المعلمين غير المعفيين، وقد يختلف المجموع حسب التفرغ وأيام اختبارات المواد.'),
        table(['المعلم','الملاحظة','الاحتياط','المجموع'],totals.map(t=>[t.name,t.main,t.reserve,t.total]))),
      fold('الملاحظون',...runs.map(r=>fold([E.days[E.weekday(r.date)],ExamPrint.hijri(r.date),'الفترة '+(r.j+1),r.start+' – '+r.end,r.jobs.length+' لجنة'].join(' · '),table(['اللجنة','المقر','الصف والمادة','الملاحظون'],r.jobs.map(j=>['اللجنة '+j.n,j.place,j.grades.map(g=>g+' · '+r.subjects[g]).join('، '),j.names.map(n=>n||'شاغر').join('، ')]))))),
      fold('الاحتياط · أوراق مستقلة',table(['التاريخ','الفترة','الأسماء'],runs.map(r=>[dateText(r.date),r.j+1,r.reserve.map(v=>v||'شاغر').join('، ')||'—']))));
    const preview=el('span');
    const showDelivery=()=>{preview.textContent=p.recordsDate?ExamPrint.hijri(p.recordsDate):'اتركه فارغًا لتعبئة يوم التسليم يدويًا.'};
    const delivery=field('تاريخ تسليم سجلات التقويم · نموذج ١٨ (اختياري)',p,'recordsDate','date',()=>{
      showDelivery();saved.textContent='لم تُحفظ التغييرات بعد.';
    });
    showDelivery();body.append(box(delivery,preview));
    const calls=E.rollCalls(p,groups,runs);
    const holder=el('div'),filters=box(),result=el('div');
    let chosen=groups[0]?.n;
    function showCalls(){
      const rows=calls.filter(c=>c.g.n===chosen).map(c=>{
        const input=el('input'),current=el('span');
        input.type='date';input.setAttribute('aria-label','تاريخ كشف '+c.subject+' '+c.grade);
        function sync(){
          input.value=c.date;
          current.textContent=E.days[E.weekday(c.date)]+' · '+ExamPrint.hijri(c.date);
        }
        function apply(date){
          const old=c.date;
          try{
            verify();
            need(date&&E.weekday(date)<5,'اختر تاريخًا من الأحد إلى الخميس.');
            c.date=date;E.checkCalls(calls);
            p.rollDates??={};
            if(date===c.run.date)delete p.rollDates[c.id];else p.rollDates[c.id]=date;
            saved.textContent='لم تُحفظ التغييرات بعد.';
            result.replaceChildren(note('✓ حُدّث تاريخ المناداة فقط. احفظ الخطة للاحتفاظ بالتعديل.'));
          }catch(e){c.date=old;result.replaceChildren(note(e.message,true))}
          sync();
        }
        sync();input.onchange=()=>apply(input.value);
        return [c.grade,c.subject,c.run.j+1,dateText(c.run.date),box(input,current,button('تاريخ الجدول',()=>apply(c.run.date)))];
      });
      holder.replaceChildren(table(['الصف','المادة','الفترة','موعد الاختبار','تاريخ المناداة'],rows));
    }
    filters.append(select('اللجنة',groups.map(g=>[g.n,'اللجنة '+g.n+(g.name?' · '+g.name:'')]),chosen,v=>{chosen=Number(v);showCalls()}));
    showCalls();
    body.append(fold('تعديل تواريخ كشوف المناداة',note('تتبع الكشوف جدول الاختبارات تلقائيًا. ينطبق التعديل على كشف اللجنة المحددة والنموذج ٣٨ فقط، ويظل جدول الاختبارات والملاحظون كما هم.'),filters,result,holder));
    function updateDates(dates,nextState){
      verify();
      const updated=p.dates.map((d,i)=>({...d,date:dates[i]}));
      const fresh=E.duty({...p,dates:updated},groups);
      if(p.dates.some((d,i)=>d.date!==dates[i])){
        if(Object.keys(p.rollDates||{}).length)p.previousRollDates={...p.previousRollDates,...p.rollDates};
        p.rollDates={};
      }
      p.dates=updated;p.start=dates[0];p.length=dates.length;
      p.dayKey=[p.start,p.length,p.periods,p.duration,p.break,p.time].join('/');
      runs=fresh;dashboard(false,nextState);
    }
    ExamPrint.mount({body,p,groups,runs,el,button,box,select,note,download,verify,updateDates,state});
    if(!state)root.closest('dialog')?.scrollTo(0,0);
  }
  await home().catch(fail);
};
