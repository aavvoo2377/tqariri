globalThis.TaqareeriWeekly = (shadow, school, comprehensive, listSubjectClasses) => {
  const title = comprehensive?.title ?? 'تقرير التحضير الأسبوعي';
  const plan = comprehensive?.kind === 'plans';
  const prefix = plan ? 'plans-' : comprehensive ? 'comprehensive-' : '';
  const weekNames = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
    'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر'];
  const statuses = { unprepared: 'غير محضّر', prepared: 'محضّر', sync: 'متزامن', async: 'غير متزامن' };
  // General calendar: ministry event dates and the published school-calendar ranges for 1448–1449.
  const terms = [
    { start: '2026-08-23', end: '2027-01-08', activeUntil: '2027-01-17', closedWeeks: ['2026-11-22'] },
    { start: '2027-01-17', end: '2027-06-25', activeUntil: '2027-08-22', closedWeeks: ['2027-02-28', '2027-03-07', '2027-05-09', '2027-05-16'] },
  ];
  const panel = document.createElement('dialog');
  panel.id = prefix + 'weekly';
  panel.dir = 'rtl';
  panel.setAttribute('aria-labelledby', prefix + 'weekly-title');
  panel.innerHTML = `
    <header><h1 id="weekly-title">${title}</h1><button id="weekly-close" type="button">إغلاق</button></header>
    <section class="body">
      <div class="toolbar">
        <span id="calendar-source"></span>
        <button id="weekly-pdf" type="button" disabled>تقرير PDF</button>
        <button id="weekly-cancel" type="button" hidden>إيقاف الجلب</button>
      </div>
      <details id="calendar-options" class="weekly-calendar-options">
        <summary>تعديل بداية الفصل</summary>
        <div class="toolbar">
          <label for="first-week">بداية الأسبوع الدراسي الأول</label><input id="first-week" type="date">
          <button id="calendar-auto" type="button">استخدام التاريخ التلقائي</button>
        </div>
      </details>
      <div id="week-grid" class="week-grid" aria-label="اختر الأسبوع الدراسي"></div>
      <div id="weekly-progress" class="weekly-progress" hidden>
        <progress value="0" max="100" aria-label="تقدّم إعداد التقرير"></progress>
        <ol><li>قائمة المعلمين</li><li>جداول أيام الأسبوع</li><li>${plan ? 'عناوين الدروس والأهداف والمهام' : comprehensive ? 'قراءة عناصر الدروس' : 'حساب إجماليات التحضير'}</li><li>${plan ? 'إعداد الخطط' : 'إعداد التقرير'}</li></ol>
      </div>
      <p id="weekly-status" role="status"></p>
      <div id="weekly-counts" class="counts" hidden></div>
      ${comprehensive ? '' : `<div id="weekly-print-options" class="toolbar" hidden>
        <label>اسم المدرسة <input id="weekly-school" type="text" maxlength="160"></label>
        <label><input id="weekly-logo" type="checkbox"> إظهار شعار وزارة التعليم</label>
        <label>اتجاه الطباعة <select id="weekly-orientation"><option value="landscape">أفقي</option><option value="portrait">عمودي</option></select></label>
        <label><input id="weekly-select-all" type="checkbox"> تحديد كل المعلّمين</label>
        <span id="weekly-selection-count" role="status"></span>
      </div>`}
      <div id="weekly-table" class="${comprehensive ? 'comprehensive-results' : 'table-wrap'}" hidden>
        ${comprehensive ? '' : '<table class="weekly-prep-table"><thead><tr></tr></thead><tbody></tbody></table>'}
      </div>
    </section>`.replace(/\b(id|for)="([^"]+)"/g, (_, attr, value) => `${attr}="${prefix}${value}"`);
  shadow.append(panel);
  const get = id => panel.querySelector('#' + prefix + id);
  const start = get('first-week');
  const weekGrid = get('week-grid');
  const progressBox = get('weekly-progress');
  const progress = progressBox.querySelector('progress');
  const stages = [...progressBox.querySelectorAll('li')];
  const status = get('weekly-status');
  const counts = get('weekly-counts');
  const tableWrap = get('weekly-table');
  const table = tableWrap.querySelector('table');
  const selectAll = get('weekly-select-all');
  const dayNames = school.weekdays;
  let active = null;
  let result = null;
  let selected = -1;
  let calendar = null;
  const usesPublishedCalendar = typeof globalThis.chrome?.runtime?.sendMessage === 'function';
  let publishedTerm = null;
  let calendarRefresh = null;
  let detailRead = null;

  function stopDetailRead() {
    detailRead?.abort();
    detailRead = null;
  }

  function publishedStart() {
    const elements = document.querySelectorAll('[data-first-school-week], [data-first-academic-week], [data-semester-start], input[name="SemesterStartDate" i]');
    for (const element of elements) {
      const value = element.dataset.firstSchoolWeek || element.dataset.firstAcademicWeek || element.dataset.semesterStart || element.value;
      const day = value?.trim().match(/^\d{4}-\d{2}-\d{2}(?=$|T| )/)?.[0];
      if (isIsoDay(day)) return day;
    }
    return '';
  }

  function isIsoDay(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return false;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function automaticCalendar() {
    const today = school.localDate();
    if (usesPublishedCalendar) {
      return publishedTerm ? { start: publishedTerm.start, source: 'التقويم الدراسي', term: publishedTerm } : { start: '' };
    }
    const term = terms.find(term => today >= term.start && today < term.activeUntil);
    const fromSchool = publishedStart();
    if (fromSchool) return { start: fromSchool, source: 'مدرستي', term };
    return { start: term?.start ?? '', source: 'التقويم العام لوزارة التعليم', term, general: true };
  }

  function datesFor(sunday) {
    return dayNames.map((_, day) => school.shiftDate(sunday, day));
  }

  function holidayFor(date) {
    const term = calendar.term;
    return term?.holidays?.find(holiday => date >= holiday.start && date <= holiday.end)?.name
      || (term?.closedWeeks?.includes(school.shiftDate(date, -school.weekday(date))) ? 'إجازة دراسية' : '');
  }

  function weekName(index) {
    return 'الأسبوع ' + (weekNames[index] ?? index + 1);
  }

  function storageKey(automatic) {
    const schoolId = [...new URL(location.href).searchParams].find(([key]) => key.toLowerCase() === 'schoolid')?.[1] ?? '';
    return `taqareeri.week-start.v2:${automatic.term?.start ?? school.localDate().slice(0, 4)}:${schoolId}`;
  }

  function rememberedCalendar() {
    const automatic = automaticCalendar();
    if (!automatic.start) return automatic;
    let saved = '';
    try { saved = localStorage.getItem(storageKey(automatic)) ?? ''; } catch { /* Preferences can be unavailable. */ }
    return isIsoDay(saved) ? { ...automatic, start: saved, source: 'تاريخ المدرسة المحفوظ', manual: true } : automatic;
  }

  function setStage(index, value) {
    progressBox.hidden = false;
    progress.value = value;
    stages.forEach((item, step) => {
      item.classList.toggle('done', step < index);
      if (step === index) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
  }

  function cancel(announce = true) {
    if (!active) return;
    active.abort();
    active = null;
    get('weekly-cancel').hidden = true;
    if (announce) status.textContent = plan ? 'تم إيقاف جلب الخطط الأسبوعية.' : 'تم إيقاف جلب التقرير الأسبوعي.';
  }

  function reset() {
    stopDetailRead();
    result = null;
    get('weekly-pdf').disabled = true;
    if (selectAll) get('weekly-print-options').hidden = true;
    counts.hidden = true;
    tableWrap.hidden = true;
    progressBox.hidden = true;
  }

  function showWeeks() {
    const valid = isIsoDay(calendar.start);
    const sundays = [];
    if (valid) {
      const firstSunday = school.shiftDate(calendar.start, -school.weekday(calendar.start));
      const end = !calendar.manual ? calendar.term?.end : '';
      for (let sunday = firstSunday; end ? sunday <= end : sundays.length < weekNames.length; sunday = school.shiftDate(sunday, 7)) {
        if (!datesFor(sunday).every(holidayFor)) sundays.push(sunday);
      }
    }
    get('calendar-source').textContent = valid
      ? `بداية الفصل: ${calendar.start} · ${calendar.source}`
      : 'بداية الفصل غير متاحة تلقائيًا لهذا التقويم.';
    start.value = calendar.start;
    get('calendar-options').open = !valid || get('calendar-options').open;
    get('calendar-auto').disabled = !calendar.manual;
    weekGrid.replaceChildren(...Array.from({ length: Math.max(weekNames.length, sundays.length) }, (_, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      const sunday = sundays[index];
      button.disabled = !sunday;
      button.setAttribute('aria-pressed', String(selected === index));
      button.textContent = weekName(index);
      if (sunday) {
        const range = document.createElement('small');
        range.dir = 'ltr';
        range.textContent = `${sunday} – ${school.shiftDate(sunday, 4)}`;
        button.append(range);
        button.addEventListener('click', () => load(index, sunday));
      }
      return button;
    }));
    if (!valid) status.textContent = usesPublishedCalendar
      ? 'لا يوجد تقويم دراسي يغطي تاريخ اليوم.'
      : 'حدّد تاريخ بداية الأسبوع الدراسي الأول لتظهر تواريخ الأسابيع.';
  }

  function withPreparedActivities(rows) {
    return rows.map(row => ({
      ...row,
      days: row.days.map(day => ({
        ...day,
        periods: day.periods.map(lesson => {
          const subject = (lesson?.subject || lesson?.calendarSubject || '').trim();
          return /^(?:\(نشاط\)|نشاط|النشاط|حصة النشاط|نشاط طلابي)$/.test(subject)
            ? { ...lesson, subject: 'نشاط', state: 'prepared' }
            : lesson;
        }),
      })),
    }));
  }

  function lessonTotals(periods) {
    const found = periods.filter(Boolean);
    const unprepared = found.filter(lesson => lesson.state === 'unprepared').length;
    const sync = found.filter(lesson => lesson.state === 'sync').length;
    const async = found.filter(lesson => lesson.state === 'async').length;
    return { all: found.length, unprepared, prepared: found.length - unprepared, sync, async };
  }

  function renderDetails(row, readSections) {
    const disclosure = document.createElement('details');
    disclosure.className = 'weekly-breakdown';
    const toggle = document.createElement('summary');
    toggle.textContent = 'تفاصيل الحصص';
    const list = document.createElement('ul');
    const linkedItems = [];
    row.days.forEach((day, index) => {
      if (day.error) return;
      day.periods.forEach((lesson, period) => {
        if (!lesson) return;
        const item = document.createElement('li');
        const colored = lesson.state === 'sync' || lesson.state === 'async';
        if (colored) item.className = lesson.state;
        item.textContent = [
          dayNames[index], `الحصة ${school.ordinals[period]}`, lesson.subject || 'المادة غير متاحة', colored ? '' : statuses[lesson.state], lesson.classroom,
        ].filter(Boolean).join(' · ');
        if (colored) item.setAttribute('aria-label', `${item.textContent} · ${statuses[lesson.state]}`);
        if (day.links?.[period] && lesson.state !== 'unprepared') linkedItems.push([day.links[period], item]);
        list.append(item);
      });
    });
    if (!list.childElementCount) return null;
    disclosure.append(toggle, list);
    if (linkedItems.length) {
      let operation;
      let loaded = false;
      disclosure.addEventListener('toggle', async () => {
        if (!disclosure.open) {
          operation?.abort();
          return;
        }
        if (loaded || !panel.open) return;
        stopDetailRead();
        operation = detailRead = new AbortController();
        const current = operation;
        disclosure.setAttribute('aria-busy', 'true');
        try {
          const details = await school.readLessonDetails([row], current.signal, () => {});
          current.signal.throwIfAborted();
          for (const [href, item] of linkedItems) {
            const sections = details.get(href);
            if (sections?.length) {
              readSections.set(href, sections);
              const text = ` · أقسام صفحة الدرس: ${sections.join('، ')}`;
              item.append(text);
              if (item.hasAttribute('aria-label')) item.setAttribute('aria-label', item.getAttribute('aria-label') + text);
            }
          }
          loaded = true;
        } catch { /* The schedule remains available when optional details are interrupted. */ }
        finally {
          if (detailRead === current) detailRead = null;
          if (operation === current) disclosure.removeAttribute('aria-busy');
        }
      });
    }
    return disclosure;
  }

  function syncSelection() {
    if (!result) return;
    const entries = result.entries.filter(entry => entry.choice.checked);
    selectAll.checked = entries.length === result.entries.length && entries.length > 0;
    selectAll.indeterminate = entries.length > 0 && !selectAll.checked;
    selectAll.disabled = !result.entries.length;
    get('weekly-selection-count').textContent = `المحدّدون للطباعة: ${entries.length} من ${result.entries.length}`;
    get('weekly-pdf').disabled = !entries.some(entry => entry.read);
  }

  function render(rows, dates, teachingDayCount) {
    const head = table.tHead.rows[0];
    head.replaceChildren();
    ['م', 'المعلّم', ...dayNames, 'الحصص', 'محضّرة', 'غير محضّرة', 'نسبة التحضير'].forEach((label, index) => {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = label;
      if (index === 0) cell.className = 'row-number';
      if (index === 1) cell.className = 'teacher-name';
      if (index >= 2 && index < dates.length + 2) cell.title = dates[index - 2];
      head.append(cell);
    });
    const body = table.tBodies[0];
    body.replaceChildren();
    const entries = [];
    for (const row of rows) {
      const line = body.insertRow();
      const number = line.insertCell();
      number.className = 'row-number';
      number.textContent = line.sectionRowIndex + 1;
      const teacher = document.createElement('th');
      teacher.scope = 'row';
      const label = document.createElement('label');
      label.className = 'weekly-teacher-choice';
      const choice = document.createElement('input');
      choice.type = 'checkbox';
      choice.checked = true;
      choice.addEventListener('change', syncSelection);
      const name = document.createElement('span');
      name.textContent = row.name;
      label.append(choice, name);
      teacher.append(label);
      const readSections = new Map();
      const disclosure = renderDetails(row, readSections);
      if (disclosure) teacher.append(disclosure);
      const detailsPrint = document.createElement('button');
      detailsPrint.type = 'button';
      detailsPrint.className = 'weekly-detail-print';
      detailsPrint.textContent = 'طباعة التفاصيل';
      detailsPrint.setAttribute('aria-label', `طباعة تفاصيل التحضير للمعلّم ${row.name}`);
      detailsPrint.addEventListener('click', () => printWeekly(entry));
      const detailsExcel = document.createElement('button');
      detailsExcel.type = 'button';
      detailsExcel.className = 'weekly-detail-print';
      detailsExcel.textContent = 'Excel';
      detailsExcel.setAttribute('aria-label', `تنزيل تفاصيل التحضير للمعلّم ${row.name}`);
      detailsExcel.addEventListener('click', () => downloadWeekly(entry));
      teacher.append(detailsPrint, detailsExcel);
      const subjects = new Set(row.days.flatMap(day => day.error ? [] : day.periods.map(lesson => lesson?.subject).filter(Boolean)));
      if (subjects.size) {
        const names = document.createElement('small');
        names.className = 'weekly-print-subjects';
        names.textContent = [...subjects].sort((a, b) => a.localeCompare(b, 'ar')).join('، ');
        teacher.append(names);
      }
      line.append(teacher);
      let rowLessons = 0;
      let rowPrepared = 0;
      let unavailable = 0;
      const preparation = { sync: 0, async: 0 };
      const withoutLessons = !row.days.some(day => day.coveredAbsence) && row.days.every(day => day.holiday || day.empty || day.scheduleMissing);
      for (const day of row.days) {
        const cell = line.insertCell();
        if (day.holiday) {
          cell.className = 'holiday';
          cell.textContent = 'إجازة';
          cell.title = day.holiday;
          continue;
        }
        if (day.empty || day.scheduleMissing) {
          cell.className = 'no-schedule';
          cell.textContent = day.coveredAbsence ? 'معلم غائب هذا اليوم' : 'بلا حصص';
          continue;
        }
        if (day.error) {
          unavailable += 1;
          cell.className = 'warning';
          cell.textContent = 'تعذّرت القراءة';
          cell.title = day.error;
          continue;
        }
        const totals = lessonTotals(day.periods);
        rowLessons += totals.all;
        rowPrepared += totals.prepared;
        preparation.sync += totals.sync;
        preparation.async += totals.async;
        cell.textContent = `${totals.prepared} من ${totals.all}`;
        cell.className = totals.unprepared ? 'unprepared' : 'day-prepared';
        if (day.periods.some(lesson => lesson?.subject === 'نشاط')) {
          const marker = document.createElement('span');
          marker.className = 'activity-marker';
          marker.textContent = 'نشاط';
          cell.append(' ', marker);
        }
      }
      const ratio = unavailable || !rowLessons ? '—' : `${Math.round(rowPrepared * 100 / rowLessons)}٪`;
      const totals = unavailable === teachingDayCount ? ['—', '—', '—', '—'] : [rowLessons, rowPrepared, rowLessons - rowPrepared, ratio];
      for (const value of totals) line.insertCell().textContent = value;
      const entry = { row, line, choice, readSections, read: teachingDayCount - unavailable, lessons: rowLessons,
        prepared: rowPrepared, withoutLessons, ...preparation };
      entries.push(entry);
    }
    renderCounts(counts, entries);
    counts.hidden = false;
    tableWrap.hidden = false;
    return entries;
  }

  function renderCounts(target, entries) {
    target.replaceChildren();
    const sum = field => entries.reduce((total, entry) => total + Number(entry[field]), 0);
    const read = sum('read');
    const lessons = sum('lessons');
    const prepared = sum('prepared');
    const totals = [`المعلمون: ${entries.length}`];
    if (read) totals.push(`الحصص المقروءة: ${lessons}`, `محضّرة: ${prepared}`, `غير محضّرة: ${lessons - prepared}`);
    for (const total of totals) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = total;
      target.append(badge);
    }
    const emptyBadge = document.createElement('span');
    emptyBadge.className = 'badge no-schedule';
    emptyBadge.textContent = `معلمون بلا جدول: ${sum('withoutLessons')}`;
    target.append(emptyBadge);
    if (read) {
      for (const kind of ['sync', 'async']) {
        const badge = document.createElement('span');
        badge.className = `badge ${kind}`;
        badge.textContent = `${statuses[kind]}: ${sum(kind)}`;
        target.append(badge);
      }
    }
  }

  function detailTable({ row, readSections }, dates) {
    const report = document.createElement('table');
    report.className = 'weekly-detail-table';
    const headings = report.createTHead().insertRow();
    for (const label of ['الحصة', 'المادة', 'الفصل', 'عنوان الدرس', 'حالة التحضير']) {
      const heading = document.createElement('th');
      heading.scope = 'col';
      heading.textContent = label;
      headings.append(heading);
    }
    row.days.forEach((day, index) => {
      const body = report.createTBody();
      const heading = document.createElement('th');
      heading.scope = 'rowgroup';
      heading.colSpan = headings.cells.length;
      heading.textContent = `${dayNames[index]} · ${dates[index]}`;
      const dayHeading = body.insertRow();
      dayHeading.className = 'weekly-detail-day';
      dayHeading.append(heading);

      const note = day.holiday || (day.coveredAbsence && 'معلم غائب هذا اليوم') || ((day.empty || day.scheduleMissing) ? 'بلا حصص'
        : day.error ? 'تعذّرت قراءة الجدول' : !day.periods.some(Boolean) ? 'بلا حصص' : '');
      if (note) {
        const cell = body.insertRow().insertCell();
        cell.colSpan = headings.cells.length;
        cell.textContent = note;
        cell.className = day.holiday ? 'holiday' : day.error ? 'weekly-unavailable' : 'no-schedule';
        return;
      }
      day.periods.forEach((lesson, period) => {
        if (!lesson) return;
        const line = body.insertRow();
        for (const value of [school.ordinals[period], lesson.subject || 'المادة غير متاحة', lesson.classroom, lesson.title]) {
          line.insertCell().textContent = value || '—';
        }
        const sections = readSections.get(day.links?.[period]);
        if (sections?.length) {
          const sectionNames = document.createElement('small');
          sectionNames.textContent = sections.join('، ');
          line.cells[3].append(sectionNames);
        }
        const state = line.insertCell();
        state.textContent = statuses[lesson.state] ?? '—';
        state.className = lesson.state === 'prepared' ? 'day-prepared' : lesson.state || '';
      });
    });
    return report;
  }

  function weeklyReportTable(entry, entries) {
    let printedTable;
    if (entry) printedTable = detailTable(entry, result.dates);
    else {
      printedTable = table.cloneNode(false);
      printedTable.append(table.tHead.cloneNode(true));
      const body = printedTable.createTBody();
      entries.forEach(({ line }, index) => {
        const copy = line.cloneNode(true);
        copy.cells[0].textContent = index + 1;
        copy.querySelector('.weekly-teacher-choice').replaceWith(line.querySelector('.weekly-teacher-choice').textContent);
        copy.querySelector('.weekly-breakdown')?.remove();
        for (const button of copy.querySelectorAll('.weekly-detail-print')) button.remove();
        body.append(copy);
      });
    }
    return printedTable;
  }

  function downloadWeekly(entry) {
    if (!result) return;
    const reportTitle = entry ? 'تفاصيل التحضير الأسبوعي' : title;
    const metadata = [['التاريخ', result.date], ['الأسبوع', result.week], ['حالة القراءة', result.summary]];
    let content = tableWrap;
    if (!comprehensive) {
      metadata.push(['المدرسة', get('weekly-school').value.trim() || result.schoolName]);
      if (entry) metadata.push(['المعلّم', entry.row.name]);
      content = weeklyReportTable(entry, entry ? [entry] : result.entries.filter(item => item.choice.checked));
    }
    try { globalThis.TaqareeriReportWorkbook.downloadTables(reportTitle, content, metadata); }
    catch (error) { status.textContent = globalThis.TaqareeriAlertText(error.message); }
  }

  function printWeekly(entry) {
    if (!result) return;
    const entries = entry ? [entry] : result.entries.filter(item => item.choice.checked);
    if (!entry && !entries.some(item => item.read)) return;
    const reportTitle = entry ? 'تفاصيل التحضير الأسبوعي' : title;
    const report = document.createElement('div');
    const header = document.createElement('header');
    header.className = 'weekly-report-heading';
    const schoolName = get('weekly-school').value.trim() || result.schoolName;
    const heading = document.createElement('h1');
    heading.textContent = reportTitle;
    if (schoolName) {
      const schoolHeading = document.createElement('p');
      schoolHeading.className = 'weekly-school-name';
      schoolHeading.textContent = schoolName;
      header.append(schoolHeading);
    }
    header.append(heading);
    if (entry) {
      const teacher = document.createElement('p');
      teacher.textContent = `المعلّم · ${entry.row.name}`;
      header.append(teacher);
    }
    const period = document.createElement('p');
    period.textContent = result.week;
    header.append(period);
    if (result.incomplete && !entry) {
      const coverage = document.createElement('p');
      coverage.textContent = 'تغطية قائمة المعلّمين غير مكتملة.';
      header.append(coverage);
    }

    const printedTable = weeklyReportTable(entry, entries);
    const totals = document.createElement('div');
    totals.className = 'counts';
    renderCounts(totals, entries);
    report.append(header, totals, printedTable);
    const portrait = get('weekly-orientation').value === 'portrait';
    const styles = `
      @page { size: A4 ${portrait ? 'portrait' : 'landscape'}; margin: 12mm; }
      body > h1 { display: none; }
      .weekly-report-heading { text-align: center; border-bottom: 1pt solid #548477; padding-bottom: 7pt; margin-bottom: 8pt; break-inside: avoid; }
      .weekly-report-heading h1 { margin: 0 0 4pt; color: #17483f; font-size: 16pt; }
      .weekly-report-heading p { margin: 2pt 0 0; }
      .weekly-school-name { font-weight: 700; }
      .weekly-report-logo { display: block; width: 23mm; height: 18mm; object-fit: contain; margin: 0 auto 4pt; }
      .counts span { border-radius: 3pt; }
      :is(.weekly-prep-table, .weekly-detail-table) :is(th, td) {
        text-align: center; vertical-align: middle; padding: 3pt 2pt;
        font-size: ${portrait ? '8pt' : '9pt'}; white-space: normal; border-color: #abc4bd;
      }
      :is(.weekly-prep-table, .weekly-detail-table) thead th { font-weight: 700; background: #dbede6; }
      .weekly-prep-table .row-number { width: 4%; }
      .weekly-prep-table .teacher-name { width: ${portrait ? '21%' : '20%'}; }
      .weekly-prep-table th[scope="row"], .weekly-detail-table td:nth-child(4) { text-align: start; }
      .weekly-prep-table tr:nth-child(even) th[scope="row"] { background: #f1f7f4; print-color-adjust: exact; }
      .weekly-detail-table thead th:first-child { width: 10%; }
      .weekly-detail-table thead th:nth-child(3) { width: 14%; }
      .weekly-detail-table thead th:nth-child(4) { width: 34%; }
      .weekly-detail-table .weekly-detail-day { break-after: avoid; }
      .weekly-detail-table .weekly-detail-day th { text-align: start; padding-inline: 6pt; background: #edf4f2; color: #17483f; print-color-adjust: exact; }
      .weekly-unavailable, .weekly-prep-table .warning { background: #fff0cd; color: #654800; print-color-adjust: exact; }
    `;
    const preparePreview = get('weekly-logo').checked ? async copy => {
      const logo = copy.ownerDocument.createElement('img');
      logo.className = 'weekly-report-logo';
      logo.alt = 'شعار وزارة التعليم';
      logo.src = chrome.runtime.getURL('icons/ministry-of-education.png');
      copy.querySelector('header').prepend(logo);
      await logo.decode().catch(() => logo.remove());
    } : undefined;
    const printTitle = entry ? `${reportTitle} - ${entry.row.name}` : reportTitle;
    if (!globalThis.TaqareeriPrint(report, document.createElement('div'), result.date, '', printTitle, styles, preparePreview)) {
      status.textContent = 'اسمح بفتح نافذة التقرير في كروم، ثم أعد محاولة الطباعة.';
    }
  }

  async function load(index, sunday) {
    const refreshRoster = selected === index;
    cancel(false);
    reset();
    selected = index;
    [...weekGrid.children].forEach((button, week) => button.setAttribute('aria-pressed', String(week === selected)));
    const operation = new AbortController();
    active = operation;
    const { signal } = operation;
    const dates = datesFor(sunday);
    const holidays = dates.map(holidayFor);
    const teachingDates = dates.filter((_, day) => !holidays[day]);
    if (!teachingDates.length) {
      active = null;
      return;
    }
    const week = `${weekName(index)} · ${dates[0]} إلى ${dates.at(-1)}`;
    const started = performance.now();
    get('weekly-cancel').hidden = false;
    setStage(0, 2);
    status.textContent = 'جاري قراءة قائمة المعلمين…';
    const roomList = plan ? comprehensive.listRooms(signal) : null;
    const courseList = listSubjectClasses ? (plan
      ? roomList.then(({ records }) => listSubjectClasses(AbortSignal.any([signal, AbortSignal.timeout(75000)]), records, () => {}))
      : listSubjectClasses(AbortSignal.any([signal, AbortSignal.timeout(25000)]))).catch(() => []) : null;
    try {
      const assignmentSchool = !plan ? school.selectedSchoolId() : '';
      const roster = await school.loadTeachers(AbortSignal.any([signal, AbortSignal.timeout(15000)]), { refresh: refreshRoster });
      const rosterStatus = roster.cached ? 'قائمة المعلمين من الجلب السابق'
        : `جلب قائمة المعلمين في ${((performance.now() - started) / 1000).toFixed(2)} ثانية`;
      const processed = new Set();
      const expected = roster.teachers.length * teachingDates.length;
      let retries = 0;
      let retryDone = 0;
      setStage(1, 10);
      status.textContent = `${rosterStatus} · جاري قراءة جداول ${roster.teachers.length} معلّم…`;
      const lookupAbsences = !plan && globalThis.TaqareeriCover?.absenceLookup?.(school, assignmentSchool, signal);
      const rows = await school.readWeek(roster.teachers, teachingDates, signal, (_, teacher, day) => {
        const key = `${teacher}:${day}`;
        if (retries && processed.has(key)) retryDone += 1;
        else processed.add(key);
        setStage(1, 10 + 52 * processed.size / expected + (retries ? 8 * retryDone / retries : 0));
        status.textContent = retries
          ? `استكمال قراءة الجداول: ${retryDone} من ${retries}…`
          : `تمت معالجة ${processed.size} من ${expected} جدولًا يوميًا…`;
      }, total => {
        retries = total;
        status.textContent = `جاري إعادة محاولة ${total} من جداول الأيام…`;
      }, { maxOpenSchedules: 4, verifySelectedDate: plan, matchCalendarSlots: plan, useCalendarSchedule: plan,
        directCalendar: true, requirePreparation: !plan, lookupAbsences,
        identifyComponents: (comprehensive?.read ?? globalThis.TaqareeriWeeklyComponents)?.lessonIdentifiers, includeSubjects: true });
      if (teachingDates.length !== dates.length) {
        for (const row of rows) {
          const readDays = row.days.values();
          row.days = holidays.map(holiday => holiday ? { holiday, periods: [] } : readDays.next().value);
        }
      }
      if (!plan) for (const row of rows) for (const day of row.days) {
        if (day.error || day.holiday) continue;
        const periods = day.periods.map((lesson, index) => school.breakPeriod(day, index) ? null : lesson);
        if (day.periods.some(Boolean) && !periods.some(Boolean)) day.empty = true;
        day.periods = periods;
      }

      if (!plan && globalThis.TaqareeriCover?.markWeek) {
        status.textContent = 'جارٍ التحقق من أيام الانتظار…';
        await globalThis.TaqareeriCover.markWeek(school, roster.teachers, rows, dates, signal, lookupAbsences);
      }
      const readComponents = () => {
        setStage(2, 70);
        return comprehensive.read(rows, signal, (done, total) => {
          const span = plan ? 15 : 25;
          setStage(2, 70 + (total ? span * done / total : span));
          status.textContent = `${plan ? 'قراءة عناوين الدروس والأهداف والمهام' : 'قراءة عناصر الدروس المحضّرة'} · ${done} من ${total}…`;
        });
      };
      const [courseClasses, comprehensiveDetails] = await Promise.all([
        courseList, comprehensive ? readComponents() : null,
      ]);
      signal.throwIfAborted();
      school.applySubjectNames(rows, dates, courseClasses ?? []);
      const displayRows = plan ? rows : withPreparedActivities(rows);
      const assignments = globalThis.TaqareeriTeacherAssignments;
      if (assignments && assignmentSchool) {
        if (school.selectedSchoolId() !== assignmentSchool) throw Error('تغيّرت المدرسة أثناء إعداد التقرير.');
        const today = school.localDate();
        const currentWeek = sunday === school.shiftDate(today, -school.weekday(today));
        const assignmentSignal = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
        try {
          await assignments.completeSchedules(displayRows, roster.teachers, assignmentSchool, currentWeek, assignmentSignal, (done, total) => {
            setStage(2, comprehensive ? 95 + done / total : 72 + 10 * done / total);
            status.textContent = `مطابقة المواد مع إسنادات المعلمين · ${done} من ${total}…`;
          });
        } catch (error) {
          if (!assignmentSignal.aborted) throw error;
          signal.throwIfAborted();
        }
        if (school.selectedSchoolId() !== assignmentSchool) throw Error('تغيّرت المدرسة أثناء استكمال أسماء المواد.');
      }
      const calendarNames = new Set(rows.flatMap(row => row.days.map(day => day.schoolName).filter(Boolean)));
      const schoolName = calendarNames.size === 1 ? calendarNames.values().next().value : roster.schoolName;

      if (comprehensive) {
        const { details, sources, subjectDetails, goalCatalog } = comprehensiveDetails ?? await readComponents();
        signal.throwIfAborted();
        if (plan) school.applySubjectNames(rows, dates, courseClasses ?? [], details);
        else school.applySubjectNames(displayRows, dates, courseClasses ?? [], subjectDetails ?? new Map(), { inferFromWeek: true });
        const classrooms = plan ? await roomList : null;
        signal.throwIfAborted();
        const planData = { rows, details, goalCatalog, dates, holidays, classrooms, courseClasses, school };
        const prepared = plan ? await comprehensive.verify(planData, roster.teachers, signal, (phase, done, total) => {
          const schedules = phase === 'جداول المعلمين';
          setStage(2, (schedules ? 85 : 92) + (total ? (schedules ? 7 : 4) * done / total : 0));
          status.textContent = `إعادة التحقق من الحصص · ${phase} · ${done} من ${total}…`;
        }) : null;
        setStage(3, 97);
        const rendered = comprehensive.render({ rows: plan ? rows : withPreparedActivities(displayRows), details, sources, dates, dayNames, holidays, week: weekName(index), term: calendar.term,
          classrooms, prepared, schoolName, target: tableWrap, counts });
        const summary = roster.incomplete ? 'تغطية قائمة المعلمين غير مكتملة.' : '';
        status.textContent = plan ? [rendered?.status, summary].filter(Boolean).join(' · ') : summary || 'اكتمل إعداد التقرير.';
        result = { date: sunday, summary };
        counts.hidden = plan;
        tableWrap.hidden = false;
        get('weekly-pdf').disabled = plan && !rendered?.hasPlans;
        setStage(4, 100);
        return;
      }

      signal.throwIfAborted();
      const subjectDetails = await globalThis.TaqareeriWeeklyComponents?.readMissingSubjectDetails(displayRows, signal, (done, total) => {
        setStage(2, 82 + 12 * done / total);
        status.textContent = `استكمال أسماء المواد · ${done} من ${total}…`;
      });
      signal.throwIfAborted();
      if (subjectDetails?.size) school.applySubjectNames(displayRows, dates, courseClasses ?? [], subjectDetails);
      setStage(3, 97);
      const entries = render(displayRows, dates, teachingDates.length);
      const missingSubjects = displayRows.reduce((count, row) => count + row.days.reduce((total, day) =>
        total + (day.error ? 0 : day.periods.filter(lesson => lesson && !lesson.subject).length), 0), 0);
      const read = entries.reduce((total, entry) => total + entry.read, 0);
      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      const summary = `${week} · تمت قراءة ${read} من ${expected} جدول يومي في ${seconds} ثانية${roster.incomplete ? ' · قائمة المعلمين قد تكون ناقصة' : ''}`;
      const coverage = missingSubjects ? ` · تعذّر تأكيد المادة في ${missingSubjects} حصة` : '';
      status.textContent = read ? `${summary} · ${rosterStatus}${coverage}` : `${summary} · تعذّر تأكيد تواريخ الجداول. · ${rosterStatus}`;
      result = { date: sunday, week, dates, schoolName, entries, incomplete: roster.incomplete };
      get('weekly-school').placeholder = schoolName || 'اكتب اسم المدرسة';
      get('weekly-print-options').hidden = false;
      syncSelection();
      setStage(4, 100);
    } catch (error) {
      if (!signal.aborted) status.textContent = error.name === 'TimeoutError'
        ? 'انتهت مهلة قراءة قائمة المعلمين من مدرستي.'
        : error.message || 'تعذّر تحميل التقرير الأسبوعي.';
    } finally {
      if (active === operation) {
        active = null;
        get('weekly-cancel').hidden = true;
      }
    }
  }

  start.addEventListener('change', () => {
    cancel(false);
    selected = -1;
    reset();
    const automatic = automaticCalendar();
    try { localStorage.setItem(storageKey(automatic), start.value); } catch { /* Use this session's value. */ }
    calendar = isIsoDay(start.value) ? { ...automatic, start: start.value, source: 'تاريخ المدرسة المحفوظ', manual: true } : automatic;
    status.textContent = 'اختر الأسبوع الدراسي.';
    showWeeks();
  });
  get('calendar-auto').addEventListener('click', () => {
    start.value = '';
    start.dispatchEvent(new Event('change'));
    get('calendar-options').open = !calendar.start;
  });
  get('weekly-cancel').addEventListener('click', () => cancel());
  get('weekly-close').addEventListener('click', () => panel.close());
  panel.addEventListener('close', () => {
    cancel(false);
    stopDetailRead();
  });
  selectAll?.addEventListener('change', () => {
    if (!result) return;
    for (const { choice } of result.entries) choice.checked = selectAll.checked;
    syncSelection();
  });
  globalThis.TaqareeriReportWorkbook.bind(get('weekly-pdf'), () => downloadWeekly(), status);
  get('weekly-pdf').addEventListener('click', () => {
    if (!comprehensive) {
      printWeekly();
      return;
    }
    if (result && !globalThis.TaqareeriPrint(tableWrap, counts, result.date, result.summary, title,
      comprehensive.printStyles, comprehensive.preparePreview)) {
      status.textContent = 'اسمح بفتح نافذة التقرير في كروم، ثم اضغط تقرير PDF مرة أخرى.';
    }
  });

  return () => {
    calendar ??= rememberedCalendar();
    if (!result && !active) status.textContent = 'اختر الأسبوع الدراسي.';
    showWeeks();
    panel.showModal();
    if (usesPublishedCalendar && !calendarRefresh) {
      weekGrid.inert = true;
      if (!calendar.start) status.textContent = 'جاري التحقق من التقويم الدراسي…';
      calendarRefresh = Promise.resolve().then(() => chrome.runtime.sendMessage({ type: 'taqareeri:weekly-calendar' })).catch(() => null).then(response => {
        publishedTerm = response?.term ?? null;
        if (active || !panel.open) return;
        const next = rememberedCalendar();
        if (next.start && JSON.stringify(next) === JSON.stringify(calendar)) return;
        selected = -1;
        reset();
        calendar = next;
        status.textContent = 'اختر الأسبوع الدراسي.';
        showWeeks();
      }).catch(() => {}).finally(() => {
        calendarRefresh = null;
        weekGrid.inert = false;
      });
    }
  };
};
