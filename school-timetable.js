globalThis.TaqareeriSchoolTimetable = (shadow, school, listSubjectClasses) => {
  const title = 'الجدول العام للمعلمين';
  const styles = `
    .school-matrix { direction: rtl; color: #141414; font-family: Tahoma, Arial, sans-serif; }
    .school-matrix-heading { position: relative; display: grid; align-content: center; min-height: 17mm; margin-block-end: 2mm; text-align: center; padding-inline: 25mm; }
    .school-matrix-heading h2 { margin: 0; font-size: 15pt; font-weight: 700; overflow-wrap: anywhere; }
    .school-matrix-heading p { margin: .5mm 0 0; font-size: 12pt; font-weight: 700; overflow-wrap: anywhere; }
    .school-matrix-logo { position: absolute; inset-inline-start: 2mm; inset-block-start: 1mm; width: 20mm; height: 15mm; object-fit: contain; }
    .school-matrix table { width: 100%; min-width: 0; table-layout: fixed; border-collapse: collapse; border: 1px solid #141414; background: #fff; font-size: 7pt; line-height: 1.1; }
    .school-matrix table[data-with-material] { font-size: 6.5pt; }
    .school-matrix th, .school-matrix td { position: static; min-width: 0; border: .55pt solid #222; padding: 1px 1px; text-align: center;
      vertical-align: middle; white-space: normal; overflow-wrap: anywhere; print-color-adjust: exact; }
    .school-matrix thead th { background: #fff; color: #111; font-weight: 700; }
    .school-matrix tbody tr:nth-child(even) { background: #fff; }
    .school-matrix tbody tr { height: 2.65em; }
    .school-matrix table[data-with-material] tbody tr { height: 4.6em; }
    .school-matrix .matrix-name { text-align: right; padding-inline: 3px; }
    .school-matrix .matrix-name .matrix-label { font-size: 1.35em; font-weight: 700; }
    .school-matrix .matrix-total { white-space: nowrap; }
    .school-matrix .matrix-band { background: #ececec; }
    .school-matrix .matrix-day-start { border-inline-start-width: 1.05pt; }
    .school-matrix .matrix-day-end { background: #d9e6e3; border-inline-end-width: 1.05pt; }
    .school-matrix .matrix-label { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; line-height: 1; }
    .school-matrix .matrix-class { font-size: 1.16em; font-weight: 700; }
    .school-matrix .matrix-subject { font-size: .95em; }
    .school-matrix .matrix-unread { color: #494949; word-break: normal; background: #f4f4f4; }
    .school-matrix .matrix-duty { color: #fff; background: #191919; }
    .school-matrix .matrix-unread.matrix-day-end { background: #d9e6e3; }
    .school-matrix .matrix-duty.matrix-day-end { background: #325954; }
    .school-matrix .matrix-footer { display: grid; grid-template-columns: 1fr auto 1fr; gap: 5mm; margin: 3mm 0 0; font-size: 8.5pt; }
    .school-matrix .matrix-footer p { margin: 0; }
    .school-matrix .matrix-manager { grid-column: 2; text-align: center; }
    .school-matrix .matrix-footer-no-manager { display: block; }
  `;
  const printStyles = styles + `
    @page { size: A4 landscape; margin: 5mm; }
    body > :is(h1, p, .counts) { display: none; }
    .school-matrix { width: 286mm; margin-inline: auto; box-sizing: border-box; }
    .school-matrix .matrix-paper { display: flow-root; width: 100%; transform-origin: top right; }
    .school-matrix .matrix-print-grid { position: relative; width: 100%; }
    .school-matrix .matrix-print-grid > table { position: absolute; inset: 0 0 auto auto; transform-origin: top right; }
    @media screen { body { max-width: none; } }
    @media print {
      html, body { margin: 0; padding: 0; }
      body > :not(.school-matrix) { display: none !important; }
      .school-matrix { position: relative; height: 197mm; overflow: hidden; break-inside: avoid; }
      .school-matrix .matrix-paper { position: absolute; inset: 0 0 auto auto; }
    }
  `;
  const screen = new CSSStyleSheet();
  screen.replaceSync(styles + `
    #school-timetable .matrix-form { row-gap: 8px; column-gap: 12px; margin-bottom: 10px; }
    #school-timetable .matrix-form :is(label, input, select) { max-width: 100%; }
    #school-timetable select { font: inherit; background: #fff; color: inherit; border: 1px solid #c9d8d5; border-radius: 8px; padding: 7px; }
    #school-timetable progress { width: 100%; accent-color: #136b60; }
    #school-timetable .matrix-teacher-filter { margin-block: 10px; padding: 8px 12px; border: 1px solid #c9d8d5; border-radius: 8px; }
    #school-timetable .matrix-teacher-filter summary { cursor: pointer; }
    #school-timetable .matrix-teacher-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 6px 12px; max-height: 180px; overflow: auto; margin-top: 8px; }
    #school-timetable .matrix-teacher-list label { display: flex; align-items: center; gap: 6px; }
    #school-timetable .school-matrix { overflow: auto; background: #fff; border: 1px solid #d4e0dd; padding: 12px; }
    #school-timetable .matrix-paper { min-width: 1000px; }
    #school-timetable .matrix-print-options { display:flex;align-items:center;gap:18px;flex-wrap:wrap;border:1px solid #cadfd6;border-radius:12px;padding:14px 16px;margin-block:14px;background:#fff; }
    #school-timetable .matrix-print-options legend {color:#176456;font-weight:700;padding-inline:7px;}
    #school-timetable .matrix-print-options label {display:flex;align-items:center;gap:8px;}
    #school-timetable .matrix-print-options label:last-child {padding:9px 12px;border-radius:8px;background:#f0f6f3;}
    #school-timetable .matrix-print-options input[type=checkbox] {accent-color:#176456;width:17px;height:17px;}
  `);
  shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, screen];

  const dialog = document.createElement('dialog');
  dialog.id = 'school-timetable';
  dialog.dir = 'rtl';
  dialog.setAttribute('aria-labelledby', 'school-timetable-title');
  dialog.innerHTML = `
    <header><h1 id="school-timetable-title">الجدول الشامل</h1><button type="button" data-close>إغلاق</button></header>
    <section class="body">
      <div class="toolbar matrix-form">
        <label>عنوان الجدول <input data-title type="text" value="${title}"></label>
        <label>اسم المدرسة <input data-school type="text"></label>
        <label>بداية الأسبوع <input data-week type="date" required></label>
        <label>شعار المدرسة <input data-logo type="file" accept="image/png,image/jpeg,image/webp"></label>
        <button type="button" data-clear-logo hidden>إزالة الشعار</button>
      </div>
      <fieldset class="matrix-print-options">
        <legend>خيارات طباعة الجدول العام</legend>
        <label>محتوى الجدول <select data-format><option value="classes">الفصول فقط</option><option value="material">المواد والفصول</option></select></label>
        <label><input data-hide-manager type="checkbox">إزالة اسم المدير</label>
      </fieldset>
      <div class="toolbar">
        <button class="primary" type="button" data-load>جلب الجداول</button>
        <button type="button" data-stop hidden>إيقاف الجلب</button>
        <button type="button" data-print disabled>طباعة أو حفظ PDF</button>
      </div>
      <p data-status role="status"></p><progress data-progress aria-label="تقدّم جلب الجداول" hidden></progress>
      <details class="matrix-teacher-filter" data-teacher-filter hidden>
        <summary data-teacher-summary></summary>
        <div class="matrix-teacher-list" data-teacher-list></div>
      </details>
      <p data-empty-selection role="status" hidden>حدّد معلّمًا واحدًا على الأقل لعرض الجدول.</p>
      <div data-preview hidden></div>
    </section>`;
  shadow.append(dialog);
  const get = name => dialog.querySelector(`[data-${name}]`);
  const weekInput = get('week');
  const schoolInput = get('school');
  const logoInput = get('logo');
  const preview = get('preview');
  const teacherFilter = get('teacher-filter');
  const teacherList = get('teacher-list');
  const teacherSummary = get('teacher-summary');
  const emptySelection = get('empty-selection');
  const status = get('status');
  const load = get('load');
  const print = get('print');
  const progress = get('progress');
  const stop = get('stop');
  const clearLogo = get('clear-logo');
  const sundayOf = date => school.shiftDate(date, -school.weekday(date));
  weekInput.value = sundayOf(school.localDate());
  let active;
  let result;
  const excludedRows = new Set();
  let logo = '';
  let readingLogo = false;

  function addText(parent, tag, value, className) {
    const node = document.createElement(tag);
    node.textContent = value;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }

  function createMatrix({ rows, dates, heading, name, image, subjects, hideManager = false }) {
    const sheet = document.createElement('section');
    sheet.className = 'school-matrix';
    const paper = document.createElement('div');
    paper.className = 'matrix-paper';
    sheet.append(paper);
    const top = document.createElement('div');
    top.className = 'school-matrix-heading';
    paper.append(top);
    addText(top, 'h2', heading);
    if (name) addText(top, 'p', name);
    if (image) {
      const mark = document.createElement('img');
      mark.className = 'school-matrix-logo';
      mark.alt = 'شعار المدرسة';
      mark.src = image;
      top.append(mark);
    }

    const periods = rows.some(row => row.days.some(day => day.periods[7])) ? 8 : 7;
    const periodStyle = (day, slot) => [
      day % 2 && 'matrix-band',
      slot === 0 && 'matrix-day-start',
      slot === periods - 1 && 'matrix-day-end',
    ].filter(Boolean).join(' ');
    const table = document.createElement('table');
    table.toggleAttribute('data-with-material', subjects);
    table.setAttribute('aria-label', heading);
    const columns = document.createElement('colgroup');
    for (const width of [1.8, 9, ...Array(periods * dates.length).fill(86.2 / (periods * dates.length)), 3]) {
      const col = document.createElement('col');
      col.style.width = `${width}%`;
      columns.append(col);
    }
    table.append(columns);
    paper.append(table);
    const head = table.createTHead();
    const days = head.insertRow();
    const numbers = head.insertRow();
    for (const [label, className] of [['م', ''], ['المعلّم', 'matrix-name']]) {
      const th = addText(days, 'th', label, className);
      th.rowSpan = 2;
      th.scope = 'col';
    }
    school.weekdays.forEach((day, index) => {
      const band = index % 2 ? ' matrix-band' : '';
      const th = addText(days, 'th', day, 'matrix-day-start' + band);
      th.colSpan = periods;
      th.scope = 'colgroup';
      for (let slot = 0; slot < periods; slot++) {
        addText(numbers, 'th', String(slot + 1), periodStyle(index, slot)).scope = 'col';
      }
    });
    const totalHeading = addText(days, 'th', 'المجموع', 'matrix-total');
    totalHeading.rowSpan = 2;
    totalHeading.scope = 'col';
    const body = table.createTBody();
    rows.forEach((teacher, index) => {
      const row = body.insertRow();
      addText(row, 'td', index + 1);
      const nameCell = addText(row, 'th', '', 'matrix-name');
      nameCell.scope = 'row';
      addText(nameCell, 'span', teacher.name, 'matrix-label').title = teacher.name;
      let total = 0;
      let incomplete = false;
      teacher.days.forEach((day, dayIndex) => {
        if (day.error && !day.empty) {
          incomplete = true;
          for (let slot = 0; slot < periods; slot++) {
            addText(row, 'td', '؟', periodStyle(dayIndex, slot) + ' matrix-unread').title = 'تعذّرت القراءة';
          }
          return;
        }
        for (let slot = 0; slot < periods; slot++) {
          const lesson = day.periods[slot];
          const duty = /^(?:انتظار|منتظر|مناوبة)(?:\s|$)/.test(lesson?.subject ?? '');
          const label = duty ? lesson.subject : lesson ? lesson.classroom || (lesson.subject === 'نشاط' ? 'نشاط' : '—') : '';
          const cell = addText(row, 'td', '', periodStyle(dayIndex, slot) + (duty ? ' matrix-duty' : ''));
          if (label) addText(cell, 'span', label, 'matrix-label' + (!duty && lesson.classroom ? ' matrix-class' : '')).title = label;
          if (lesson && !duty && !/^(?:الراحة|الفسحة|استراحة)$/.test(lesson.subject ?? '')) total++;
          if (subjects && lesson?.subject && lesson.subject !== label) {
            addText(cell, 'span', lesson.subject, 'matrix-label matrix-subject').title = lesson.subject;
          }
        }
      });
      const count = addText(row, 'td', incomplete ? `${total}*` : total);
      if (incomplete) count.title = 'المجموع من الأيام المقروءة فقط';
    });
    const footer = document.createElement('div');
    footer.className = 'matrix-footer';
    const effective = addText(footer, 'p', 'يُعمل بهذا الجدول من تاريخ ');
    addText(effective, 'bdi', dates[0]).dir = 'ltr';
    if(!hideManager){const signature = addText(footer, 'p', 'مدير المدرسة ........................','matrix-manager');signature.append(document.createElement('br'), 'التوقيع ........................');}
    else footer.classList.add('matrix-footer-no-manager');
    paper.append(footer);
    if (rows.some(row => row.days.some(day => day.error && !day.empty))) {
      addText(paper, 'small', '؟ تعذّرت القراءة. * المجموع من الأيام المقروءة فقط.');
    }
    return sheet;
  }

  function fitPrint(content) {
    const paper = content.querySelector('.matrix-paper');
    const table = paper.querySelector('table');
    const frame = content.ownerDocument.createElement('div');
    frame.className = 'matrix-print-grid';
    table.before(frame);
    frame.append(table);
    const maxHeight = 195 * 96 / 25.4;
    function fit() {
      paper.style.transform = '';
      const width = paper.getBoundingClientRect().width;
      frame.style.height = '0';
      const available = maxHeight - paper.getBoundingClientRect().height;
      function fits(scale) {
        table.style.width = `${width / scale}px`;
        table.style.transform = `scale(${scale})`;
        const height = table.getBoundingClientRect().height;
        frame.style.height = `${height}px`;
        return height <= available;
      }
      if (fits(1)) return;
      let lower = 0.05;
      let upper = 1;
      for (let i = 0; i < 13; i++) {
        const candidate = (lower + upper) / 2;
        if (fits(candidate)) lower = candidate;
        else upper = candidate;
      }
      if (!fits(lower)) paper.style.transform = `scale(${maxHeight / paper.getBoundingClientRect().height})`;
    }
    fit();
    content.ownerDocument.defaultView.addEventListener('beforeprint', fit);
  }

  function refresh() {
    const rows = result?.rows.filter((_, index) => !excludedRows.has(index)) ?? [];
    print.disabled = !result || readingLogo || Boolean(active) || !rows.length;
    preview.hidden = !result || !rows.length;
    emptySelection.hidden = !result?.rows.length || Boolean(rows.length);
    if (!result) return;
    teacherSummary.textContent = `المعلّمون في الجدول (${rows.length} من ${result.rows.length})`;
    if (!rows.length) {
      preview.replaceChildren();
      return;
    }
    preview.replaceChildren(createMatrix({
      rows, dates: result.dates, heading: get('title').value.trim() || title, name: schoolInput.value.trim(), image: logo,
      subjects: get('format').value === 'material',
      hideManager: get('hide-manager').checked,
    }));
  }

  function resetTeacherFilter(rows = []) {
    excludedRows.clear();
    teacherFilter.hidden = !rows.length;
    teacherList.replaceChildren(...rows.map((teacher, index) => {
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = String(index);
      checkbox.checked = true;
      label.append(checkbox, teacher.name);
      return label;
    }));
  }

  async function fetchMatrix() {
    if (active || !weekInput.reportValidity()) return;
    const operation = active = new AbortController();
    const { signal } = operation;
    const sunday = sundayOf(weekInput.value);
    weekInput.value = sunday;
    const dates = school.weekdays.map((_, day) => school.shiftDate(sunday, day));
    result = undefined;
    resetTeacherFilter();
    emptySelection.hidden = true;
    preview.hidden = true;
    load.disabled = weekInput.disabled = print.disabled = true;
    stop.hidden = progress.hidden = false;
    progress.removeAttribute('value');
    status.textContent = 'جاري قراءة قائمة المعلمين…';
    try {
      const courseList = listSubjectClasses(AbortSignal.any([signal, AbortSignal.timeout(25000)])).catch(() => []);
      const roster = await school.loadTeachers(AbortSignal.any([signal, AbortSignal.timeout(15000)]));
      const processed = new Set();
      progress.max = Math.max(1, roster.teachers.length * dates.length);
      progress.value = 0;
      const rows = await school.readWeek(roster.teachers, dates, signal, (_, index, day) => {
        processed.add(`${index}:${day}`);
        progress.value = processed.size;
        status.textContent = `قراءة الجداول · ${processed.size} من ${progress.max}`;
      }, total => {
        status.textContent = `جاري استكمال قراءة ${total} جدولًا يوميًا…`;
      }, { includeSubjects: true, verifySelectedDate: true, directCalendar: true });
      const courses = await courseList;
      signal.throwIfAborted();
      school.applySubjectNames(rows, dates, courses);
      const unread = rows.reduce((total, row) => total + row.days.filter(day => day.error && !day.empty).length, 0);
      const names = new Set(rows.flatMap(row => row.days.map(day => day.schoolName).filter(Boolean)));
      if (!schoolInput.value.trim()) schoolInput.value = roster.schoolName || (names.size === 1 ? [...names][0] : '');
      result = { rows, dates };
      resetTeacherFilter(rows);
      status.textContent = [`${rows.length} معلّمًا`, unread ? `${unread} جدولًا يوميًا تعذّرت قراءته` : '',
        roster.incomplete ? 'قائمة المعلمين غير مكتملة' : ''].filter(Boolean).join(' · ');
    } catch (error) {
      status.textContent = signal.aborted ? 'توقّف جلب الجداول.' : error.message || 'تعذّر جلب الجداول.';
    } finally {
      active = undefined;
      load.disabled = weekInput.disabled = false;
      stop.hidden = progress.hidden = true;
      refresh();
    }
  }

  for (const field of [get('title'), schoolInput]) field.addEventListener('change', refresh);
  get('format').addEventListener('change', refresh);
  get('hide-manager').addEventListener('change', refresh);
  teacherList.addEventListener('change', ({ target }) => {
    if (!target.matches('input[type="checkbox"]')) return;
    const index = Number(target.value);
    if (target.checked) excludedRows.delete(index);
    else excludedRows.add(index);
    refresh();
  });
  weekInput.addEventListener('change', () => {
    result = undefined;
    resetTeacherFilter();
    refresh();
    status.textContent = '';
  });
  logoInput.addEventListener('change', async () => {
    const file = logoInput.files[0];
    if (!file) return;
    readingLogo = logoInput.disabled = clearLogo.disabled = print.disabled = true;
    try {
      if (!/^image\/(?:png|jpeg|webp)$/.test(file.type)) throw new Error('اختر شعارًا بصيغة PNG أو JPEG أو WebP.');
      const url = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const check = new Image();
      check.src = url;
      await check.decode();
      logo = url;
      clearLogo.hidden = false;
    } catch (error) {
      status.textContent = globalThis.TaqareeriAlertText(error.message) || 'تعذّرت قراءة صورة الشعار.';
    } finally {
      readingLogo = logoInput.disabled = clearLogo.disabled = false;
      refresh();
    }
  });
  clearLogo.addEventListener('click', () => { logo = logoInput.value = ''; clearLogo.hidden = true; refresh(); });
  load.addEventListener('click', fetchMatrix);
  stop.addEventListener('click', () => active?.abort());
  get('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => active?.abort());
  globalThis.TaqareeriReportWorkbook.bind(print, () => globalThis.TaqareeriReportWorkbook.downloadTables(
    get('title').value.trim() || title, preview, [['المدرسة', get('school').value.trim()], ['بداية الأسبوع', result.dates[0]]]), status);
  print.addEventListener('click', () => {
    if (!result || print.disabled) return;
    if (!globalThis.TaqareeriPrint(preview.firstElementChild, document.createElement('div'), result.dates[0], '',
      get('title').value.trim() || title, printStyles, fitPrint)) status.textContent = 'اسمح بفتح نافذة الطباعة في Chrome.';
  });
  return () => dialog.showModal();
};
