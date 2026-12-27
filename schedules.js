globalThis.TaqareeriSchedules = (shadow, school, listSubjectClasses, listClasses) => {
  const classMode = Boolean(listClasses);
  const reportTitle = classMode ? 'جداول الفصول' : 'جداول المعلمين';
  const id = key => classMode ? `class-${key}` : key;
  const tableStyles = `
    .teacher-schedule { box-sizing: border-box; width: 100%; min-width: 0; border-collapse: collapse; table-layout: fixed; }
    .teacher-schedule caption { padding: 5px 8px; border: 1px solid #657780; border-bottom: 0; background: #edf2f5; color: #203746; font-weight: 700; text-align: right; overflow-wrap: anywhere; }
    .teacher-schedule th, .teacher-schedule td { position: static; min-width: 0; padding: 4px 5px; border: 1px solid #82939c; vertical-align: middle; text-align: center; overflow-wrap: anywhere; }
    .teacher-schedule th { background: #f2f5f7; color: #203746; font-weight: 650; }
    .teacher-schedule thead th:first-child { width: 13%; }
    .teacher-schedule tbody td { background: #fff; }
    .teacher-schedule .schedule-subject { display: block; font-weight: 650; }
    .teacher-schedule td.schedule-note { background: #f5f6f7; color: #43545c; }
    .teacher-schedule td.no-schedule { background: #fff3e7; color: #a44817; font-weight: 600; }
  `;
  const screenStyles = new CSSStyleSheet();
  screenStyles.replaceSync(tableStyles + `
    .schedule-dialog .toolbar input, .schedule-dialog select { box-sizing: border-box; }
    .schedule-school { width: min(240px, 100%); }
    .schedule-dialog select { padding: 7px 9px; border: 1px solid #c9d8d5; border-radius: 8px; background: #fff; color: inherit; font: inherit; }
    .schedule-fields { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
    .schedule-dialog progress { width: 100%; accent-color: #136b60; }
    .schedule-status { margin-block: 10px; }
    .schedule-search { width: min(240px, 100%); }
    .schedule-dialog .schedule-results {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
      gap: 22px;
      overflow-x: auto;
    }
    .schedule-dialog .schedule-results .teacher-schedule {
      min-width: 50rem;
      border: 1px solid #c9dcd8;
      line-height: 1.4;
    }
    .schedule-dialog .schedule-results caption {
      padding: 11px 16px;
      border-color: #c9dcd8;
      border-radius: 12px 12px 0 0;
      background: #dceee8;
      color: #17463e;
      font-size: 1rem;
    }
    .schedule-dialog .schedule-results :is(th, td) {
      padding: 8px 7px;
      border-color: #d4e1df;
      overflow-wrap: normal;
    }
    .schedule-dialog .schedule-results th {
      background: #edf5f3;
      color: #234b45;
      white-space: nowrap;
    }
    .schedule-dialog .schedule-results thead th:first-child { width: 10%; }
    .schedule-dialog .schedule-results td { color: #46615e; }
    .schedule-dialog .schedule-results tbody tr:nth-child(even) td:not(.schedule-note, .no-schedule) { background: #f7faf9; }
    .schedule-dialog .schedule-results .schedule-subject { margin-block-end: 2px; color: #173c36; }
  `);
  shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, screenStyles];

  const dialog = document.createElement('dialog');
  dialog.id = classMode ? 'class-schedules' : 'teacher-schedules';
  dialog.className = 'schedule-dialog';
  dialog.dir = 'rtl';
  dialog.setAttribute('aria-labelledby', id('schedule-title'));
  dialog.innerHTML = `
    <header><h1 id="${id('schedule-title')}">${reportTitle}</h1><button id="${id('schedule-close')}" type="button">إغلاق</button></header>
    <section class="body">
      <div class="toolbar">
        <div class="schedule-fields">
          <label for="${id('schedule-school')}">اسم المدرسة</label><input id="${id('schedule-school')}" class="schedule-school" type="text" maxlength="100">
        </div>
        ${classMode ? '' : `<div class="schedule-fields">
          <label for="schedule-week">بداية الأسبوع</label><input id="schedule-week" type="date" required>
          <button id="schedule-prev" type="button">الأسبوع السابق</button>
          <button id="schedule-next" type="button">الأسبوع التالي</button>
        </div>`}
        <div class="schedule-fields">
          <label for="${id('schedule-page-size')}">عدد الجداول في صفحة PDF</label>
          <select id="${id('schedule-page-size')}"><option>1</option><option selected>2</option><option>3</option><option>4</option></select>
        </div>
        <button class="primary" id="${id('schedule-load')}" type="button">جلب الجداول</button>
        <button id="${id('schedule-stop')}" type="button" hidden>إيقاف الجلب</button>
        <button id="${id('schedule-pdf')}" type="button" disabled>طباعة أو حفظ PDF</button>
      </div>
      ${classMode ? '' : `<div class="schedule-fields">
        <label for="schedule-search">بحث باسم المعلّم</label>
        <input id="schedule-search" class="schedule-search" type="search" aria-controls="schedule-results">
        <span id="schedule-search-status" role="status"></span>
      </div>`}
      <p id="${id('schedule-status')}" class="schedule-status" role="status"></p>
      <progress id="${id('schedule-progress')}" aria-label="تقدّم جلب الجداول" hidden></progress>
      <div id="${id('schedule-results')}" class="schedule-results"></div>
    </section>`;
  shadow.append(dialog);

  const get = key => dialog.querySelector('#' + id(key));
  const schoolField = get('schedule-school');
  const weekField = get('schedule-week');
  const pageSize = get('schedule-page-size');
  const loadButton = get('schedule-load');
  const stopButton = get('schedule-stop');
  const printButton = get('schedule-pdf');
  const status = get('schedule-status');
  const progress = get('schedule-progress');
  const results = get('schedule-results');
  const search = get('schedule-search');
  const searchStatus = get('schedule-search-status');
  const { weekdays, ordinals, shiftDate } = school;
  let active = null;
  let readDate = '';
  let teacherTables = [];

  function nameKey(value) {
    return value.normalize('NFKC').replace(/[\u061c\u064b-\u065f\u0670\u0640\u200e\u200f]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/(^|\s)عبد\s+(?=ال)/g, '$1عبد').replace(/\s+/g, ' ').trim();
  }

  const shortSubjects = new Map([
    [nameKey('التربية البدنية والدفاع عن النفس'), 'تربية بدنية'],
    [nameKey('القرآن الكريم والدراسات الإسلامية'), 'تربية إسلامية'],
  ]);

  function showTeacherTables() {
    const query = nameKey(search.value);
    const matches = teacherTables.filter(table => nameKey(table.caption.textContent).includes(query));
    results.replaceChildren(...matches);
    searchStatus.textContent = query && teacherTables.length
      ? matches.length ? `عرض ${matches.length} من ${teacherTables.length} معلّمًا` : 'لا يوجد معلّم يطابق البحث.'
      : '';
  }

  function weekStart(date) {
    return shiftDate(date, -school.weekday(date));
  }
  if (weekField) weekField.value = weekStart(school.localDate());

  function stop() {
    if (!active) return;
    active.abort();
    active = null;
    loadButton.disabled = false;
    stopButton.hidden = true;
    progress.hidden = true;
    status.textContent = 'تم إيقاف جلب الجداول.';
  }

  function setWeek(value) {
    stop();
    weekField.value = value ? weekStart(value) : '';
    teacherTables = [];
    showTeacherTables();
    printButton.disabled = true;
    status.textContent = '';
  }

  function scheduleTable(schedule, periods) {
    const table = document.createElement('table');
    table.className = 'teacher-schedule';
    table.createCaption().textContent = schedule.name;
    const header = table.createTHead().insertRow();
    for (const title of ['اليوم', ...periods]) {
      const column = document.createElement('th');
      column.scope = 'col';
      column.textContent = title;
      header.append(column);
    }
    const body = table.createTBody();
    schedule.days.forEach((day, index) => {
      const row = body.insertRow();
      const weekday = document.createElement('th');
      weekday.scope = 'row';
      weekday.textContent = weekdays[index];
      row.append(weekday);
      const withoutSchedule = day.empty || day.scheduleMissing;
      if (withoutSchedule || day.error) {
        const note = row.insertCell();
        note.colSpan = periods.length;
        note.className = withoutSchedule ? 'no-schedule' : 'schedule-note';
        note.textContent = withoutSchedule ? 'لا يوجد جدول' : 'تعذّرت القراءة';
        return;
      }
      for (let period = 0; period < periods.length; period += 1) {
        const lesson = day.periods[period];
        const cell = row.insertCell();
        if (lesson) {
          const subject = document.createElement('span');
          subject.className = 'schedule-subject';
          const name = lesson.subject || 'المادة غير متاحة';
          subject.textContent = shortSubjects.get(nameKey(name)) ?? name;
          cell.append(subject);
        }
        cell.append(lesson ? classMode ? lesson.teacher : lesson.classroom || 'الفصل غير متاح' : '—');
      }
    });
    return table;
  }

  async function loadClasses(signal) {
    status.textContent = 'جاري قراءة قائمة الفصول…';
    progress.removeAttribute('value');
    progress.hidden = false;
    const classrooms = await listClasses(AbortSignal.any([signal, AbortSignal.timeout(45000)]));
    signal.throwIfAborted();
    const total = classrooms.records.length;
    if (!total) {
      status.textContent = 'تعذّرت قراءة قائمة الفصول من مدرستي.';
      return;
    }
    const links = classrooms.records.filter(record => record.url).length;
    progress.max = Math.max(links, 1);
    progress.value = 0;
    const grids = await listSubjectClasses(AbortSignal.any([signal, AbortSignal.timeout(75000)]), classrooms.records, () => {
      if (signal.aborted) return;
      progress.value += 1;
      status.textContent = `قراءة جداول الفصول · ${progress.value} من ${links}…`;
    });
    signal.throwIfAborted();
    const byName = new Map(grids.map(grid => [grid.name, grid]));
    const periods = grids.some(grid => grid.periodCount === ordinals.length) ? ordinals : ordinals.slice(0, 7);
    const schedules = classrooms.records.map(({ name }) => {
      const grid = byName.get(name);
      return { name, days: weekdays.map((_, day) => grid?.daysRead?.has(day)
        ? { periods: periods.map((_, slot) => grid.slots.get(`${day}:${slot}`)) }
        : { error: true }) };
    });
    results.replaceChildren(...schedules.map(schedule => scheduleTable(schedule, periods)));
    const complete = grids.filter(grid => grid.daysRead?.size === weekdays.length).length;
    status.textContent = `تمت قراءة ${complete} من ${total} جدول فصل كاملًا${classrooms.incomplete ? ' · قائمة الفصول قد تكون ناقصة' : ''}.`;
    printButton.disabled = !grids.some(grid => grid.daysRead?.size);
  }

  async function load() {
    if (active || (weekField && !weekField.reportValidity())) return;
    const operation = new AbortController();
    active = operation;
    const { signal } = operation;
    loadButton.disabled = true;
    stopButton.hidden = false;
    printButton.disabled = true;
    results.replaceChildren();
    if (search) {
      teacherTables = [];
      searchStatus.textContent = '';
    }
    try {
      readDate = school.localDate();
      if (classMode) {
        await loadClasses(signal);
        return;
      }
      const sunday = weekStart(weekField.value);
      weekField.value = sunday;
      const dates = weekdays.map((_, index) => shiftDate(sunday, index));
      status.textContent = 'جاري قراءة قائمة المعلمين…';
      const courseList = listSubjectClasses ? listSubjectClasses(AbortSignal.any([signal, AbortSignal.timeout(25000)])).catch(() => []) : [];
      const roster = await school.loadTeachers(AbortSignal.any([signal, AbortSignal.timeout(15000)]));
      signal.throwIfAborted();
      const total = roster.teachers.length * dates.length;
      let phase = 'قراءة جداول الأيام';
      progress.max = total;
      progress.value = 0;
      progress.hidden = false;
      status.textContent = phase + '…';
      const teachers = await school.readWeek(roster.teachers, dates, signal, () => {
        progress.value += 1;
        status.textContent = `${phase} · ${progress.value} من ${progress.max}…`;
      }, pending => {
        phase = 'إعادة جلب الأيام المتعذّرة';
        progress.max = pending;
        progress.value = 0;
        status.textContent = phase + '…';
      }, { includeSubjects: true, verifySelectedDate: true, directCalendar: true });
      const courseClasses = await courseList;
      signal.throwIfAborted();
      school.applySubjectNames(teachers, dates, courseClasses);
      const schoolId = school.selectedSchoolId();
      if (schoolId) {
        const currentWeek = sunday === weekStart(school.localDate());
        await globalThis.TaqareeriTeacherAssignments.completeSchedules(teachers, roster.teachers, schoolId, currentWeek, signal, (done, count) => {
          status.textContent = `التحقق من أسماء المواد في الإسنادات · ${done} من ${count}`;
          progress.max = count;
          progress.value = done;
        });
        signal.throwIfAborted();
      }
      const hasEighthPeriod = teachers.some(teacher => teacher.days.some(day => day.periods[7]));
      const periods = hasEighthPeriod ? ordinals : ordinals.slice(0, 7);
      teacherTables = teachers.map(teacher => scheduleTable(teacher, periods));
      showTeacherTables();
      const unread = teachers.reduce((sum, teacher) => sum + teacher.days.filter(day => day.error && !day.scheduleMissing).length, 0);
      const incomplete = roster.incomplete ? ' · قائمة المعلمين قد تكون ناقصة' : '';
      const missingSubjects = teachers.some(teacher => teacher.days.some(day => day.periods.some(lesson => lesson && !lesson.subject)));
      status.textContent = `${teachers.length} معلّم · تمت قراءة ${total - unread} من ${total} جدولًا يوميًا${incomplete}${missingSubjects ? ' · لم يظهر اسم المادة في بعض الحصص' : ''}`;
      printButton.disabled = total === unread;
    } catch (error) {
      if (!signal.aborted) status.textContent = globalThis.TaqareeriAlertText(error.message) || `تعذّر جلب ${reportTitle}.`;
    } finally {
      if (active === operation) {
        active = null;
        loadButton.disabled = false;
        stopButton.hidden = true;
        progress.hidden = true;
      }
    }
  }

  function printSchedules() {
    if (printButton.disabled) return;
    const preview = window.open('about:blank', '_blank');
    if (!preview) {
      status.textContent = 'اسمح بفتح نافذة الجداول في كروم، ثم اضغط طباعة أو حفظ PDF.';
      return;
    }
    preview.opener = null;
    const doc = preview.document;
    doc.documentElement.lang = 'ar';
    doc.documentElement.dir = 'rtl';
    doc.title = `${reportTitle} - ${weekField?.value || readDate}`;
    const perPage = Number(pageSize.value);
    const compactLayout = perPage === 4;
    const margin = compactLayout ? 6 : 10;
    const sheetWidth = 296 - 2 * margin;
    const styles = new preview.CSSStyleSheet();
    styles.replaceSync(tableStyles + `
      @page { size: A4 landscape; margin: ${margin}mm; }
      body { margin: 0; color: #203746; font: 10pt/1.25 Dubai, Arial, sans-serif; }
      .schedule-sheet { box-sizing: border-box; width: ${sheetWidth}mm; margin-inline: auto; }
      .schedule-heading { margin-bottom: 10pt; border-bottom: 1pt solid #415866; padding-bottom: 5pt; }
      .schedule-heading h1 { margin: 0; font-size: 16pt; overflow-wrap: anywhere; }
      .schedule-heading p { margin: 2pt 0 0; }
      .schedule-sheet-grid { display: grid; gap: 8pt 12pt; align-items: start; }
      .schedule-sheet-grid.two-columns { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .teacher-schedule { font-size: 9pt; break-inside: avoid; }
      .teacher-schedule caption { padding: 3pt 5pt; font-size: 10pt; }
      .teacher-schedule th, .teacher-schedule td { padding: 2.5pt 3pt; }
      .two-columns .teacher-schedule :is(th, td) { padding-inline: 1.5pt; }
      .teacher-schedule caption, .teacher-schedule th, .teacher-schedule td { print-color-adjust: exact; }
      .schedule-print { font: inherit; padding: 4pt 8pt; }
      @media screen {
        .schedule-print { margin: 10pt; }
        .schedule-page { margin: 0 auto 12pt; width: ${sheetWidth}mm; }
      }
      ${compactLayout ? `
        .schedule-heading { margin-bottom: 5pt; padding-bottom: 3pt; }
        .schedule-heading h1 { font-size: 13pt; }
        .schedule-heading p { font-size: 8pt; }
        .schedule-sheet-grid { gap: 6pt 8pt; }
        .teacher-schedule { font-size: 8pt; line-height: 1.15; }
        .teacher-schedule caption { padding: 3pt 4pt; font-size: 8.5pt; }
        .two-columns .teacher-schedule :is(th, td) { padding: 1.25pt 1.5pt; }
        .teacher-schedule thead th:first-child { width: 10%; }
        .teacher-schedule small { font-size: .9em; }
      ` : ''}
      @media print {
        .schedule-print { display: none; }
        .schedule-page { break-inside: avoid; }
        .schedule-page + .schedule-page { break-before: page; }
      }
    `);
    doc.adoptedStyleSheets = [styles];
    const printAgain = doc.createElement('button');
    printAgain.className = 'schedule-print';
    printAgain.type = 'button';
    printAgain.textContent = 'طباعة أو حفظ PDF';
    printAgain.addEventListener('click', () => preview.print());
    doc.body.replaceChildren(printAgain);

    const tables = classMode ? [...results.children] : teacherTables;
    const name = schoolField.value.trim();
    const range = classMode ? `تاريخ القراءة ${readDate}`
      : `من ${weekField.value} إلى ${shiftDate(weekField.value, weekdays.length - 1)}`;
    const maxHeight = (208 - 2 * margin) * 96 / 25.4;
    for (let index = 0; index < tables.length; index += perPage) {
      const page = doc.createElement('section');
      page.className = 'schedule-page';
      const sheet = doc.createElement('div');
      sheet.className = 'schedule-sheet';
      const header = doc.createElement('header');
      header.className = 'schedule-heading';
      const title = doc.createElement('h1');
      title.textContent = name || reportTitle;
      const dates = doc.createElement('p');
      dates.textContent = name ? reportTitle + ' · ' + range : range;
      header.append(title, dates);
      const grid = doc.createElement('div');
      grid.className = perPage > 2 ? 'schedule-sheet-grid two-columns' : 'schedule-sheet-grid';
      grid.append(...tables.slice(index, index + perPage).map(table => doc.importNode(table, true)));
      sheet.append(header, grid);
      page.append(sheet);
      doc.body.append(page);

      const height = sheet.getBoundingClientRect().height;
      if (height > maxHeight) sheet.style.zoom = maxHeight / height;
    }
    preview.print();
  }

  weekField?.addEventListener('change', () => setWeek(weekField.value));
  search?.addEventListener('input', showTeacherTables);
  get('schedule-prev')?.addEventListener('click', () => setWeek(shiftDate(weekField.value || weekStart(school.localDate()), -7)));
  get('schedule-next')?.addEventListener('click', () => setWeek(shiftDate(weekField.value || weekStart(school.localDate()), 7)));
  get('schedule-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', stop);
  stopButton.addEventListener('click', stop);
  loadButton.addEventListener('click', load);
  globalThis.TaqareeriReportWorkbook.bind(printButton, () => globalThis.TaqareeriReportWorkbook.downloadTables(
    reportTitle, results, [['المدرسة', schoolField.value.trim()], ['التاريخ', weekField?.value || readDate]]), status);
  printButton.addEventListener('click', printSchedules);

  return () => dialog.showModal();
};
