globalThis.TaqareeriNoorServices = ({ element, button, card, clean, key, dialog, notify, results }) => {
  class NoorActionRequired extends Error {}
  const catalog = {
    assignments: ['إسناد المواد للمعلمين','المواد المسندة للمعلمين','نصاب المعلمين'],
    timetable: ['الجدول المدرسي','جدول الحصص الأسبوعي','جدول الحصص'],
    students: ['كشف الطلاب', 'كشف بأسماء الطلاب'],
    attendance: ['تقرير الغياب على مستوى الطالب', 'كشف حصر غياب الطلاب'],
    late: ['متابعة الغياب والتأخر'],
    warnings: ['إنذارات الغياب', 'الطلاب الذين وصلوا إلى نسبة الحرمان بسبب الغياب', 'الطلاب الذين وصلوا إلى نسبة الحرمان'],
    discipline: ['شهادات الانضباط', 'شهادة الانضباط'],
    behavior: ['تقرير السلوك التفصيلي', 'رصد السلوك الإيجابي', 'السلوك والمواظبة'],
    counseling: ['متابعة الحالات', 'متابعة حالات الطلاب', 'حالات الطلاب'],
    visits: ['سجل زيارات أولياء الأمور'],
    guidance: ['البيانات الخاصة بالإرشاد الطلابي', 'ملف الإرشاد الطلابي'],
    grades: ['إدخال الدرجات', 'رصد الدرجات'],
    skills: ['إدخال نتائج المهارة على مستوى طالب ومادة', 'رصد المهارات'],
    missingSkills: ['الفصول الغير مرصدة مهاراتها', 'الفصول غير المرصدة مهاراتها'],
    results: ['نتائج طلاب المعلم', 'نتائج الطلاب حسب المادة', 'كشف درجات الطلاب', 'كشف الدرجات'],
    kindergarten: ['مهارات الروضة', 'رصد مهارات الروضة', 'إدخال نتائج المهارات للروضة'],
    exams: ['لجان الاختبارات', 'توزيع الطلاب على اللجان'],
    staff: ['التأخير والغياب', 'رصد تأخر المعلمين', 'التأخر والاستئذان', 'شؤون المعلمين'],
  };
  const menuSections = {
    grades: ['المهارات', 'الإختبارات', 'الاختبارات'], skills: ['المهارات', 'الإختبارات', 'الاختبارات'],
    missingSkills: ['المهارات', 'الإختبارات', 'الاختبارات'], results: ['المهارات', 'الإختبارات', 'الاختبارات'],
    kindergarten: ['المهارات', 'الإختبارات', 'الاختبارات'], exams: ['الإختبارات', 'الاختبارات'],
    counseling: ['التوجيه الطلابي', 'الإرشاد الطلابي'], visits: ['التوجيه الطلابي', 'الإرشاد الطلابي'],
    guidance: ['التوجيه الطلابي', 'الإرشاد الطلابي'], behavior: ['السلوك والمواظبة', 'التوجيه الطلابي'],
    assignments: ['شؤون المعلمين','المعلمون'], timetable: ['الجداول المدرسية','الجدول المدرسي'],
    staff: ['شؤون المعلمين'],
    students: ['شؤون الطلاب', 'الطلاب'], attendance: ['شؤون الطلاب', 'التوجيه الطلابي'],
    late: ['شؤون الطلاب', 'التوجيه الطلابي'], warnings: ['شؤون الطلاب', 'التوجيه الطلابي'],
    discipline: ['شؤون الطلاب', 'التوجيه الطلابي'],
  };

  function officialURL(value, base = location.href) {
    if (!value || /^#|^javascript:/i.test(value)) return null;
    try {
      const url = new URL(value, base);
      return url.origin === location.origin && /^\/noor(?:\/|$)/i.test(url.pathname) ? url : null;
    } catch { return null; }
  }

  function sourceDocuments() {
    return [document, ...Array.from(document.querySelectorAll('iframe:not([data-taqareeri-report])'), frame => {
      const doc = frame.contentDocument;
      return frame.getClientRects().length && doc?.location.origin === location.origin ? doc : null;
    }).filter(Boolean)];
  }

  const linkSelector = 'a[href], a[onclick], [data-menu-url], button, input[type=button], input[type=submit]';
  const caption = node => key(node.getAttribute('aria-label') || node.value || node.textContent || node.getAttribute('title'));
  function find(nodes, names) {
    for (const name of names) {
      const matches = nodes.filter(node => caption(node) === key(name));
      if (matches.length === 1) return matches[0];
      const destinations = new Set(matches.map(node => destination(node)?.href));
      if (!destinations.has(undefined) && destinations.size === 1) return matches[0];
    }
    return null;
  }

  function destination(node, base = node.ownerDocument.baseURI) {
    const command = node.getAttribute('onclick') ?? '';
    const path = node.getAttribute('data-menu-url')
      || /(?:^|[,(]\s*)['"]MenuItemRedirect['"]\s*,\s*['"]([^'"]+)['"]/i.exec(command)?.[1]
      || /\b(?:Original)?MenuOrder_Operation\(\s*['"]([^'"]+?\.aspx[^'"]*)['"]/i.exec(command)?.[1];
    const relative = path?.replace(/^\/?(?:Noor\/)?/i, '');
    return (/^\.\.?\//.test(path ?? '') ? officialURL(path, base) : officialURL(relative, new URL('/Noor/', location.origin)))
      || officialURL(node.getAttribute('href'), base);
  }

  const menuRequests = new Map();
  const menuLinks = doc => [...doc.querySelectorAll('#ctl00_ulUserMenu a, #ctl00_divPagecontent a, a[data-menu-url], a[onclick]')];
  async function loadMenu(target) {
    if (!target) return null;
    if (target.href === location.href) return { doc: document, base: target };
    if (!menuRequests.has(target.href)) {
      const loading = fetch(target, { credentials: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(8000) })
        .then(async response => {
          if (!response.ok) throw Error('تعذّرت قراءة القائمة الأصلية في نور.');
          return { doc: new DOMParser().parseFromString(await response.text(), 'text/html'), base: target };
        }).finally(() => menuRequests.delete(target.href));
      menuRequests.set(target.href, loading);
    }
    return menuRequests.get(target.href);
  }

  function reportIndexURL() {
    return sourceDocuments().flatMap(doc => [...doc.querySelectorAll(linkSelector)])
      .map(node => destination(node)).find(url => url && /\/ReportsMenuPriv\.aspx$/i.test(url.pathname))
      ?? new URL('/Noor/EduWaveMenu/ReportsMenuPriv.aspx', location.origin);
  }

  function menuCommand(node) {
    const command = node.getAttribute('onclick') ?? '';
    const operation = /\bMenuOrder_Operation\(\s*['"]([^'"]+?\.aspx[^'"]*)['"]\s*,\s*['"](\d+)['"](?:\s*,\s*['"](\d+)['"])?\s*\)/i.exec(command);
    if (operation) return [operation[1], operation[2], operation[3] ?? 'undefined'].join(',');
    const original = /\bOriginalMenuOrder_Operation\(\s*['"]([^'"]+?\.aspx[^'"]*)['"]\s*,\s*['"]([\w$]+)['"]\s*\)/i.exec(command);
    return original ? original[1] + ',' + original[2] : '';
  }

  function submitMenuLink(entry, target = '_self') {
    const { node, base } = entry;
    const argument = menuCommand(node);
    const original = node.closest('form') || node.ownerDocument.querySelector('form:has(input[name="__VIEWSTATE"])');
    const action = original && officialURL(original.getAttribute('action') || base.href, base);
    if (!argument || !action || !original.querySelector('input[name="__VIEWSTATE"]')) return false;
    const form = element('form', null, { action: action.href, method: 'post', target, hidden: '' });
    for (const field of original.querySelectorAll('input[type="hidden"][name]:not(:disabled)')) {
      if (field.name !== '__EVENTTARGET' && field.name !== '__EVENTARGUMENT') {
        form.append(element('input', null, { type: 'hidden', name: field.name, value: field.value }));
      }
    }
    form.append(element('input', null, { type: 'hidden', name: '__EVENTTARGET', value: 'OperationOnMenu' }),
      element('input', null, { type: 'hidden', name: '__EVENTARGUMENT', value: argument }));
    document.body.append(form);
    try { HTMLFormElement.prototype.submit.call(form); }
    finally { form.remove(); }
    return true;
  }

  async function findReportEntry(id) {
    const names = catalog[id];
    const visible = sourceDocuments().flatMap(menuLinks);
    const current = find(visible.filter(node => destination(node)), names);
    if (current) return { node: current, base: new URL(current.ownerDocument.baseURI), url: destination(current) };
    const target = reportIndexURL();
    const root = await loadMenu(target).catch(error => {
      if (!menuSections[id]) throw error;
      return null;
    });
    const select = (page, candidates) => {
      if (!page) return null;
      const node = find(menuLinks(page.doc).filter(link => destination(link, page.base)), candidates);
      return node && { node, base: page.base, url: destination(node, page.base) };
    };
    const report = select(root, names);
    if (report) return report;
    for (const section of menuSections[id] ?? []) {
      const entry = find(visible, [section]);
      const sectionURL = (entry && destination(entry)) || select(root, [section])?.url;
      if (!sectionURL || sectionURL.href === target.href) continue;
      const page = await loadMenu(sectionURL);
      const item = select(page, names);
      if (item) return item;
    }
    return null;
  }

  // Read Noor controls and tables without mounting the remote document or running its scripts.
  async function openNative(id) {
    if (reportJob) throw new NoorActionRequired('انتظر انتهاء القراءة الحالية.');
    const controller = new AbortController();
    const {signal} = controller;
    const panel = element('div', null, {class:'report-settings'});
    const close = button('إغلاق الخدمة', () => {
      controller.abort();
      results.replaceChildren();
      results.hidden = true;
    });
    const heading = element('div',null,{class:'result-head tool-header'});
    heading.append(element('h2',catalog[id][0]),close);
    results.replaceChildren(heading,panel);
    results.hidden=false;
    activeReport=undefined;
    const observer=new MutationObserver(()=>{if(!results.contains(panel)) controller.abort();});
    observer.observe(results,{childList:true});
    signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
    dialog.addEventListener('close',()=>{ if(results.contains(panel)) close.click(); },{once:true,signal});

    async function run(task) {
      if(signal.aborted || reportJob) return;
      reportJob={controller,cancelOnClose:true};
      const fields=[...panel.querySelectorAll('select,input,button')];
      for(const field of fields) field.disabled=true;
      try {
        notify('progress','جاري قراءة بيانات نور…');
        await task();
      } catch(error) {
        if(signal.aborted) return;
        const message = error instanceof NoorActionRequired ? error.message : 'تعذّر جلب البيانات من نور. تحقق من الاتصال والجلسة وأعد المحاولة.';
        notify('warning',message);
        if(!panel.childElementCount) panel.append(button('إعادة المحاولة',local(()=>openNative(id))));
      } finally {
        if(reportJob?.controller===controller) reportJob=undefined;
        for(const field of fields) field.disabled=false;
      }
    }
    async function read(url,body) {
      if(!url) throw new NoorActionRequired('تعذّر التحقق من عنوان الخدمة في نور.');
      const response=await fetch(url,{mode:'same-origin',credentials:'same-origin',cache:'no-store',
        method:body?'POST':'GET',body,signal:AbortSignal.any([signal,AbortSignal.timeout(25000)])});
      const base=officialURL(response.url);
      if(!response.ok || !base || /login|logout|signout/i.test(base.pathname)) throw new NoorActionRequired('تحقّق من جلسة نور وصلاحية قراءة التقرير.');
      const template= document.createElement('template');
      template.innerHTML=await response.text();
      signal.throwIfAborted();
      if(!results.contains(panel)) return;
      const root=template.content;
      if(root.querySelector('input[type=password]')) throw new NoorActionRequired('انتهت جلسة نور. سجّل الدخول من جديد.');
      const reports=reportTables([root],false,true).filter(t=>t.headings.some(h=>reportLabels.some(re=>re.test(key(h))) ||
        /الطالب|المعلم|الموظف|التاريخ|الحاله|الغياب|السلوك|التاخر|الاستئذان/.test(key(h))));
      const partial=!!root.querySelector('[href*="Page$"],[onclick*="Page$"],[id$="_TotalPages"]');
      const render=table=>show(catalog[id][0],table.headings,table.rows,
        partial?'الصفحة المقروءة فقط من تقرير نور.':'من البيانات المتاحة في تقرير نور.',partial?'warning':'success');
      const search=reportViewControl(root,true,true);
      const form=search?.form || search?.closest('form');
      panel.replaceChildren();
      if(form) {
        const entries=[];
        for(const field of form.querySelectorAll('select[name],input[type=date][name],input[type=text][name]')){
          if(field.disabled || field.closest('[hidden]') || field.closest('[style*="display:none"]')) continue;
          const caption=clean(field.labels?.[0]?.textContent || field.getAttribute('aria-label') || field.title ||
            field.closest('td')?.previousElementSibling?.textContent);
          if(!caption || caption.length>65 || !/الصف|الفصل|العام|الفتره|المدرسه|المرحله|التاريخ|من تاريخ|الى تاريخ|نوع|الحاله|السجل|الطالب|المعلم|الماده|الغياب|السلوك/.test(key(caption))) continue;
          const node=field.tagName==='SELECT'?element('select'):element('input',null,{type:field.type});
          if(field.tagName==='SELECT'){
            for(const option of field.options) {
              const item=new Option(option.text,option.value);
              item.disabled=option.disabled;
              node.append(item);
            }
          }
          node.value=field.value;
          entries.push({field,node});
          const label=element('label',caption+' ');
          label.append(node);
          panel.append(label);
          if(field.tagName==='SELECT' && /__doPostBack|WebForm_DoPostBack/.test(field.getAttribute('onchange')||'')){
            node.addEventListener('change',()=>run(()=>submit(field)));
          }
        }
        function submit(control) {
          const body=new URLSearchParams(new FormData(form));
          for(const {field,node} of entries) body.set(field.name,node.value);
          const command=control.getAttribute('href')||control.getAttribute('onclick')||'';
          const target=/__doPostBack\(['"]([^'"]+)/.exec(command)?.[1] || control.name;
          if(!target) throw new NoorActionRequired('لم يتأكد إجراء البحث في نور.');
          body.set('__EVENTARGUMENT','');
          body.set('__EVENTTARGET',['submit','image'].includes(control.type)?'':target);
          if(control.type==='submit') body.set(target,control.value);
          if(control.type==='image'){body.set(target+'.x','1');body.set(target+'.y','1');}
          return read(officialURL(form.getAttribute('action')||base.href,base),body);
        }
        panel.append(button('جلب البيانات',()=>run(()=>submit(search))));
      }
      if(reports.length===1) return render(reports[0]);
      for(const table of reports) panel.append(button(table.headings.slice(0,3).join(' · '),()=>render(table)));
      if(!panel.childElementCount) throw new NoorActionRequired('لم يظهر جدول بيانات أو نموذج بحث قابل للقراءة في هذه الخدمة.');
      notify('success',reports.length?'اختر الجدول المطلوب.':'حدّد خيارات التقرير ثم اضغط جلب البيانات.');
    }
    await run(async()=>{
      const entry=await findReportEntry(id);
      signal.throwIfAborted();
      if(!entry?.url) throw new NoorActionRequired('الخدمة غير متاحة ضمن قوائم الدور الحالي في نور.');
      const argument=menuCommand(entry.node);
      if(!argument) return read(entry.url);
      const form=entry.node.closest('form') || entry.node.ownerDocument.querySelector('form:has([name=__VIEWSTATE])');
      if(!form) throw new NoorActionRequired('تعذّرت قراءة قائمة تقارير نور.');
      const body=new URLSearchParams();
      for(const field of form.querySelectorAll('input[type=hidden][name]:not(:disabled)')) body.set(field.name,field.value);
      body.set('__EVENTTARGET','OperationOnMenu');
      body.set('__EVENTARGUMENT',argument);
      return read(officialURL(form.getAttribute('action')||entry.base.href,entry.base),body);
    });
  }

  let activeReport;
  function isNameColumn(label) {
    return /^(?:(?:اسم|الاسم)(?: الكامل)?|(?:اسم )?(?:الطالب|الطالبه|المعلم|المعلمه|ولي الامر|الموظف)(?: الكامل)?)$/.test(key(label));
  }
  const logoPath = 'icons/ministry-of-education.png';
  const headerOptions = { school: '', logo: false, date: true };
  function reportExcel(title, headings, rows, note, direction, logo) {
    const book = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([[title], [note], [], headings, ...rows]);
    sheet['!cols'] = headings.map((label, index) => ({ wch: index === 0 ? 6 : isNameColumn(label) ? 36 : Math.max(16, label.length + 3) }));
    const mergedWidth = sheet['!cols'].reduce((sum, column) => sum + column.wch, 0);
    const noteLines = String(note).split('\n').reduce((sum, line) =>
      sum + Math.max(1, Math.ceil(line.length / Math.max(1, mergedWidth * 0.75))), 0);
    sheet['!rows'] = [{ hpt: 24 }, { hpt: Math.min(409, 19 * noteLines + 5) }, { hpt: logo ? 46 : 6 }, { hpt: 20 }];
    if (headings.length > 1) sheet['!merges'] = [0, 1].map(r => ({ s: { r, c: 0 }, e: { r, c: headings.length - 1 } }));
    XLSX.utils.book_append_sheet(book, sheet, 'التقرير');
    const zip = XLSX.CFB.read(new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' })), { type: 'buffer' });
    const encoder = new TextEncoder();
    function update(path, transform) {
      const part = XLSX.CFB.find(zip, '/' + path);
      const bytes = encoder.encode(transform(new TextDecoder().decode(part.content)));
      part.content = bytes;
      part.size = bytes.length;
    }
    update('xl/styles.xml', xml => xml
      .replace('<fills count="2">', '<fills count="3">')
      .replace('</fills>', '<fill><patternFill patternType="solid"><fgColor rgb="FFD3DEF1"/><bgColor indexed="64"/></patternFill></fill></fills>')
      .replace('<cellXfs count="1">', '<cellXfs count="6">')
      .replace('</cellXfs>', [2, 0].flatMap(fill => ['center', 'right'].map(align =>
        `<xf numFmtId="0" fontId="0" fillId="${fill}" borderId="0" xfId="0" applyFill="1" applyAlignment="1"><alignment horizontal="${align}" vertical="center"/></xf>`
      )).join('') + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf></cellXfs>'));
    update('xl/worksheets/sheet1.xml', xml => xml
      .replace('<sheetView ', '<sheetView rightToLeft="1" ')
      .replace(/<c r="([A-Z]+)(\d+)"/g, (cell, column, row) => {
        if (Number(row) === 2) return cell + ' s="5"';
        if (Number(row) < 4) return cell;
        const style = (Number(row) === 4 ? 1 : 3) + Number(isNameColumn(headings[XLSX.utils.decode_col(column)]));
        return cell + ' s="' + style + '"';
      })
      .replace(/<ignoredErrors>|<\/worksheet>/, tag => '<pageSetup paperSize="9" orientation="' + direction + '"/>' + tag));
    if (logo) {
      const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
      const drawing = 'http://schemas.openxmlformats.org/drawingml/2006';
      const types = 'application/vnd.openxmlformats-officedocument.drawing+xml';
      const add = (path, data) => XLSX.CFB.utils.cfb_add(zip, path, typeof data === 'string' ? encoder.encode(data) : data);
      const relation = (type, target) => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLogo" Type="${rel}/${type}" Target="${target}"/></Relationships>`;
      add('xl/media/ministry.png', logo);
      add('xl/worksheets/_rels/sheet1.xml.rels', relation('drawing', '../drawings/drawing1.xml'));
      add('xl/drawings/_rels/drawing1.xml.rels', relation('image', '../media/ministry.png'));
      add('xl/drawings/drawing1.xml', `<xdr:wsDr xmlns:xdr="${drawing}/spreadsheetDrawing" xmlns:a="${drawing}/main" xmlns:r="${rel}"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>2</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="685800" cy="521000"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="1" name="شعار وزارة التعليم"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`);
      update('[Content_Types].xml', xml => xml.replace('</Types>', `<Override PartName="/xl/media/ministry.png" ContentType="image/png"/><Override PartName="/xl/drawings/drawing1.xml" ContentType="${types}"/></Types>`));
      update('xl/worksheets/sheet1.xml', xml => xml.replace('</worksheet>', '<drawing r:id="rIdLogo"/></worksheet>'));
    }
    return XLSX.CFB.write(zip, { type: 'array', fileType: 'zip', compression: true });
  }

  async function downloadExcel(title, headings, rows, note, direction) {
    let logo;
    if (headerOptions.logo) {
      const response = await fetch(chrome.runtime.getURL(logoPath));
      if (!response.ok) throw Error('تعذرت قراءة شعار الوزارة.');
      logo = new Uint8Array(await response.arrayBuffer());
    }
    const data = reportExcel(title, headings, rows, note, direction, logo);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const link = element('a', null, { href: url, download: title + '.xlsx' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function prepareTrackingGrid(table, slots) {
    const doc = table.ownerDocument;
    const labels = [...table.tHead.rows[0].cells];
    const widths = doc.createElement('colgroup');
    for (const percent of [3, 20, 7, 4]) {
      const col = doc.createElement('col');
      col.style.width = percent + '%';
      widths.append(col);
    }
    const subheads = table.tHead.insertRow();
    for (const [index, label] of labels.entries()) {
      if (index < 4) {
        label.rowSpan = 2;
        label.style.removeProperty('width');
        continue;
      }
      label.colSpan = slots + 1;
      label.style.background = ['#e2efdf', '#e0ebf5', '#eee5f3', '#f4ecd6'][index - 4];
      for (let slot = 1; slot <= slots + 1; slot++) {
        widths.append(doc.createElement('col'));
        const cell = doc.createElement('th');
        cell.scope = 'col';
        cell.textContent = slot > slots ? 'مج' : String(slot);
        if (slot > slots) cell.className = 'tracking-total';
        subheads.append(cell);
      }
    }
    table.prepend(widths);
    for (const row of table.tBodies[0].rows) {
      while (row.cells.length > 4) row.deleteCell(-1);
      for (let group = 4; group < labels.length; group++) {
        for (let slot = 0; slot <= slots; slot++) {
          const cell = row.insertCell();
          if (slot === slots) cell.className = 'tracking-total';
        }
      }
    }
    table.classList.add('tracking-grid');
  }

  function show(title, headings, rows, note = '', kind = 'success', tracking = false, audit = false, insight = false) {
    const dataColumns = headings.map((label, index) => ({ label, index }))
      .filter(({ label }) => !/^(?:م|#|التسلسل|مسلسل|الرقم التسلسلي)$/.test(clean(label)));
    const outputHeadings = ['م', ...dataColumns.map(column => column.label)];
    const printGradeIndex = outputHeadings.findIndex(label => grade.test(key(label)));
    const printSectionIndex = outputHeadings.findIndex(label => section.test(key(label)));
    const splitClasses = printSectionIndex >= 0 && !audit;
    function outputRows() {
      return visibleRows.map((row, i) => [i + 1, ...dataColumns.map(column => row[column.index] ?? '')]);
    }
    function reportCell(tag, value, index) {
      const cell = element(tag, value);
      if (audit && index === outputHeadings.length - 1 && tag === 'td') {
        cell.replaceChildren(...value.split('\n').map(item => element('div', item)));
      }
      cell.style.textAlign = isNameColumn(outputHeadings[index]) ? 'right' : 'center';
      cell.style.verticalAlign = 'middle';
      if (index === 0 && tag === 'th') cell.style.width = '3em';
      if (tag === 'th') cell.scope = 'col';
      return cell;
    }
    results.replaceChildren();
    results.hidden = false;
    const header = element('div', null, { class: 'result-head tool-header' });
    const table = element(audit ? 'div' : 'table');
    table.addEventListener('taqareeri-print-failed', () => {
      if (activeReport === table) notify('error', 'تعذّر فتح معاينة الطباعة. أعد المحاولة من زر الطباعة.');
    });
    const body = audit ? table : table.createTBody();
    const settings = element('div', null, { class: 'report-settings' });
    const metrics = element('div', null, { class: 'audit-metrics' });
    function selectField(label) {
      const field = element('label', label + ' ');
      const select = element('select');
      field.append(select);
      settings.append(field);
      return select;
    }
    let visibleRows = rows;
    let reportNote = note;
    function draw() {
      body.replaceChildren();
      if (audit) {
        const total = visibleRows.reduce((n,row) => n + Number(row.at(-2)), 0);
        metrics.replaceChildren(element('b', 'السجلات المعروضة  ·  ' + visibleRows.length),
          element('b', 'الخانات غير المرصودة  ·  ' + total));
        const classes = new Map();
        for (const [name, year, room, subject, number, items] of visibleRows) {
          const id = JSON.stringify([year, room]);
          if (!classes.has(id)) classes.set(id, {year,room,subjects:new Map()});
          const {subjects} = classes.get(id);
          if (!subjects.has(subject)) subjects.set(subject, []);
          subjects.get(subject).push([name, number, items]);
        }
        for (const {year,room,subjects} of classes.values()) {
          const page = element('section',null,{class:'audit-class'});
          const title = [year,'الفصل ' + room].filter(Boolean).join('  ·  ');
          page.append(element('h2',title+'     |     مواد غير مرصودة: '+subjects.size));
          for (const [subject, records] of subjects) {
            const grid = element('table',null,{class:'grade-audit'});
            const widths = element('colgroup');
            for (const width of ['6%','30%','10%','54%']) widths.append(element('col',null,{width}));
            grid.append(widths);
            const head = grid.createTHead();
            const caption = element('th',subject+'    ·    عدد السجلات: '+records.length,{colspan:'4',class:'audit-subject'});
            head.insertRow().append(caption);
            head.insertRow().append(...['م','اسم الطالب','العدد','بنود التقييم غير المرصودة'].map((v,i)=>reportCell('th',v,i)));
            const group = grid.createTBody();
            records.forEach(([name,n,items],i)=>{
              group.insertRow().append(reportCell('td',i+1,0),reportCell('td',name,1),reportCell('td',n,2),
                reportCell('td',items,outputHeadings.length-1));
            });
            page.append(grid);
          }
          body.append(page);
        }
        return;
      }
      for (const values of outputRows()) body.insertRow().append(...values.map((value, i) => reportCell('td', value, i)));
    }
    const gradeIndex = headings.findIndex(label => grade.test(key(label)));
    const categories = [grade, section, course, skill, level, /^الفتره/, absenceState, absenceDate,
      /^(?:اللجنه|رقم اللجنه|المؤشر|سبب الزياره|الغرض من الزياره|تاريخ الزياره|المعلم|اسم المعلم)$/];
    const filters = [];
    const sorter = new Intl.Collator('ar', { numeric: true });
    for (const pattern of categories) {
      headings.forEach((label, index) => {
        if (!pattern.test(key(label)) || filters.some(filter => filter.index === index)) return;
        filters.push({ index, select: selectField(label), paired: pattern === section && gradeIndex >= 0 });
      });
    }
    const studentIndex = headings.findIndex(label => student.test(key(label)));
    const mobileIndex = headings.findIndex(label => /جوال|هاتف/.test(key(label)));
    const searchTitle = studentIndex < 0 ? 'بحث في التقرير' : mobileIndex < 0 ? 'بحث باسم الطالب' : 'بحث باسم الطالب أو رقم الجوال';
    const searchLabel = element('label', searchTitle + ' ');
    const search = element('input', null, { type: 'search', placeholder: studentIndex < 0 ? 'اكتب للبحث' : 'اكتب الاسم أو جزءًا منه' });
    searchLabel.append(search);
    const count = element('span', null, { role: 'status' });
    settings.prepend(searchLabel);
    settings.append(count);
    function applyFilters() {
      let matching = rows;
      const selected = [];
      for (const { index, select, paired } of filters) {
        const previous = select.value;
        const choices = new Map();
        const valueOf = row => JSON.stringify(paired ? [row[gradeIndex], row[index]] : [row[index]]);
        for (const row of matching) {
          choices.set(valueOf(row), paired ? [row[gradeIndex], row[index] || 'غير محدد'].join(' – ') : String(row[index] ?? '').trim() || 'غير محدد');
        }
        select.replaceChildren(new Option('الكل', ''));
        for (const [value, label] of [...choices].sort((a, b) => sorter.compare(a[1], b[1]))) select.append(new Option(label, value));
        if (choices.has(previous)) {
          select.value = previous;
          matching = matching.filter(row => valueOf(row) === previous);
          selected.push(headings[index] + ' ' + choices.get(previous));
        }
      }
      const query = key(search.value);
      const words = query.split(/\s+/);
      visibleRows = query ? matching.filter(row => {
        if (studentIndex < 0) return row.some(value => key(value).includes(query));
        const name = key(row[studentIndex]);
        return words.every(word => name.includes(word)) || (mobileIndex >= 0 && key(row[mobileIndex]).includes(query));
      }) : matching;
      if (query) selected.push('بحث: ' + search.value);
      count.textContent = 'النتائج: ' + visibleRows.length + ' من ' + rows.length;
      reportNote = [note, ...selected, count.textContent].filter(Boolean).join(' · ');
      draw();
    }
    for (const { select } of filters) select.addEventListener('change', applyFilters);
    search.addEventListener('input', applyFilters);
    applyFilters();
    const direction = selectField('اتجاه الطباعة');
    direction.append(new Option('عرضي', 'landscape'), new Option('طولي', 'portrait'));
    const schoolLabel = element('label', 'اسم المدرسة ');
    const school = element('input', null, { type: 'text', placeholder: 'اكتب اسم المدرسة' });
    school.value = headerOptions.school;
    school.addEventListener('input', () => { headerOptions.school = school.value.trim(); });
    schoolLabel.append(school);
    settings.append(schoolLabel);
    const subject = element('input', null, { type: 'text', placeholder: 'اسم المادة' });
    if (tracking) {
      const label = element('label', 'المادة ');
      label.append(subject);
      settings.append(label);
    }
    for (const [option, caption] of [['logo', 'شعار وزارة التعليم'], ['date', 'تاريخ الطباعة']]) {
      const label = element('label');
      const toggle = element('input', null, { type: 'checkbox' });
      toggle.checked = headerOptions[option];
      toggle.addEventListener('change', () => { headerOptions[option] = toggle.checked; });
      label.append(toggle, ' ' + caption);
      settings.append(label);
    }
    const layout=globalThis.TaqareeriInsightPrint;
    const insightSettings=insight&&layout?.options(settings,()=>({...headerOptions,direction:direction.value}));
    const headerText = () => [headerOptions.school, headerOptions.date && 'تاريخ الطباعة: ' +
      new Intl.DateTimeFormat('ar-SA', { dateStyle: 'long', timeZone: 'Asia/Riyadh' }).format(new Date())].filter(Boolean).join(' · ');
    activeReport = table;
    const print = button('طباعة أو PDF', local(() => {
      if (activeReport !== table) return;
      if (audit && !visibleRows.length) return notify('warning','لا توجد نتائج مطابقة للطباعة.');
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      const options=insightSettings?.read();
      const gridStyles = tracking ? `
        @page {margin:7mm}
        table.tracking-grid {table-layout:fixed;width:100%;font-size:8pt}
        .tracking-grid :is(th,td) {padding:1pt;text-align:center;vertical-align:middle;line-height:1.2}
        .tracking-grid thead th {white-space:normal;font-size:7pt;print-color-adjust:exact}
        .tracking-grid tbody td {height:5mm}
        .tracking-grid tbody td:nth-child(2) {padding-inline:2pt}
        .tracking-grid .tracking-total {background:#edf2f1;border-inline-end:1pt solid #738783;print-color-adjust:exact}
      ` : '';
      const classStyles = splitClasses ? `
        .tracking-class + .tracking-class {break-before:page}
        .tracking-class h2 {font-size:11pt;margin:4pt 0;break-after:avoid}
      ` : '';
      const auditStyles = audit ? `
        body{color:#16393e;print-color-adjust:exact}
        header{font-weight:bold;border-bottom:2pt solid #11776c;padding-bottom:7pt}
        h1{text-align:center;margin:11pt 0 6pt;font-size:16pt}
        .audit-metrics{display:flex;justify-content:center;gap:26pt;background:#e9f5f2;padding:7pt;margin:8pt 0;color:#145f57;break-after:avoid}
        table.grade-audit{table-layout:fixed}
        .grade-audit th{background:#153f43;color:white;white-space:normal;padding:6pt 2pt;font-weight:bold}
        .grade-audit th:nth-child(2){width:24%}
        .grade-audit th:nth-last-child(2){width:9%}
        .grade-audit th:last-child:not(.audit-subject){width:54%}
        .audit-class+.audit-class{break-before:page}
        .audit-class h2{font-size:12pt;margin:9pt 0 6pt;break-after:avoid}
        .grade-audit{margin-bottom:9pt}
        .grade-audit th.audit-subject{background:#dcefe9;color:#174f49;text-align:right;font-size:10pt;padding:5pt}
        .grade-audit thead{break-after:avoid}
        .grade-audit td{padding:5pt 3pt;border-color:#c6d9d6}
        .grade-audit tr:nth-child(even) td{background:#f4f9f8}
        .grade-audit tbody tr td:last-child{background:#ffe3e3;color:#a21320;text-align:center;print-color-adjust:exact}
        .grade-audit td:last-child div{text-align:center;font-weight:bold;margin:2pt 0}
        .grade-audit td:nth-last-child(2){color:#95410c;font-weight:bold}
        .audit-sign{display:flex;justify-content:space-around;margin-top:16pt;break-inside:avoid}
        .audit-sign b{padding-bottom:24pt;border-bottom:1px dotted #72918c;width:32%;text-align:center}
      ` : '';
      if (!globalThis.TaqareeriPrint(table, audit ? metrics : element('div'), today, insight ? reportNote : audit ? note : '', title, '@page{size:A4 ' + direction.value + '}table{table-layout:auto}' + gridStyles + classStyles + auditStyles + (options?layout.css(options)+'table{table-layout:auto} table th:first-child{width:4%}':'') , copy => {
        const doc = copy.ownerDocument;
        if (audit) {
          const sign = element('div', null, {class:'audit-sign'});
          sign.append(element('b','وكيل شؤون المعلمين'), element('b','مدير المدرسة'));
          for (const page of copy.children) page.append(sign.cloneNode(true));
          doc.querySelector('h1 + p').style.textAlign = 'center';
        }
        if (splitClasses) {
          const groups = new Map();
          for (const row of [...copy.tBodies[0].rows]) {
            const grade = row.cells[printGradeIndex]?.textContent.trim() ?? '';
            const section = row.cells[printSectionIndex].textContent.trim();
            const id = JSON.stringify([grade, section]);
            if (!groups.has(id)) groups.set(id, { grade, section, rows: [] });
            groups.get(id).rows.push(row);
          }
          copy.tBodies[0].replaceChildren();
          for (const group of groups.values()) {
            const page = doc.createElement('section');
            page.className = 'tracking-class';
            const caption = doc.createElement('h2');
            caption.textContent = [group.grade, group.section ? 'فصل ' + group.section : 'الفصل غير محدد',
              subject.value.trim() && 'المادة ' + subject.value.trim()].filter(Boolean).join(' · ');
            const grid = copy.cloneNode(true);
            group.rows.forEach((row, index) => { row.cells[0].textContent = index + 1; });
            grid.tBodies[0].append(...group.rows);
            if (tracking) prepareTrackingGrid(grid, direction.value === 'portrait' ? 4 : 6);
            page.append(caption, grid);
            copy.before(page);
          }
          if (groups.size) copy.remove();
        }
        if(options){
          const titleNode=doc.querySelector('h1');
          const pages=[...doc.querySelectorAll('.tracking-class')];
          if(pages.length){
            for(const page of pages){
              const top=layout.header(options,true);
              page.prepend(top,titleNode.cloneNode(true),titleNode.nextElementSibling.cloneNode(true));
              page.append(layout.sign(options));
            }
            titleNode.nextElementSibling.remove();titleNode.remove();
          }else{
            titleNode.before(layout.header(options,true));
            copy.after(layout.sign(options));
          }
          return;
        }
        const heading = doc.createElement('header');
        heading.style.textAlign = 'center';
        heading.textContent = headerText();
        doc.querySelector('h1').before(heading);
        if (headerOptions.logo) {
          const image = doc.createElement('img');
          image.alt = 'وزارة التعليم';
          image.style.cssText = 'display:block;height:14mm;margin:0 auto 2mm';
          image.setAttribute('data-ministry-logo', '');
          heading.prepend(image);
        }
        if (audit) {
          const titleNode = doc.querySelector('h1');
          const noteNode = titleNode.nextElementSibling;
          const totals = noteNode.nextElementSibling;
          for (const page of copy.children) {
            const summary = totals.cloneNode(true);
            const entries = [...page.querySelectorAll('tbody tr')];
            summary.firstChild.textContent = 'سجلات الطلاب  ·  ' + entries.length;
            summary.lastChild.textContent = 'الخانات غير المرصودة  ·  ' +
              entries.reduce((n,row)=>n+Number(row.cells[2].textContent),0);
            page.querySelector('h2').after(summary);
            page.prepend(heading.cloneNode(true),titleNode.cloneNode(true),noteNode.cloneNode(true));
          }
          for (const node of [heading,titleNode,noteNode,totals]) node.remove();
        }
      })) {
        notify('warning', 'اسمح بفتح نافذة الطباعة في Chrome.');
      }
    }));
    header.append(element('h2', title), button('تنزيل Excel', local(async () => {
      if (activeReport === table) {
        await downloadExcel(title, outputHeadings, outputRows(), [headerText(), reportNote].filter(Boolean).join('\n'), direction.value);
        notify('success', 'بدأ تنزيل ملف Excel.');
      }
    })), print);
    if (!audit) table.createTHead().insertRow().append(...outputHeadings.map((label, i) => reportCell('th', label, i)));
    if(globalThis.TaqareeriNoorInsights) header.append(button('تنزيل Word',local(()=>globalThis.TaqareeriNoorInsights.word(title,headerText(),reportNote,outputHeadings,outputRows(),direction.value))));
    results.append(header, settings);
    if (audit) results.append(metrics);
    results.append(table);
    notify(kind, note);
    results.scrollIntoView({ block: 'nearest' });
  }

  const student = /^(?:اسم الطالب(?: الكامل)?|اسم الطالبه|الطالب|الطالبه)$/;
  const grade = /^(?:اسم |رقم )?الصف$/;
  const section = /^(?:اسم |رقم )?(?:الفصل|الشعبه)$/;
  const course = /^(?:اسم )?(?:الماده|الماده الدراسيه|المقرر|المقرر الدراسي)$/;
  const phone = /(?:جوال|هاتف|اتصال).*(?:ولي الامر)|(?:ولي الامر).*(?:جوال|هاتف|اتصال)/;
  const score = /^(?:الدرجه|درجه الطالب|درجه الاختبار|الدرجه النهائيه|درجه نهائيه|الدرجه الكليه|مجموع الدرجات|المجموع(?: الكلي| النهائي)?|النسبه(?: المئويه)?)$/;
  const skill = /^(?:اسم )?المهاره$/;
  const level = /^(?:مستوي الاتقان|مستوى الاتقان|مستوي الطالب|مستوى الطالب|التقدير|حاله الرصد|حال[هة] المهاره)$/;
  const reportLabels = [student, grade, section, course, phone, score, skill, level,
    /^(?:التاريخ|تاريخ الغياب|حاله الغياب|نوع الغياب|حاله الحضور)$/];

  function reportTables(documents = sourceDocuments(), readGradeInputs = false, detached = false) {
    const text=cell=>clean(detached ? cell.textContent : cell.innerText);
    return documents.flatMap(doc => Array.from(doc.querySelectorAll('table'), table => {
      if ((!detached && !table.getClientRects().length) || table.querySelector('table')) return null;
      const visible = Array.from(table.rows).filter(row => detached || row.getClientRects().length);
      const header = visible.slice(0, 12).findIndex(row => {
        const cells = [...row.cells];
        return cells.length >= 2 && cells.every(cell => cell.colSpan === 1 && cell.rowSpan === 1)
          && (cells.some(cell => cell.matches('th, [scope=col]'))
            || cells.filter(cell => reportLabels.some(pattern => pattern.test(key(text(cell))))).length >= 2);
      });
      if (header < 0) return null;
      const headings = Array.from(visible[header].cells, text);
      if (headings.length < 2 || headings.some(label => !label)) return null;
      const rows = visible.slice(header + 1).filter(row => row.cells.length === headings.length
        && !row.querySelector('th[scope=col]') && !Array.from(row.cells).some(cell => cell.colSpan !== 1))
        .map(row => Array.from(row.cells, cell => {
          if (!readGradeInputs) return text(cell);
          const input = cell.querySelector('input[type="text"], input[type="number"], input:not([type]), textarea');
          return clean(input ? input.value : cell.innerText);
        })).filter(row => row.some(Boolean));
      return rows.length ? { headings, rows, owner:doc } : null;
    }).filter(Boolean));
  }

  function matchingTables(patterns, documents) {
    return reportTables(documents).map(table => ({ ...table,
      indices: patterns.map(pattern => table.headings.findIndex(label => pattern.test(key(label)))) }))
      .filter(table => !table.indices.includes(-1));
  }

  async function reportFromNoor(id, patterns) {
    const tables = matchingTables(patterns);
    if (tables.length === 1) return tables[0];
    return readNativeReport(id, patterns);
  }

  async function displayNativeReport(id, title, patterns) {
    const { headings, rows, coverage, partial } = await reportFromNoor(id, patterns);
    show(title, headings, rows, coverage ?? 'من صفوف التقرير المفتوح في نور.', partial ? 'warning' : 'success');
  }

  function local(action) {
    return async () => {
      try { await action(); }
      catch (error) {
        if (error.name === 'AbortError') return;
        notify(error instanceof NoorActionRequired ? 'warning' : 'error', error.message || 'تعذّرت قراءة التقرير المفتوح.');
      }
    };
  }

  let reportJob;
  dialog.addEventListener('close', () => {
    if (reportJob?.cancelOnClose) reportJob.controller.abort();
  });

  function viewerDocuments(doc, depth = 0) {
    if (depth === 2) return [doc];
    return [doc, ...[...doc.querySelectorAll('iframe, frame')].flatMap(frame => {
      const child = frame.contentDocument;
      return child?.location.origin === location.origin ? viewerDocuments(child, depth + 1) : [];
    })];
  }

  function viewerCommands(documents) {
    const sources = documents.flatMap(doc => [...doc.scripts].map(script => script.textContent).filter(Boolean));
    let exportURL, pendingLoad;
    for (const source of sources) {
      if (!exportURL) {
        const encoded = /"ExportUrlBase"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(source)?.[1];
        try {
          const url = encoded && new URL(JSON.parse(encoded), location.origin);
          if (url?.origin === location.origin && /\/(?:Reserved\.)?ReportViewerWebControl\.axd$/i.test(url.pathname)) {
            const entries = [...url.searchParams.keys()];
            const format = entries.find(name => /^format$/i.test(name));
            const operation = entries.find(name => /^optype$/i.test(name));
            if (format && operation && /^export$/i.test(url.searchParams.get(operation))) {
              url.searchParams.set(format, 'EXCELOPENXML');
              exportURL = url;
            }
          }
        } catch { /* The viewer has not supplied a usable export address yet. */ }
      }
      pendingLoad ||= /__doPostBack\(\s*['"]([\w$]+\$Reserved_AsyncLoadTarget)['"]\s*,\s*['"]['"]\s*\)/.exec(source)?.[1];
    }
    return { exportURL, pendingLoad };
  }

  function requestViewerLoad(doc, command, matchesReport) {
    const field = doc.querySelector('input[type="hidden"][name="__EVENTTARGET"]');
    const form = field?.form;
    const action = form && officialURL(form.getAttribute('action') || doc.location.href, doc.location.href);
    const argument = form?.querySelector('input[type="hidden"][name="__EVENTARGUMENT"]');
    const control = doc.getElementById(command.replaceAll('$', '_'));
    if (!action || !matchesReport(action.pathname) || !argument || !control || !form.contains(control)) return false;
    const original = [field.value, argument.value];
    field.value = command;
    argument.value = '';
    try { HTMLFormElement.prototype.submit.call(form); }
    finally { [field.value, argument.value] = original; }
    return true;
  }

  async function reportWorkbook(url, patterns, signal) {
    const response = await fetch(url, { credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal });
    if (!response.ok || !/spreadsheet|octet-stream|excel/i.test(response.headers.get('content-type') ?? '')) {
      throw Error('ملف التصدير الرسمي غير جاهز بعد.');
    }
    const blob = await response.blob();
    const file = new File([blob], 'noor-report.xlsx');
    let selected;
    for await (const { rows, values } of globalThis.TaqareeriWorkbookSheets(file)) {
      let header;
      for (const row of rows) {
        const entries = [...values(row)];
        if (entries.length < patterns.length) continue;
        const indices = patterns.map(pattern => entries.findIndex(([, value]) => pattern.test(key(value))));
        if (indices.includes(-1) || new Set(indices).size !== indices.length) continue;
        const columns = entries.map(([column]) => column);
        header = { headings: entries.map(([, value]) => value), indices, columns };
        break;
      }
      if (!header) continue;
      if (selected && selected.headings.join('\n') !== header.headings.join('\n')) {
        throw Error('تختلف رؤوس الأعمدة بين أوراق تقرير نور.');
      }
      selected ??= { headings: header.headings, indices: header.indices, rows: [] };
      let started = false;
      for (const row of rows) {
        const cells = values(row);
        const record = header.columns.map(column => cells.get(column) ?? '');
        if (record.every((value, index) => key(value) === key(header.headings[index]))) {
          started = true;
          continue;
        }
        if (started && header.indices.every((index,i) => record[index] || patterns[i]===level)) selected.rows.push(record);
      }
    }
    if (!selected?.rows.length) throw Error('وصل تصدير نور، لكن تعذّر تأكيد أعمدة التقرير والصفوف المطلوبة.');
    return { ...selected, partial: false, coverage: 'قُرئ تصدير نور الرسمي داخل الإضافة.' };
  }

  const studentReportPath = /\/(?:StudentInfoReport|StudentsNamesReport)\.aspx$/i;
  const optionLabel = option => key(option?.textContent).replace(/^[\s–—-]+|[\s–—-]+$/g, '');

  function safeFilterChoice(select) {
    const options = [...select.options].filter(option => !option.disabled && option.value
      && !/^(?:اختر|حدد|لا يوجد)(?:\s|$)/u.test(optionLabel(option)));
    if (options.length === 1) return options[0];
    return options.find(option => /^(?:الكل|الجميع|جميع (?:الطلاب|الفصول|الصفوف|الجنسيات|التخصصات|الشعب))$/u.test(optionLabel(option)));
  }

  function reportViewControl(doc, allowLabel, detached=false) {
    const controls = [...doc.querySelectorAll('input[type=submit], input[type=button], input[type=image], button, a[href], a[onclick]')]
      .filter(control => (detached ? !control.closest('[hidden]') : control.getClientRects().length) && !control.disabled && control.getAttribute('aria-disabled') !== 'true');
    const native = controls.find(control => [control.id, control.name].some(attribute => /(?:^|[_$])ibtn(?:View|Search)$/i.test(attribute ?? '')));
    if (native || !allowLabel) return native;
    const matches = controls.filter(control => {
      const text = key(control.value || control.getAttribute('aria-label') || control.alt || control.textContent || control.title);
      return /^(?:عرض|عرض التقرير|عرض النتائج|بحث)$/u.test(text) && (control.form || control.closest('form'));
    });
    return matches.length === 1 ? matches[0] : null;
  }

  function activateReportView(view, frame) {
    const form = view.form || view.closest('form');
    if (form) form.target = frame.name;
    if (view.hasAttribute('formtarget')) view.setAttribute('formtarget', frame.name);
    view.click();
  }

  async function readNativeReport(id, patterns, { cancelOnClose = true } = {}) {
    if (reportJob) throw new NoorActionRequired('توجد قراءة جارية. انتظر ظهور نتيجتها أو أغلق اللوحة لإيقافها.');
    const operation = new AbortController();
    reportJob = { controller: operation, cancelOnClose };
    const signal = AbortSignal.any([operation.signal, AbortSignal.timeout(65000)]);
    const frame = element('iframe', null, { title: 'تجهيز تقرير نور', 'aria-hidden': 'true', tabindex: '-1',
      name: 'taqareeri-noor-report-' + crypto.randomUUID() });
    Object.assign(frame.style, { position: 'fixed', left: '-12000px', top: '0', width: '1200px', height: '820px', pointerEvents: 'none' });
    const supported = id === 'students' ? studentReportPath : null;
    const insights=['skills','assignments','exams','timetable','attendance','late'].includes(id);
    async function chooseFilter(select){
      const choices=[...select.options].filter(o=>!o.disabled&&o.value&&o.value!=='-1'&&!/^(اختر|حدد|لا يوجد)/.test(optionLabel(o)));
      if(!choices.length)return;
      const prompt=element('div',null,{class:'report-settings'});
      const label=element('label',clean(select.labels?.[0]?.textContent||select.closest('td')?.previousElementSibling?.textContent)||'اختر معيار التقرير');
      const field=element('select');
      field.append(new Option('اختر',''),...choices.map((o,i)=>new Option(clean(o.textContent),String(i))));
      label.append(field);
      results.hidden=false;
      results.prepend(prompt);
      notify('warning','حدّد معيار الكشف من خيارات نور لإكمال القراءة.');
      try{
        return await new Promise((resolve,reject)=>{
          const abort=()=>reject(signal.reason);
          signal.addEventListener('abort',abort,{once:true});
          const next=button('متابعة',()=>{
            if(field.value==='')return;
            signal.removeEventListener('abort',abort);
            resolve(choices[Number(field.value)]);
          });
          prompt.append(label,next,button('إلغاء',()=>operation.abort()));
          field.focus();
        });
      }finally{prompt.remove();}
    }
    let firstReport;
    let lastPage = 0;
    const pagesRead = [];
    let phase = 'العثور على رابط التقرير';
    let exportError = '';
    let reportURL;
    let frameBlocked = false;
    function noteFramePolicy(event) {
      if (event.disposition !== 'enforce' || !/^(?:frame|child)-src$/.test(event.effectiveDirective) || !reportURL) return;
      try {
        const blocked = new URL(event.blockedURI);
        frameBlocked ||= blocked.origin === reportURL.origin && blocked.pathname === reportURL.pathname;
      } catch { /* Ignore unrelated policy events. */ }
    }
    try {
      notify('progress', 'البحث عن التقرير في قائمة نور.');
      const openReport = supported && sourceDocuments().find(doc => supported.test(doc.location.pathname));
      const entry = !openReport && await findReportEntry(id).catch(error => {
        if (id !== 'students') throw error;
        return null;
      });
      let url = openReport ? officialURL(openReport.location.href) : entry?.url;
      signal.throwIfAborted();
      if (supported && (!url || !supported.test(url.pathname))) {
        url = new URL('/Noor/EduWaveK12Portal/ReportPages/Elementary/StudentInfoReport.aspx', location.origin);
      }
      if (!url) throw new NoorActionRequired('لم يظهر التقرير ضمن قوائم صلاحية نور الحالية. تحقّق من الدور المفعّل في نور.');
      const matchesReport = path => supported ? supported.test(path) : path.toLowerCase() === url.pathname.toLowerCase();
      reportURL = url;
      document.addEventListener('securitypolicyviolation', noteFramePolicy);
      frame.dataset.taqareeriReport = 'true';
      const menuPostback = entry?.url === url && menuCommand(entry.node);
      if (!menuPostback) frame.src = url.href;
      document.body.append(frame);
      if (menuPostback && !submitMenuLink(entry, frame.name)) frame.src = url.href;
      let requested = false;
      let requestTime = 0;
      let viewerRequested = false;
      let attemptedExports = 0;
      let lastExport = -Infinity;
      let nextPage = 0;
      let exportRemaining = false;
      const signatures = new Set();
      const selectedFilters = new Set();
      phase = 'فتح صفحة التقرير وزر العرض';
      notify('progress', 'تم العثور على التقرير. جاري تجهيز الكشف من نور.', 100 / 3);
      for (;;) {
        await new Promise(resolve => setTimeout(resolve, 250));
        signal.throwIfAborted();
        if (frameBlocked) throw new NoorActionRequired('سياسة الأمان في نور منعت تضمين هذا التقرير. افتح نتيجته في صفحة نور الأصلية.');
        const doc = frame.contentDocument;
        if (!doc || doc.readyState === 'loading' || !doc.location || doc.location.href === 'about:blank') continue;
        if (doc.location.origin !== location.origin || !matchesReport(doc.location.pathname)) {
          throw new NoorActionRequired('أعاد نور توجيه الكشف. افتح التقرير من القائمة بعد التحقق من الجلسة والصلاحية.');
        }
        const documents = viewerDocuments(doc);
        const reports = matchingTables(patterns, documents);
        if (!exportRemaining && reports.length === 1) {
          const page = clean(documents.map(page => page.querySelector('[id$="_CurrentPage"]')?.value).find(Boolean));
          const pages = clean(documents.map(page => page.querySelector('[id$="_TotalPages"]')?.textContent).find(Boolean));
          if (page && pages && (!/^\d+$/.test(key(page)) || !/^\d+$/.test(key(pages)))) {
            throw Error('تعذّر تحديد صفحة التقرير في نور.');
          }
          const current = Number(key(page) || 1);
          const total = Number(key(pages) || 1);
          if (nextPage && current !== nextPage) continue;
          const report = reports[0];
          if (!firstReport) firstReport = { ...report, rows: [] };
          else if (report.headings.join('\n') !== firstReport.headings.join('\n')) throw Error('تغيرت أعمدة كشف نور بين الصفحات.');
          const signature = JSON.stringify(report.rows);
          if (signatures.has(signature)) throw Error('تكررت صفحة من كشف نور.');
          signatures.add(signature);
          firstReport.rows.push(...report.rows);
          pagesRead.push(current);
          lastPage = total;
          const next = documents.flatMap(page => [...page.querySelectorAll('input[type=image], input[type=button], button, a')]).find(control =>
            control.getClientRects().length && !control.disabled && control.getAttribute('aria-disabled') !== 'true'
            && /^(?:next page|الصفحه التاليه)$/i.test(key(control.title || control.getAttribute('aria-label') || control.alt || control.textContent)));
          if (current < total && next && pagesRead.length < 50) {
            nextPage = current + 1;
            phase = 'قراءة الصفحة ' + nextPage + ' من ' + total;
            notify('progress', 'قُرئت ' + pagesRead.length + ' من ' + total + ' صفحات. جاري قراءة الصفحة ' + nextPage + '.',
              100 * (2 + pagesRead.length / total) / 3);
            next.click();
            continue;
          }
          if (current === total || !viewerCommands(documents).exportURL) break;
          exportRemaining = true;
        }
        if (requested && /^(?:لا توجد بيانات للعرض|لا توجد بيانات حسب معايير البحث)$/u.test(key(doc.querySelector('[id$="_lblMessage"]')?.textContent))) {
          throw Error('أعاد نور كشفًا فارغًا بإعدادات التقرير الحالية.');
        }
        const commands = viewerCommands(documents);
        if (commands.exportURL && attemptedExports < 3 && performance.now() - lastExport >= 1600) {
          attemptedExports++;
          lastExport = performance.now();
          phase = 'قراءة التصدير الرسمي في نور';
          notify('progress', 'ظهر عارض نور. الإضافة تقرأ التصدير الرسمي تلقائيًا.', 85);
          try { return await reportWorkbook(commands.exportURL, patterns, signal); }
          catch (error) {
            signal.throwIfAborted();
            exportError = error.message;
          }
          continue;
        }
        if (requested) {
          if (!viewerRequested && commands.pendingLoad && performance.now() - requestTime > 2000) {
            viewerRequested = requestViewerLoad(doc, commands.pendingLoad, matchesReport);
            if (viewerRequested) {
              phase = 'تحميل محتوى عارض التقارير';
              notify('progress', 'الإضافة تطلب تحميل محتوى عارض نور.', 65);
            }
          }
          if (exportError && attemptedExports >= 3) throw Error(exportError);
          continue;
        }
        const view = reportViewControl(doc, Boolean(supported) || id === 'results' || insights);
        if (!view) continue;
        const form = view.form || view.closest('form');
        const filters = [...form?.querySelectorAll('select') ?? []].filter(select =>
          select.getClientRects().length && !select.disabled && /^(?:اختر|حدد)(?:\s|$)/u.test(optionLabel(select.selectedOptions[0])));
        if (filters.length) {
          const select = filters[0];
          const fieldKey=select.name||select.id;
          const choice = safeFilterChoice(select) || (insights&&fieldKey&&!selectedFilters.has(fieldKey)?await chooseFilter(select):null);
          if (choice && fieldKey && !selectedFilters.has(fieldKey)) {
            if(!select.isConnected||!select.contains(choice))throw Error('تغيرت خيارات نور. أعد طلب التقرير.');
            selectedFilters.add(fieldKey);
            select.value = choice.value;
            notify('progress', 'اختيار معيار التقرير المتاح في نور: ' + clean(choice.textContent) + '.', 40);
            select.dispatchEvent(new Event('change', { bubbles: true }));
            continue;
          }
          const required = filters.map(select => clean(select.labels?.[0]?.textContent ||
            select.closest('td')?.previousElementSibling?.textContent)).filter(Boolean);
          throw new NoorActionRequired(required.length
            ? 'يحتاج التقرير تحديد: ' + required.join('، ') + '. افتح صفحة التقرير لاختيارها.'
            : 'يحتاج التقرير بعض المعايير. افتح صفحة التقرير لاختيارها.');
        }
        requested = true;
        requestTime = performance.now();
        phase = 'انتظار نتيجة العرض من نور';
        notify('progress', 'تم فتح صفحة التقرير. جاري طلب عرض الكشف.', 50);
        activateReportView(view, frame);
      }
      const partial = lastPage > pagesRead.length;
      return { ...firstReport, partial, coverage: partial
        ? 'تمت قراءة ' + pagesRead.length + ' من ' + lastPage + ' صفحات كشف نور.'
        : 'من نتيجة كشف نور بإعدادات التقرير الحالية.' };
    } catch (error) {
      if (firstReport?.rows.length && !operation.signal.aborted) {
        return { ...firstReport, partial: true, coverage: 'تمت قراءة ' + pagesRead.length + ' من ' + lastPage + ' صفحات كشف نور؛ تعذّر إكمال الباقي.' };
      }
      if (signal.aborted && !operation.signal.aborted) throw Error('انتهت مهلة نور عند ' + phase + '.' + (exportError ? ' ' + exportError : ''));
      throw error;
    } finally {
      document.removeEventListener('securitypolicyviolation', noteFramePolicy);
      frame.remove();
      if (reportJob?.controller === operation) reportJob = undefined;
    }
  }

  const openRosterMessage = 'اعرض كشفًا واحدًا يضم اسم الطالب والصف والفصل في نور.';
  function gradeName(value) {
    return ({ '0730': 'أول متوسط', '0830': 'ثاني متوسط', '0930': 'ثالث متوسط' })[value.padStart(4, '0')] ?? value;
  }
  async function roster(patterns) {
    if (!patterns) {
      const { students } = await exportGuidance('roster');
      return {
        rows: students.map(item => [item.name, gradeName(item.grade), item.section]),
        indices: [0, 1, 2],
        coverage: 'من ملف الإرشاد الطلابي للفصل الدراسي المحدد في نور.',
      };
    }
    const visible = matchingTables(patterns);
    if (visible.length > 1) throw new NoorActionRequired(openRosterMessage);
    return visible[0] ?? readNativeReport('students', patterns);
  }

  async function studentList() {
    const { rows, indices, coverage, partial } = await roster();
    show('أسماء الطلاب حسب الفصل', ['الطالب', 'الصف', 'الفصل'], rows.map(row => indices.map(index => row[index])),
      coverage ?? 'من صفوف الكشف المفتوح.', partial ? 'warning' : 'success');
  }

  async function reviewPlacement() {
    const { rows, indices, coverage, partial } = await roster();
    const reviewed = rows.map(row => {
      const [name, gradeText, sectionText] = indices.map(index => row[index]);
      const sectionKey = key(sectionText);
      let state = 'غير متحقق';
      if (/^(?:غير مسكن|بدون فصل|لم يتم (?:تسكينه|تعيينه على فصل))$/u.test(sectionKey)) state = 'غير مسكّن';
      else if (gradeText && sectionText && !/^[-–—]+$/.test(sectionKey)) state = 'مسكّن';
      return [name, gradeText, sectionText, state];
    });
    const pending = reviewed.filter(row => row[3] !== 'مسكّن');
    show('مراجعة تسكين الطلاب في نور', ['الطالب', 'الصف', 'الفصل', 'الحالة'], pending,
      pending.length + ' حالة للمراجعة من ' + reviewed.length + ' سجلًا. ' + (coverage ?? 'من صفوف الكشف المفتوح.'), partial ? 'warning' : 'success');
  }

  async function rosterSummary() {
    const { rows, indices: [, gradeIndex, sectionIndex], coverage, partial } = await roster();
    const classes = new Map();
    for (const row of rows) {
      const gradeText = row[gradeIndex] || '—';
      const sectionText = row[sectionIndex] || '—';
      const id = JSON.stringify([key(gradeText), key(sectionText)]);
      const entry = classes.get(id) ?? [gradeText, sectionText, 0];
      entry[2]++;
      classes.set(id, entry);
    }
    show('أعداد الطلاب حسب الفصل', ['الصف', 'الفصل', 'عدد الطلاب'], [...classes.values()],
      'إجمالي الطلاب: ' + rows.length + ' · عدد الفصول: ' + classes.size + '. ' + (coverage ?? 'من الكشف المفتوح.'), partial ? 'warning' : 'success');
  }

  async function guardians() {
    const { students, explicit } = await exportGuidance('contacts');
    show('أرقام التواصل من كشف نور', ['الطالب', 'الصف', 'الفصل', explicit ? 'جوال ولي الأمر' : 'الجوال المسجّل في الكشف'],
      students.map(item => [item.name, gradeName(item.grade), item.section, item.mobile || 'غير مسجّل']),
      explicit ? 'من عمود جوال ولي الأمر في ملف الإرشاد.' : 'يسمّي نور هذا العمود «الجوال» دون تحديد صاحب الرقم.');
  }

  const absenceDate = /^(?:التاريخ|تاريخ الغياب|تاريخ الحضور|التاريخ الهجري|اليوم والتاريخ)$/;
  const absenceState = /^(?:الحاله|نوع الحاله|نوع الغياب|حاله الغياب|حاله الحضور|الغياب)$/;
  async function reportForDay() {
    const value = day.value;
    if (!value) throw new NoorActionRequired('اختر تاريخ الغياب أولًا.');
    const { headings, rows, indices: [dateIndex, stateIndex], coverage, partial } =
      await reportFromNoor('attendance', [absenceDate, absenceState]);
    const [year, month, date] = value.split('-').map(Number);
    const hijri = Object.fromEntries(new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'Asia/Riyadh',
    }).formatToParts(new Date(value + 'T12:00:00+03:00')).map(part => [part.type, Number(part.value)]));
    let readable = 0;
    const filtered = rows.filter(row => {
      const matchedDate = [...key(row[dateIndex]).matchAll(/(?<!\d)(\d{1,4})[\/-](\d{1,2})[\/-](\d{1,4})(?!\d)/g)]
        .some(([, first, middle, last]) => {
          const [a, b, c] = [first, middle, last].map(Number);
          const [y, m, d] = a > 999 ? [a, b, c] : [c, b, a];
          if (y < 1300 || m < 1 || m > 12 || d < 1 || d > 31) return false;
          readable++;
          return y === year && m === month && d === date || y === hijri.year && m === hijri.month && d === hijri.day;
        });
      return matchedDate && /غياب|غائب|غايب/.test(key(row[stateIndex]));
    });
    if (!readable) throw Error('تعذّرت قراءة تواريخ الغياب من الكشف المفتوح.');
    show('الغياب في ' + value, headings, filtered,
      filtered.length + ' حالة غياب مطابقة للتاريخ. ' + (coverage ?? 'من صفوف التقرير المفتوح.'), partial ? 'warning' : 'success');
  }

  function gradeGrid(table, studentHeading) {
    if (table.querySelector('table')) return null;
    const lines = [...table.rows];
    const start = lines.slice(0,12).findIndex(row => [...row.cells].some(cell => studentHeading.test(key(cell.textContent))));
    if (start < 0) return null;
    const anchor = [...lines[start].cells].find(cell => studentHeading.test(key(cell.textContent)));
    let depth = Math.max(1, anchor.rowSpan);
    while (start+depth<lines.length && depth<6 && [...lines[start+depth].cells].every(c=>c.tagName==='TH')) depth++;
    const headings = [], leafLabels = [], occupied = [];
    for (let i=0; i<depth; i++) {
      const row = lines[start+i];
      if (!row) return null;
      let col = 0;
      for (const cell of row.cells) {
        while (occupied[col]>i) col++;
        const label = clean(cell.textContent);
        for (let k=0; k<cell.colSpan; k++,col++) {
          occupied[col] = i + cell.rowSpan;
          if(label) leafLabels[col]=label;
          headings[col] = [headings[col], label].filter(Boolean).join(' / ');
        }
      }
    }
    if(lines.slice(start+depth).some(row=>row.cells.length>1 && (row.cells.length!==headings.length || [...row.cells].some(c=>c.colSpan!==1 || c.rowSpan!==1)))) {
      throw Error('توجد صفوف بأعمدة غير متطابقة في الكشف.');
    }
    const rows = lines.slice(start+depth).filter(row => row.cells.length===headings.length &&
      [...row.cells].every(cell=>cell.colSpan===1 && cell.rowSpan===1)).map(row=>[...row.cells].map(cell=>{
      const input = cell.querySelector('input[type=text],input[type=number],input:not([type]),textarea,select');
      const status = cell.querySelector('[title],[aria-label],img[alt]');
      const marker = clean([cell.title, status?.title, status?.getAttribute('aria-label'), status?.alt, cell.textContent].join(' '));
      if (/(^|\s)(غ|غائب[ةه]?|غياب|متغيب[ةه]?)(\s|$)/.test(key(marker))) return clean(cell.textContent) || 'غائب';
      if (input) return clean(input.value) || (input.tagName==='SELECT' ? clean(input.selectedOptions[0]?.text) : '');
      return clean(cell.textContent) || (status || cell.querySelector('input:checked') ? '—' : '');
    }));
    return rows.length ? {headings,leafLabels,rows} : null;
  }


  function displayGradeAudit(missing,note,kind='success'){
    const sort = new Intl.Collator('ar',{numeric:true});
    missing.sort((a,b)=>sort.compare(a[1],b[1]) || sort.compare(a[2],b[2]) || sort.compare(a[3],b[3]) || sort.compare(a[0],b[0]));
    show('تقرير متابعة الدرجات غير المرصودة',['اسم الطالب','الصف','الفصل','المادة','العدد','بنود التقييم غير المرصودة'],missing,note,kind,false,true);
  }

  function autoGrades(analysis){
    activeReport=undefined;
    const area=globalThis.TaqareeriGradeReader({element,button,clean,key,dialog,results,notify,officialURL,
      reportIndexURL,menuCommand,destination,sourceDocuments,gradeGrid,analysis,display:displayGradeAudit});
    area.addEventListener('restart',()=>autoGrades(analysis),{once:true});
  }

  async function teacherForm(columns) {
    const { rows, indices, coverage, partial } = await roster();
    const named = rows.map(row => indices.map(index => row[index])).filter(row => row[0]);
    show(columns.length === 1 ? 'كشف رصد درجة الاختبار' : 'كشف متابعة الطلاب',
      ['م', 'اسم الطالب', 'الصف', 'الفصل', ...columns],
      named.map((row, index) => [index + 1, ...row, ...columns.map(() => '')]),
      'كشف للتعبئة. ' + (coverage ?? 'من صفوف الكشف المفتوح.'), partial ? 'warning' : 'success', columns.length > 1);
  }

  const nativeButton = (label, id) => button(label, local(() => openNative(id)));
  const distribution = card('توزيع الطلاب على الفصول', '▦', 'distribution', 'اعرض الصف والفصل لكل طالب في كشف نور.');
  distribution.append(button('جلب كشف الطلاب', local(studentList)));
  const placement = card('التحقق من التسكين', '✓', 'check', 'راجع الطلاب الذين يظهرون بلا فصل أو يتعذر التحقق من فصلهم.');
  placement.append(button('مراجعة التسكين في نور', local(reviewPlacement)));
  const students = card('الطلاب والفصول', '☷', 'classes', '');
  students.append(button('أعداد الطلاب حسب الفصل', local(rosterSummary)),
    button('أرقام أولياء الأمور من الكشف', local(guardians)));

  const attendance = card('الغياب والانضباط', '◷', 'attendance', '');
  const day = element('input', null, { type: 'date', 'aria-label': 'تاريخ الغياب' });
  attendance.append(button('جلب كشف الغياب للفترة', local(() => displayNativeReport('attendance', 'كشف الغياب للفترة', [student, absenceDate, absenceState]))),
    nativeButton('معايير كشف الغياب', 'attendance'), nativeButton('الغياب والتأخر', 'late'),
    day, button('غياب يوم من الكشف', local(reportForDay)), nativeButton('إنذارات الغياب', 'warnings'),
    nativeButton('شهادات الانضباط', 'discipline'), nativeButton('السلوك ورصد السلوك الإيجابي', 'behavior'));

  const guidance = card('الإرشاد الطلابي', '◇', 'guidance', '');
  const visitDate = /^(?:تاريخ الزياره|التاريخ|التاريخ الهجري)$/;
  const visitPurpose = /^(?:الغرض من الزياره|سبب الزياره)$/;
  guidance.append(nativeButton('متابعة الحالات', 'counseling'),
    button('جلب سجل زيارات أولياء الأمور', local(() => displayNativeReport('visits', 'سجل زيارات أولياء الأمور', [visitPurpose, visitDate]))),
    nativeButton('معايير سجل الزيارات', 'visits'),
    button('تصدير ملف الإرشاد من نور', local(exportGuidance)));

  async function exportGuidance(mode = 'download', requestedTerm = '') {
    if (reportJob) throw new NoorActionRequired('توجد عملية جارية في نور.');
    const controller = new AbortController();
    reportJob = { controller, cancelOnClose: true };
    const picker = element('label', 'الفصل الدراسي ');
    try {
      notify('progress', 'جاري قراءة فصول تقرير الإرشاد من نور.', 10);
      const current = guidanceForm(document);
      const entry = current ? null : await findReportEntry('guidance');
      controller.signal.throwIfAborted();
      if (!current && !entry?.url) throw new NoorActionRequired('لم يظهر تقرير الإرشاد ضمن قوائم نور المتاحة.');
      let pageURL = new URL(location.href);
      let doc = document;
      if (!current) {
        let url = entry.url;
        const options = { mode: 'same-origin', credentials: 'same-origin',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]) };
        const argument = menuCommand(entry.node);
        if (argument) {
          const menuForm = entry.node.closest('form');
          if (!menuForm) throw Error('تعذّرت قراءة نموذج قائمة نور.');
          url = officialURL(menuForm.getAttribute('action') || entry.base.href, entry.base);
          if (!url) throw Error('تعذّرت قراءة عنوان قائمة نور.');
          options.method = 'POST';
          options.body = new URLSearchParams(new FormData(menuForm));
          options.body.set('__EVENTTARGET', 'OperationOnMenu');
          options.body.set('__EVENTARGUMENT', argument);
        }
        const response = await fetch(url, options);
        if (!response.ok || !officialURL(response.url)) throw Error('تعذر تحميل نموذج الإرشاد من نور.');
        pageURL = new URL(response.url);
        doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      }
      const form = guidanceForm(doc);
      let chosen = requestedTerm || form?.term.selectedOptions[0]?.value;
      if (form) {
          const { term, submit } = form;
          const options = [...term.options].filter(o => o.value && !o.disabled && !/اختر|حدد|لا يوجد/.test(optionLabel(o)));
          if (options.length) {
            if (!options.some(option => option.value === chosen)) chosen = undefined;
            if (mode === 'placement' && !chosen && options.length > 1) {
              return { terms: options.map(option => ({ value: option.value, label: clean(option.textContent) })) };
            }
            if (!chosen && options.length > 1) {
              const select = element('select');
              select.append(element('option', 'اختر الفصل الدراسي', { value: '' }));
              for (const option of options) select.append(element('option', clean(option.textContent), { value: option.value }));
              picker.append(select);
              dialog.querySelector('.dialog-top').append(picker);
              picker.className = 'term-picker';
              select.focus();
              notify('warning', 'اختر الفصل الدراسي هنا لإكمال التصدير.');
              chosen = await new Promise((resolve, reject) => {
                select.onchange = () => resolve(select.value);
                controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true });
              });

            }
            const value = chosen || options[0].value;
            const nativeForm = submit.closest('form');
            const action = officialURL(nativeForm.getAttribute('action') || pageURL.href, pageURL);
            if (!action || !term.name) throw Error('تعذّر تحديد نموذج تصدير ملف الإرشاد في نور.');
              const data = new URLSearchParams(new FormData(nativeForm));
              data.set(term.name, value);
              const script = [submit.getAttribute('href'), submit.getAttribute('onclick')].join(' ');
              const target = /(?:__doPostBack\(|WebForm_PostBackOptions\()\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]/.exec(script);
              if (target) {
                data.set('__EVENTTARGET', target[1]);
                data.set('__EVENTARGUMENT', target[2]);
              } else if (submit.name && submit.type === 'image') {
                data.set(submit.name + '.x', '1');
                data.set(submit.name + '.y', '1');
              } else if (submit.name) data.set(submit.name, submit.value || '');
              else throw Error('تعذّر تحديد أمر تصدير ملف الإرشاد في صفحة نور.');
              const response = await fetch(action, { method: 'POST', body: data, credentials: 'same-origin',
                mode: 'same-origin', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]) });
              if (!response.ok || /text\/html/i.test(response.headers.get('content-type') || '')) throw Error('أعاد نور صفحة أو رسالة خطأ عند طلب ملف الإرشاد. تحقق من الفصل الدراسي والجلسة.');
              const blob = await response.blob();
              const bytes = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
              const ext = bytes[0] === 208 && bytes[1] === 207 ? 'xls' : bytes[0] === 80 && bytes[1] === 75 ? 'xlsx' : '';
              if (!ext) throw Error('لم يصل ملف Excel من نور. تحقق من الفصل الدراسي.');
              const file = new File([blob], 'StudentGuidance.' + ext);
              if (mode === 'contacts') return globalThis.TaqareeriPlacementWorkbook(file, { contacts: true });
              if (mode === 'placement') {
                const result = await globalThis.TaqareeriPlacementWorkbook(file, { context: true });
                return { ...result, term: clean(options.find(option => option.value === value)?.textContent) };
              }
              if (mode !== 'download') return { students: await globalThis.TaqareeriPlacementWorkbook(file) };
              const url = URL.createObjectURL(file);
              element('a', null, { href: url, download: file.name }).click();
              setTimeout(() => URL.revokeObjectURL(url), 10000);
              notify('success', 'تم استلام ملف الإرشاد وبدء تنزيله.');
              return;
          }
      }
      throw Error('تعذّرت قراءة الفصل الدراسي وزر تصدير ملف الإرشاد من نور.');
    } finally {
      picker.remove();
      reportJob = undefined;
    }
  }

  function guidanceForm(doc) {
    if (!key(doc.body?.textContent).includes(key('البيانات الخاصة بالإرشاد الطلابي'))) return null;
    for (const form of doc.forms) {
      const submit = [...form.querySelectorAll('button,input[type=submit],input[type=button],input[type=image],a')].find(
        node => key(node.value || node.textContent || node.alt || node.title) === 'تصدير');
      const fields = [...form.querySelectorAll('select:not(:disabled)')];
      const term = fields.find(node => /semester|term/i.test(node.name + node.id) ||
        [...node.options].some(option => /الفصل الدراسي/.test(option.textContent))) || (fields.length === 1 && fields[0]);
      if (term && submit) return { term, submit };
    }
    return null;
  }

  const grades = card('الدرجات', '▤', 'grades', 'فحص بنود التقييم لكل مادة حسب الصف والفصل والفترة.');
  grades.append(button('درجات الطلاب غير المرصودة', local(autoGrades)));
  const exams = card('المتابعة', '▦', 'exams', 'جلب أسماء الطلاب وفصولهم من نور لإعداد كشف المتابعة.');
  exams.append(button('كشف متابعة الطلاب', local(() => teacherForm(['الواجبات', 'المشاركة', 'المشاريع', 'الحضور']))));

  globalThis.TaqareeriNoorInsights?.install({element,button,grades,exams,attendance,local,key,show,reportFromNoor:async(id,patterns)=>{
      const current=matchingTables(patterns);
      if(current.length===1){
        const doc=current[0].owner;
        if(!doc?.querySelector('[id$="_TotalPages"],[href*="Page$"],[onclick*="Page$"]'))return current[0];
      }
      return readNativeReport(id,patterns);
    },
    autoGrades,results,notify,student,course,grade,section,skill,level,headerOptions});
  const integration = card('التحقق من الاتصال بين مدرستي ونور', '⇄', 'integration');
  const indicator = element('p', 'بانتظار فحص الاتصال', { class: 'placement-link-state', role: 'status' });
  const check = button('فحص الاتصال', async () => {
    check.disabled = true;
    indicator.dataset.state = 'checking';
    indicator.textContent = 'جاري التحقق من اتصال المنصتين…';
    try {
      if (!globalThis.chrome?.runtime?.id) throw Error('Extension context invalidated');
      const result = await chrome.runtime.sendMessage({ type: 'taqareeri:noor:check-connection' });
      if (!result?.ok) throw Error(result?.error || 'تعذّر الحصول على نتيجة الفحص. حدّث صفحة نور.');
      indicator.dataset.state = 'connected';
      indicator.textContent = 'متصل · تقاريري تستجيب في نور ولوحة المدرسة في مدرستي';
    } catch (error) {
      indicator.dataset.state = 'error';
      indicator.textContent = /extension context invalidated/i.test(error.message)
        ? 'انقطع اتصال صفحة نور بالإضافة. حدّث صفحة نور ثم أعد الفحص.' : error.message;
    } finally {
      check.disabled = false;
    }
  });
  integration.append(indicator, check);
  attendance.append(nativeButton('التأخر والاستئذان في شؤون المعلمين', 'staff'));
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || sender.tab) return;
    if (message?.type !== 'taqareeri:noor:read-placement-roster') return;
    exportGuidance('placement', message.term).then(result => {
      notify(result.terms ? 'warning' : 'success', result.terms ? 'اختر الفصل الدراسي في مدرستي.' : 'تم جلب ملف الإرشاد وإرسال الطلاب إلى شاشة التسكين.');
      respond({ ok: true, ...result });
    }, error => {
      notify(error instanceof NoorActionRequired ? 'warning' : 'error', error.message);
      respond({ ok: false, error: error.message });
    });
    return true;
  });
};
