
// Print settings scoped to the school and Noor insights reports.
globalThis.TaqareeriInsightPrint = (() => {
  const node=(tag,text)=>{
    const n=document.createElement(tag);
    if(text)n.textContent=text;
    return n;
  };
  function options(parent,existing){
    const wrapper=node('div');
    wrapper.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:10px 14px;border:1px solid #cfe2dd;border-radius:10px;background:#fff;margin:10px 0;color:#153f40;font-size:14px';
    const field=(text,type,items)=>{
      const label=node('label');
      label.style.cssText='display:flex;gap:6px;align-items:center;font:inherit;white-space:nowrap';
      const input=node(items?'select':'input');
      if(items) for(const [value,name] of items)input.append(new Option(name,value));
      else input.type=type;
      if(type==='checkbox')label.append(input,text);
      else label.append(text,input);
      wrapper.append(label);
      return input;
    };
    let school,logo,date,direction,enabled;
    if(!existing){
      direction=field('اتجاه الطباعة',null,[['landscape','أفقي'],['portrait','عمودي']]);
      school=field('اسم المدرسة','text');
      school.placeholder='اكتب اسم المدرسة';
      school.style.width='min(260px,42vw)';
      school.maxLength=160;
      enabled=field('إظهار اسم المدرسة','checkbox');
      logo=field('شعار وزارة التعليم','checkbox');
      date=field('تاريخ الطباعة','checkbox');
      enabled.checked=logo.checked=date.checked=true;
    }
    const size=field('حجم الخط',null,[['9.5','عادي'],['8.5','صغير'],['11','كبير']]);
    const density=field('تباعد الصفوف',null,[['auto','تلقائي'],['tight','متقارب'],['normal','مريح']]);
    const style=field('التنسيق',null,[['color','ملوّن'],['mono','أبيض وأسود']]);
    const signature=field('توقيع مدير المدرسة','checkbox');
    const more=node('details');
    more.style.flexBasis='100%';
    const summary=node('summary','بيانات الترويسة والتوقيع');
    summary.style.cursor='pointer';
    const group=node('div');
    group.style.cssText='display:flex;flex-wrap:wrap;gap:12px;margin-top:10px';
    more.append(summary,group);
    const inputs=['الإدارة التعليمية','مكتب التعليم','الفصل الدراسي','العام الدراسي','اسم المدير'].map(text=>{
      const input=field(text,'text');
      input.style.width='155px';
      input.maxLength=120;
      group.append(input.parentNode);
      return input;
    });
    wrapper.append(more);
    parent.append(wrapper);
    let edited=false;
    school?.addEventListener('input',()=>{edited=true;});
    return {
      auto(value){if(school&&!edited)school.value=value||'';},
      element:wrapper,
      read(){
        const base=existing?existing():{school:enabled.checked?school.value.trim():'',logo:logo.checked,date:date.checked,direction:direction.value};
        return {...base,fields:inputs.map(i=>i.value.trim()),signature:signature.checked,density:density.value,size:size.value,mono:style.value==='mono'};
      }
    };
  }
  function header(o,noor=false){
    const [dept,office,term,year]=o.fields;
    const box=node('header');
    box.className='ins-brand';
    const column=lines=>{
      const col=node('div');
      for(const line of lines.filter(Boolean))col.append(node('div',line));
      box.append(col);
      return col;
    };
    column(['المملكة العربية السعودية','وزارة التعليم',dept,office,o.school]);
    const middle=column([]);
    if(o.logo){
      const img=node('img');
      img.alt='شعار وزارة التعليم';
      if(noor)img.dataset.ministryLogo='';
      else img.src=chrome.runtime.getURL('icons/ministry-of-education.png');
      middle.append(img);
    }
    const date=new Intl.DateTimeFormat('ar-SA',{dateStyle:'long',timeZone:'Asia/Riyadh'}).format(new Date());
    column([o.date?'تاريخ الطباعة '+date:'',term,year]);
    return box;
  }
  function sign(o){
    const footer=node('div');
    footer.className='ins-sign';
    if(o.signature)footer.append(node('strong','مدير المدرسة'),node('div',o.fields[4]||'……………………………'));
    return footer;
  }
  function css(o){
    const tight=o.density==='tight'||(o.density==='auto'&&o.direction==='landscape'&&o.weekly);
    return '@page{size:A4 '+o.direction+';margin:9mm}body{font-size:'+o.size+'pt;--ink:'+(o.mono?'#222':'#114c4b')+';--stripe:'+(o.mono?'#fff':'#f0f8f6')+';--line:'+(o.mono?'#666':'#a4c1bc')+'}' + `
      body{direction:rtl;print-color-adjust:exact;color:#172e33}
      .admin-results{overflow:visible!important;max-height:none!important}
      .ins-brand{display:grid;grid-template-columns:1fr 27mm 1fr;align-items:center;border-bottom:1.5pt solid var(--ink);padding-bottom:5pt;color:var(--ink);text-align:center;font-weight:600;line-height:1.4;break-inside:avoid;break-after:avoid}
      .ins-brand img{display:block;margin:auto;width:24mm;height:17mm;object-fit:contain}
      h1,h2,p{text-align:center;break-after:avoid}
      h1{font-size:15pt;margin:6pt 0;color:var(--ink)}
      p{font-size:.95em;line-height:1.55;margin:4pt 0 7pt}
      .ins-sign:not(:empty){width:48mm;text-align:center;margin:6mm auto 0 0;line-height:2;break-inside:avoid;break-before:avoid}
      table{width:100%;min-width:0;table-layout:fixed;border-collapse:collapse}
      thead{display:table-header-group}
      th,td,thead th{padding:3.5pt 3pt;font-size:1em;line-height:1.4;vertical-align:middle;text-align:center;border:.6pt solid var(--line);white-space:normal;overflow-wrap:anywhere;position:static}
      thead th{background:var(--ink);color:white;font-weight:bold}
      tbody tr:nth-child(even)>td{background:var(--stripe)}
      tr{break-inside:avoid}
      .ins-week td:first-child,.ins-names td:first-child{text-align:right;font-weight:600}
      .ins-week td:not(:first-child){white-space:nowrap;direction:ltr}
      .ins-week td:nth-child(4),.ins-week td:nth-child(7){font-weight:bold;color:var(--ink)}
      h3{text-align:center;break-after:avoid}section td{height:13mm}section table{margin-bottom:6mm}
      .ins-cert{break-inside:avoid;border:4pt double var(--ink);padding:9mm;text-align:center}
      section+section{break-before:page}
      .ins-cert h1{font-size:22pt;margin:10mm 0}
      .ins-cert h2{font-size:19pt;color:var(--ink)}
    `+(tight?'tbody td{padding:1.2pt 3pt;line-height:1.22}.ins-sign:not(:empty){margin-top:3mm;line-height:1.6}':'')
      +(o.mono?'body,.admin-results *{color:black!important}thead th,.admin-results div{background:white!important}.ins-brand img{filter:grayscale(1)}':'');
  }
  const widths={weeklyAudit:[27,9,11,11,9,10,11,12],elements:[15,12,6,9,11,15,16,16],
    match:[22,17,12,12,10,27],duty:[8,10,15,22,11,22,12],feedback:[13,19,10,12,33,13],
    ready:[24,13,13,12,38],individual:[44,56]};
  function format(table,mode){
    const values=widths[mode];
    if(!values||!table)return;
    table.classList.add(mode==='weeklyAudit'?'ins-week':['elements','match','duty'].includes(mode)?'ins-names':'ins-grid');
    for(const row of table.rows)for(const cell of row.cells){
      cell.style.verticalAlign='middle';
      cell.style.textAlign=cell.cellIndex===0&&table.matches('.ins-names,.ins-week')?'right':'center';
    }
    const group=node('colgroup');
    for(const w of values){const col=node('col');col.style.width=w+'%';group.append(col);}
    table.prepend(group);
  }
  const awardStyle=`
    .ins-cert{--jade:#094e4d;--gold:#ab792c;box-sizing:border-box;position:relative;display:flex;flex-direction:column;align-items:stretch;justify-content:space-between;gap:12px;width:100%;max-width:1050px;min-height:560px;padding:38px 6%;margin:22px auto;background:#fffefa;border:5px solid var(--jade);color:var(--jade);text-align:center;font:16px/1.45 Dubai,Arial,sans-serif;break-inside:avoid;print-color-adjust:exact}
    .ins-cert:before,.ins-cert:after{content:"";position:absolute;inset:8px;border:1px solid var(--gold);pointer-events:none}
    .ins-cert:after{inset:13px;border:1px solid var(--gold);border-radius:34px}
    .ins-cert .ins-brand{display:grid;grid-template-columns:1fr 24mm 1fr;align-items:center;color:inherit;font-size:.88em;font-weight:600;line-height:1.4;padding:0;border:0}
    .ins-cert .ins-brand img{width:22mm;height:16mm;object-fit:contain;margin:auto}
    .ins-cert .award-body{display:grid;justify-items:center;align-content:center;gap:.55em;flex:1}
    .ins-cert .award-body>*{margin:0;text-align:center;line-height:1.45;color:inherit}
    .ins-cert .award-body h2{font:bold 2.55em/1.35 "Traditional Arabic","Times New Roman",serif}
    .ins-cert .award-body h1{font:bold 2.15em/1.5 Dubai,Arial,sans-serif;overflow-wrap:anywhere}
    .ins-cert .award-body p{font-size:1.22em}
    .ins-cert .award-body small{font-size:1em;font-weight:bold}
    .ins-cert .award-body i{display:flex;align-items:center;gap:12px;color:var(--gold);font:normal 1.3em/1 serif}
    .ins-cert i:before,.ins-cert i:after{content:"";width:6em;border-top:1px solid}
    .ins-cert .ins-sign:not(:empty){align-self:center;min-width:50mm;text-align:center;margin:0;line-height:1.45;font-size:1em;color:inherit;break-inside:avoid}
    .ins-cert .ins-sign div{margin:9mm 0 0;border-top:1px solid var(--gold);padding-top:3px}
    .ins-cert .ins-sign:empty{display:none}
  `;
  function award([student,room,score],o){
    const card=node('section'),body=node('div');
    card.className='ins-cert';
    body.className='award-body';
    const details=node('small',[room,'نسبة التفاعل '+score].filter(Boolean).join('   •   '));
    body.append(node('h2','شهادة تميّز'),node('i','✦'),node('p','تمنح إدارة المدرسة هذه الشهادة إلى'),node('h1',student),
      node('p','تقديرًا للتميّز في التفاعل الدراسي على منصة مدرستي، مع أطيب الأمنيات بدوام التوفيق والنجاح.'),details);
    card.append(header(o),body,sign(o));
    return card;
  }
  function awardPrint(o){
    const portrait=o.direction==='portrait';
    return awardStyle+`
      .admin-results:has(.ins-cert){display:block!important;padding:0!important;margin:0!important;border:0!important}
      section.ins-cert{max-width:none;min-height:${portrait?278:191}mm;margin:0 auto;padding:${portrait?16:10}mm 12mm;font-size:${o.size}pt;gap:2mm;${o.mono?'--jade:#111;--gold:#555;background:white':''}}
      .ins-cert .award-body{gap:${portrait?5:2}mm}
      .ins-cert+.ins-cert{break-before:page}
    `;
  }
  function print(ui,title,source,mode,settings,paginate){
    const o=settings.read(),content=source.cloneNode(true);
    o.weekly=mode==='weeklyAudit';
    if(mode==='duty'){
      for(const page of content.querySelectorAll('section')){page.prepend(header(o),node('h1',title));page.append(sign(o));}
    }else if(mode==='awards'){
      content.querySelector(':scope > p')?.remove();
      content.querySelector('style')?.remove();
      for(const card of content.querySelectorAll('section')){
        card.removeAttribute('style');
        card.className='ins-cert';
        card.firstElementChild.replaceWith(header(o));card.lastElementChild.replaceWith(sign(o));
      }
    }else content.append(sign(o));
    ui.pdf(title,content,'',css(o)+(mode==='awards'?awardPrint(o):''),copy=>{
      const doc=copy.ownerDocument;
      const heading=doc.querySelector('h1');
      if(mode==='awards'||mode==='duty')heading.remove();
      else heading.before(header(o));
      const ready=Promise.all([...doc.images].map(img=>img.decode()));
      return typeof paginate==='function'?ready.then(()=>doc.fonts.ready).then(()=>paginate(copy,o)):ready;
    });
  }
  return {award,awardStyle,options,css,header,sign,format,print};
})();
