globalThis.TaqareeriComparison = (shadow, school, mode) => {
  const weekly = mode === 'weeks';
  const title = weekly ? 'مقارنة الأسابيع' : 'مقارنة أداء المعلمين';
  const measures = { homework: 'الواجبات', tests: 'الاختبارات', activities: 'الأنشطة', objectives: 'الأهداف', resources: 'الوسائل' };
  const css = `
    .cmp {color:#163b41;font-variant-numeric:tabular-nums}
    .cmp .cmp-top {display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:12px 0}
    .cmp .cmp-identity {display:flex;align-items:center;gap:12px;overflow-wrap:anywhere;flex:1}
    .cmp .cmp-logo {width:24mm;height:16mm;object-fit:contain}
    .cmp .cmp-top {break-inside:avoid;break-after:avoid}
    .cmp .cmp-cards {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}
    .cmp .cmp-card {background:#e2f4ef;color:#0a6557;border-radius:12px;padding:12px 16px}
    .cmp .cmp-card:first-child {background:linear-gradient(120deg,#0d736a,#113c43);color:white}
    .cmp .cmp-card:nth-child(3) {background:#eaf1ff;color:#30558c}
    .cmp .cmp-card:last-child {background:#fff1df;color:#884612}
    .cmp .cmp-card b {display:block;font-size:1.65em;line-height:1.3}
    .cmp table {width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed;background:white;overflow-wrap:anywhere}
    .cmp table :is(td,th) {position:static;padding:9px 4px;text-align:center;vertical-align:middle;border:0;border-bottom:1px solid #dbe7e6;line-height:1.45}
    .cmp table thead th {background:#17494f;color:white;font-weight:bold}
    .cmp table tbody tr:nth-child(even)>* {background:#f2f8f7}
    .cmp table tr>:first-child {width:23%;text-align:right;padding-inline-start:9px}
    .cmp table tr>:nth-child(2) {width:22%}
    .cmp small {display:block;color:#526c73;font-size:.86em}
    .cmp .cmp-bar {display:flex;gap:5px;align-items:center;direction:ltr;padding:0 4px}
    .cmp .cmp-bar b {width:4em;color:#09675d}
    .cmp svg {display:block;min-width:0;width:100%}
    .cmp .cmp-bar svg {height:10px;flex:1}
    .cmp .cmp-trend {border:1px solid #d3e4e1;border-radius:12px;padding:12px;margin:12px 0;background:white;break-inside:avoid}
    .cmp .cmp-trend svg {height:auto;max-height:210px}
    .cmp .cmp-caption {font-size:.92em;margin:8px 0;color:#456269}
    .cmp .cmp-partial {color:#904807;font-weight:bold}
    .cmp tr {break-inside:avoid}
    .cmp thead {display:table-header-group}
    .cmp * {print-color-adjust:exact;-webkit-print-color-adjust:exact}
  `;
  const panel = document.createElement('dialog');
  panel.dir = 'rtl';
  panel.className = 'cmp-panel';
  panel.innerHTML = `<style>${css}
    .cmp-panel button.cmp-count {all:unset;cursor:pointer;color:inherit;font:inherit}
    .cmp-panel button.cmp-count:is(:hover,:focus-visible) {text-decoration:underline;text-underline-offset:3px}
    .cmp-panel .cmp-detail {width:min(950px,94vw)}
    .cmp-panel .cmp-detail .cmp table {min-width:620px}
    .cmp-panel .toolbar {padding:12px;background:white;border:1px solid #d5e6e3;border-radius:12px;margin-bottom:10px}
    .cmp-panel .toolbar label {display:flex;align-items:center;gap:6px}
    .cmp-panel .cmp-output {overflow:auto}
    .cmp-panel .cmp table {min-width:790px}
    .cmp-panel progress {width:100%;accent-color:#0e7669}
    .cmp-panel [hidden]{display:none!important}
    @media(max-width:700px){.cmp-panel .cmp-cards{grid-template-columns:1fr 1fr}}
    </style><header><h1>${title}</h1><button>إغلاق</button></header>
    <section class="body">
    <div class="toolbar">
      <label>من <select id="from"></select></label><label>إلى <select id="to"></select></label>
      <label><input type="checkbox" id="deep">تضمين عناصر الدروس (يستغرق وقتًا أطول)</label>
      <button id="run" class="primary">جلب المقارنة</button><button hidden id="stop">إيقاف</button>
    </div>
    <progress hidden max="100" aria-label="تقدم الجلب"></progress><p role="status"></p>
    <div class="toolbar" id="options" hidden>
      <label id="find" ${weekly ? 'hidden' : ''}>بحث بالاسم <input type="search"></label>
      <label>المؤشر <select id="metric"></select></label>
      <label><input type="checkbox" id="show-school" checked>إظهار اسم المدرسة</label>
      <input id="school" aria-label="اسم المدرسة" placeholder="اكتب اسم المدرسة" maxlength="160">
      <label><input type="checkbox" id="show-logo">إظهار شعار وزارة التعليم</label>
      <label>اتجاه الطباعة <select id="orientation"><option value="portrait">عمودي</option><option value="landscape">أفقي</option></select></label>
      <button id="print">طباعة أو حفظ PDF</button>
    </div><div class="cmp-output"><div class="cmp"></div></div></section>`;
  shadow.append(panel);
  const get = selector => panel.querySelector(selector);
  const output = get('.cmp');
  const status = get('[role=status]');
  const today = school.localDate();
  const sunday = school.shiftDate(today, -school.weekday(today));
  let active, report, calendarRequest;
  let schoolWeeks = [];
  const weekNames = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
    'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر'];
  async function populateWeeks() {
    const request = calendarRequest = {};
    const run = get('#run');
    run.disabled = true;
    status.textContent = 'قراءة الأسابيع الدراسية…';
    try {
      const calendar = await chrome.runtime.sendMessage({type:'taqareeri:weekly-calendar'});
      if (calendarRequest !== request) return;
      const term = calendar?.term;
      if (!term?.start || !term.end) throw Error();
      const id = [...new URL(location.href).searchParams].find(([key])=>key.toLowerCase()==='schoolid')?.[1] ?? '';
      let manual;
      try { manual = localStorage.getItem('taqareeri.week-start.v2:' + term.start + ':' + id); } catch {}
      const first = /^\d{4}-\d\d-\d\d$/.test(manual) ? manual : term.start;
      schoolWeeks = [];
      let start = school.shiftDate(first,-school.weekday(first));
      for (; manual ? schoolWeeks.length < weekNames.length : start <= term.end; start = school.shiftDate(start,7)) {
        if (term.closedWeeks?.includes(start)) continue;
        const dates = school.weekdays.map((_,i)=>school.shiftDate(start,i)).filter(date =>
          !term.holidays?.some(h=>date>=h.start && date<=h.end));
        if (!dates.length) continue;
        const number = schoolWeeks.length + 1;
        schoolWeeks.push({start, dates, number, name:'الأسبوع ' + (weekNames[number-1] ?? number)});
      }
      if (!schoolWeeks.length) throw Error();
      const current = Math.max(0,schoolWeeks.findLastIndex(w=>w.start<=sunday));
      for (const field of ['#from','#to']) {
        const select = get(field);
        select.replaceChildren(...schoolWeeks.map(w=>new Option(w.name,w.start)));
        select.selectedIndex = field === '#from' ? Math.max(0,current-1) : current;
      }
      get('#from').onchange = () => {
        if (get('#from').value > get('#to').value) get('#to').value = get('#from').value;
      };
      status.textContent = '';
      run.disabled = false;
    } catch {
      if (calendarRequest === request) {
        status.textContent = 'تعذّرت قراءة التقويم. اضغط لإعادة المحاولة.';
        run.disabled = false;
        schoolWeeks = [];
      }
    }
  }
  function stats(name) {
    return { name, total: 0, ready: 0, sync: 0, async: 0, failed: 0, days: 0, other: 0,
      fields: Object.fromEntries(Object.keys(measures).map(key => [key, { known: 0, used: 0 }])) };
  }
  function record(target, day, details, week, date) {
    target.days++;
    if (day.error && !day.empty) { target.failed++; return; }
    day.periods.forEach((lesson, slot) => {
      if (!lesson || school.breakPeriod(day, slot)) return;
      const activity = /^(?:\(نشاط\)|نشاط|النشاط|حصة النشاط|نشاط طلابي)$/.test((lesson.subject || lesson.calendarSubject || '').trim());
      if (!activity && !['prepared','sync','async','unprepared'].includes(lesson.state)) { target.failed++; return; }
      target.total++;
      if (!activity && lesson.state === 'unprepared') {
        if (!weekly) {
          target.missing ??= [];
          target.missing.push({week, date, slot, classroom:lesson.classroom, subject:lesson.subject});
        }
        return;
      }
      target.ready++;
      if (activity || lesson.state === 'prepared') target.other++;
      else target[lesson.state]++;
      const values = details?.get(day.links?.[slot]);
      if (!values) return;
      for (const [key, field] of Object.entries(target.fields)) {
        if (!Number.isInteger(values[key]) || values[key] < 0) continue;
        field.known++;
        if (values[key] > 0) field.used++;
      }
    });
  }
  function ratio(row, key) {
    const { used, known } = row.fields[key] ?? { used: row[key], known: row.total };
    return known ? used * 100 / known : null;
  }
  const percent = value => value == null ? '—' : Number(value.toFixed(1)) + '%';
  function add(parent, tag, value, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value != null) node.textContent = value;
    parent.append(node);
    return node;
  }
  function trend(rows, metric) {
    const box = add(output,'div',null,'cmp-trend');
    add(box,'strong',report.labels[metric] + ' حسب رقم الأسبوع');
    const points = rows.map(row => ratio(row, metric));
    const step = Math.max(1, Math.ceil(rows.length / 9));
    const x = i => 62 + 776 * i / Math.max(1, rows.length - 1);
    const y = n => 145 - n * 1.15;
    let graph = [0,50,100].map(n => `<path d="M45 ${y(n)}H880" stroke="#dce8e7"/><text x="20" y="${y(n)+5}">${n}%</text>`).join('');
    points.forEach((n,i) => {
      const label = i % step === 0 || i === rows.length - 1 && i % step > step / 2;
      if (label) graph += `<text x="${x(i)}" y="173">${rows[i].number}</text>`;
      if (n == null) return;
      if (i && points[i-1] != null) graph += `<path d="M${x(i-1)} ${y(points[i-1])}L${x(i)} ${y(n)}" stroke="#0c9482" stroke-width="3"/>`;
      graph += `<circle cx="${x(i)}" cy="${y(n)}" r="5" fill="#087969" stroke="white"/>`;
      if (label) graph += `<text x="${x(i)}" y="${y(n)-11}">${percent(n)}</text>`;
    });
    box.insertAdjacentHTML('beforeend', `<svg dir="ltr" viewBox="0 0 900 182" text-anchor="middle" font-size="14" fill="#234957" aria-label="تطور المؤشر الأسبوعي">${graph}</svg>`);
  }
  function render() {
    if (!report) return;
    const metric = get('#metric').value;
    const query = get('#find input').value.trim().replace(/[أإآ]/g,'ا');
    const rows = report.rows.filter(row => weekly || row.name.replace(/[أإآ]/g,'ا').includes(query));
    if (!weekly) rows.sort((a,b) => (ratio(b,metric) ?? -1) - (ratio(a,metric) ?? -1) || a.name.localeCompare(b.name,'ar'));
    output.replaceChildren();
    get('#print').disabled = !rows.length || !rows.some(r => r.total);
    if (!rows.length) { add(output,'p','لا توجد أسماء مطابقة.'); return; }
    const top = add(output,'div',null,'cmp-top');
    const identity = add(top,'div',null,'cmp-identity');
    if (get('#show-logo').checked) {
      const logo = add(identity,'img',null,'cmp-logo');
      logo.alt = 'شعار وزارة التعليم';
      logo.src = chrome.runtime.getURL('icons/ministry-of-education.png');
    }
    if (get('#show-school').checked) add(identity,'strong',get('#school').value.trim());
    add(top,'bdi',report.range);
    const sum = key => rows.reduce((n,row) => n + row[key],0);
    const total = sum('total'), ready = sum('ready');
    const cards = add(output,'div',null,'cmp-cards');
    for (const [label,value] of [['نسبة التحضير',percent(total ? ready*100/total : null)],['الحصص المقروءة',total],['محضّرة',ready],['غير محضّرة',total-ready]]) {
      add(add(cards,'div',label,'cmp-card'),'b',value);
    }
    if (report.warning || sum('failed')) add(output,'p',[report.warning,sum('failed') ? 'تغطية جزئية للخانات المعلّمة بالنجمة' : ''].filter(Boolean).join(' · '),'cmp-partial');
    if (weekly && rows.length > 1) trend(rows,metric);
    const table = add(output,'table');
    const header = table.createTHead().insertRow();
    const extra = report.deep ? Object.keys(measures) : [];
    for (const label of [weekly ? 'الأسبوع' : 'المعلم',report.labels[metric],'الحصص','محضّرة','غير محضّرة','متزامنة','غير متزامنة','أخرى ونشاط',...extra.map(k=>measures[k])]) add(header,'th',label);
    const body = table.createTBody();
    for (const row of rows) {
      const line = body.insertRow();
      const name = add(line,'th',row.name + (row.failed ? ' *' : ''));
      if (weekly) add(name,'small',row.dateLabel);
      if (!row.total) add(name,'small',row.failed ? 'تعذّرت القراءة' : 'بلا حصص');
      const bar = add(line.insertCell(),'div',null,'cmp-bar');
      const n = ratio(row,metric);
      add(bar,'b',percent(n));
      if (n != null) bar.insertAdjacentHTML('beforeend',`<svg viewBox="0 0 100 10" preserveAspectRatio="none"><rect width="100" height="10" rx="5" fill="#dbe9e7"/><rect width="${n}" height="10" rx="5" fill="#0c9181"/></svg>`);
      const counts = [row.total,row.ready,row.total-row.ready,row.sync,row.async,row.other];
      counts.forEach((count,index) => {
        const cell = line.insertCell();
        if (index === 2 && row.missing?.length) {
          const button = add(cell,'button',count,'cmp-count');
          button.title = 'عرض الحصص غير المحضّرة للمعلم ' + row.name;
          button.setAttribute('aria-label',button.title + ' (' + count + ')');
          button.onclick = () => showMissing(row);
        } else cell.textContent = row.total ? count : '—';
      });
      for (const key of extra) {
        const field = row.fields[key];
        const cell = line.insertCell();
        cell.textContent = field.known ? String(field.used) : '—';
      }
    }
    add(output,'p','نسب التحضير والمتزامن وغير المتزامن من إجمالي الحصص المقروءة. تشمل الحصص المحضّرة النشاط.','cmp-caption');
    if (report.deep) add(output,'p','تعرض أعمدة عناصر الدروس عدد الحصص التي تأكّد استخدام العنصر فيها. الشرطة تعني غياب بيانات مؤكدة.','cmp-caption');
  }
  async function load() {
    if (active) return;
    if (!schoolWeeks.length) return populateWeeks();
    const from = get('#from').value, to = get('#to').value;
    if (!from || !to || from > to || !/^\d{4}-/.test(from) || !/^\d{4}-/.test(to)) {
      status.textContent = 'اختر أسبوع نهاية يساوي أسبوع البداية أو يليه.';
      return;
    }
    const deep = get('#deep').checked;
    active = new AbortController();
    const {signal} = active;
    const progress = get('progress');
    const controls = panel.querySelectorAll('#run,#from,#to,#deep');
    controls.forEach(node => node.disabled = true);
    get('#options').hidden = true;
    output.replaceChildren();
    report = null;
    get('#stop').hidden = progress.hidden = false;
    progress.value = 0;
    try {
      const id = school.selectedSchoolId();
      if (!id) throw Error(school.schoolAccessMessage);
      const weeks = schoolWeeks.filter(w => w.start >= from && w.start <= to);
      const warnings = new Set();
      if (!weeks.length) throw Error('لا توجد أيام دراسة في الفترة المحددة.');
      status.textContent = 'قراءة قائمة المعلمين…';
      const roster = await school.loadTeachers(AbortSignal.any([signal,AbortSignal.timeout(15000)]));
      if (!roster.teachers.length) throw Error('تعذّرت قراءة قائمة المعلمين.');
      if (roster.incomplete) warnings.add('قائمة المعلمين غير مكتملة.');
      const results = weekly ? [] : roster.teachers.map(t=>stats(t.name));
      const fractions = weeks.map(()=>0);
      const schoolNames = new Set();
      let next = 0;
      async function readOne(index) {
        const {start,dates,name,number} = weeks[index];
        signal.throwIfAborted();
        if (school.selectedSchoolId() !== id) throw Error('تغيّرت المدرسة أثناء الجلب.');
        const update = (label,fraction) => {
          signal.throwIfAborted();
          fractions[index] = Math.max(fractions[index],fraction);
          const completed = fractions.filter(value=>value===1).length;
          status.textContent = `اكتمل ${completed} من ${weeks.length} · ${name} · ${label}`;
          progress.value = 100*fractions.reduce((sum,value)=>sum+value,0)/weeks.length;
        };
        const seen = new Set();
        const expected = roster.teachers.length * dates.length;
        update('قراءة الجداول',0);
        const rows = await school.readWeek(roster.teachers,dates,signal,(_,teacher,day)=>{
          seen.add(teacher + ':' + day);
          update(`الجداول ${seen.size} من ${expected}`,seen.size/expected*(deep ? .4 : .99));
        },()=>update('استكمال الأيام المتعثرة',deep ? .4 : .99),{
          directCalendar:true, verifySelectedDate:true, requirePreparation:true, includeSubjects:true,
          maxOpenSchedules:4, identifyComponents:globalThis.TaqareeriWeeklyComponents.lessonIdentifiers
        });
        const details = deep ? (await globalThis.TaqareeriWeeklyComponents(rows,signal,(done,total)=>{
          update(`عناصر الدروس ${done} من ${total}`,.4+.59*done/Math.max(1,total));
        })).details : null;
        if (weekly) {
          const group = stats(name);
          group.number = number;
          group.start = start;
          group.dateLabel = dates[0] + ' – ' + dates.at(-1);
          results[index] = group;
        }
        rows.forEach((row,i)=>row.days.forEach((day,dayIndex)=>{
          if (!day.error && day.schoolName?.trim()) schoolNames.add(day.schoolName.trim());
          record(results[weekly ? index : i],day,details,name,dates[dayIndex]);
        }));
        update('اكتملت القراءة',1);
      }
      async function worker() {
        while (next < weeks.length) await readOne(next++);
      }
      await Promise.all(Array.from({length:Math.min(5,weeks.length)},worker));
      signal.throwIfAborted();
      if (school.selectedSchoolId() !== id) throw Error('تغيّرت المدرسة أثناء الجلب.');
      const labels = {ready:'نسبة التحضير',sync:'نسبة المتزامن',async:'نسبة غير المتزامن'};
      if (deep) Object.assign(labels, measures);
      report = {rows:results, deep, labels, range:weeks.length === 1 ? weeks[0].name : weeks[0].name+' – '+weeks.at(-1).name, warning:[...warnings].join(' · ')};
      get('#metric').replaceChildren(...Object.entries(labels).map(([key,label])=>new Option(label,key)));
      get('#school').value = schoolNames.size === 1 ? schoolNames.values().next().value
        : roster.schoolName || school.currentSchoolName(id) || '';
      get('#find input').value = '';
      get('#options').hidden = false;
      status.textContent = results.some(r=>r.total) ? '' : 'لا توجد حصص مؤكدة في الفترة المحددة.';
      render();
    } catch (error) {
      status.textContent = signal.aborted ? 'أُوقف الجلب.' : error.message;
      active.abort();
    } finally {
      controls.forEach(node => node.disabled = false);
      get('#stop').hidden = progress.hidden = true;
      active = null;
    }
  }
  function showMissing(row) {
    const dialog = add(panel,'dialog',null,'cmp-detail');
    const heading = 'الحصص غير المحضّرة — ' + row.name;
    dialog.setAttribute('aria-label',heading);
    const header = add(dialog,'header');
    add(header,'h1',heading);
    add(header,'button','إغلاق').onclick = () => dialog.close();
    const body = add(dialog,'section',null,'body');
    const actions = add(body,'div',null,'toolbar');
    const print = add(actions,'button','طباعة أو حفظ PDF','primary');
    const notice = add(actions,'span');
    notice.setAttribute('role','status');
    const content = add(add(body,'div',null,'cmp-output'),'div',null,'cmp');
    content.append(output.querySelector('.cmp-top').cloneNode(true));
    if (row.failed) add(content,'p','التغطية جزئية. يشمل الكشف الحصص المؤكدة فقط.','cmp-partial');
    const table = add(content,'table');
    const head = table.createTHead().insertRow();
    for (const label of ['الأسبوع','اليوم','التاريخ','الحصة','الفصل','المادة']) add(head,'th',label);
    const rows = table.createTBody();
    const ordered = [...row.missing].sort((a,b)=>a.date.localeCompare(b.date) || a.slot-b.slot);
    for (const item of ordered) {
      const line = rows.insertRow();
      const values = [item.week, school.weekdays[school.weekday(item.date)], item.date,
        school.ordinals[item.slot] || item.slot+1, item.classroom, item.subject];
      for (const value of values) line.insertCell().textContent = value || '—';
      line.cells[2].dir = 'ltr';
    }
    print.onclick = () => printReport(content,heading,notice);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
  }

  get('#print').onclick = () => printReport(output,title,status);
  function printReport(content,heading,notice) {
    const paper = get('#orientation').value;
    const detailed = content === output && report.deep;
    const size = paper === 'portrait' && detailed ? 8 : 9.5;
    const styles = css + `
      @page {size:A4 ${paper};margin:10mm}
      body {padding-inline:1mm}
      h1 {color:#17494f;border-bottom:2pt solid #128578;padding-bottom:5pt}
      .cmp table {font-size:${size}pt;border-collapse:collapse}
      .cmp table :is(th,td) {padding:4pt 1pt;border:0.5pt solid #b9cece}
      .cmp .cmp-card {padding:6pt}
      .cmp .cmp-trend svg {max-height:${paper === 'landscape' ? 38 : 50}mm}
      .cmp .cmp-bar {padding:0;gap:2pt}
      .cmp .cmp-top {margin:5pt 0}
      .cmp .cmp-cards {margin:6pt 0}
      .cmp table tr>:first-child {width:${detailed ? 19 : 25}%}
      .cmp table tr>:nth-child(2) {width:${detailed ? 16 : 21}%}
    `;
    const prepare = copy => copy.querySelector('.cmp-logo')?.decode();
    const printable = content.cloneNode(true);
    for (const button of printable.querySelectorAll('.cmp-count')) button.replaceWith(button.textContent);
    if (!globalThis.TaqareeriPrint(printable,document.createElement('div'),school.localDate(),'',heading,styles,prepare)) {
      notice.textContent = 'اسمح بفتح نافذة الطباعة ثم أعد المحاولة.';
    }
  };
  get('#metric').onchange = render;
  get('#find input').oninput = render;
  get('#school').oninput = render;
  get('#show-school').onchange = () => {
    get('#school').hidden = !get('#show-school').checked;
    render();
  };
  get('#show-logo').onchange = render;
  get('#run').onclick = load;
  get('#stop').onclick = () => active?.abort();
  get('header button').onclick = () => panel.close();
  panel.addEventListener('close',()=>active?.abort());
  return () => {
    report = null;
    output.replaceChildren();
    get('#options').hidden = true;
    status.textContent = '';
    panel.showModal();
    void populateWeeks();
  };
};
