globalThis.TaqareeriComprehensive = shadow => {
  const title = 'التقرير الأسبوعي الشامل';
  const fields = [
    ['intro', 'التهيئة'], ['vocabulary', 'المفردات'], ['objectives', 'الأهداف'],
    ['strategies', 'الاستراتيجيات'], ['resources', 'الوسائل التعليمية'], ['thinking', 'مهارات التفكير'],
    ['closure', 'إغلاق الدرس'], ['instructions', 'التعليمات'], ['enrichment', 'الإثراءات'],
    ['homework', 'الواجبات'], ['tests', 'الاختبارات'], ['activities', 'الأنشطة'],
  ];
  const noSchedule = 'لا توجد جداول مسندة للمعلم';
  const divider = '—';
  const styles = `
    .comprehensive-results { margin-block-start: 14px; }
    .comprehensive-section { margin-block: 18px; }
    .comprehensive-section h2 { font-size: 1.1em; margin: 0 0 6px; }
    .comprehensive-heading { font-weight: 600; margin-block: 0 14px; }
    .comprehensive-table-wrap { overflow-x: auto; }
    .comprehensive-table { min-width: 510px; table-layout: fixed; border-collapse: collapse; }
    .comprehensive-table :is(th, td) { text-align: center; vertical-align: middle; }
    .comprehensive-table thead th { position: static; color: #153e37; background: #dcefe8; white-space: normal; }
    .comprehensive-table thead tr + tr th { background: #edf6f2; }
    .comprehensive-table tbody th { min-width: 0; text-align: right; }
    .comprehensive-table .number { width: 3.5%; }
    .comprehensive-table .teacher { width: 19%; }
    .comprehensive-detailed, .comprehensive-ratios { min-width: 780px; }
    .comprehensive-table .missing-component { background: #f9efd3; color: #694e0e; }
    .comprehensive-legend { display: flex; flex-wrap: wrap; align-items: baseline; gap: 5px 12px; margin-block: 0 12px; font-size: .9em; }
    .comprehensive-legend-title { font-weight: 650; }
    .comprehensive-legend-item { display: inline-flex; align-items: center; gap: 5px; }
    .comprehensive-legend-swatch { width: 1em; height: 1em; flex: none; border: 1px solid #a7b8b8; border-radius: 3px; print-color-adjust: exact; }
    .comprehensive-legend-swatch.missing-component { background: #f9efd3; }
    .comprehensive-legend-swatch.unprepared { background: #fbe2db; }
    .comprehensive-legend-note { flex-basis: 100%; }
    .comprehensive-section .comprehensive-note { font-size: .88em; margin-block: 8px; }
    .comprehensive-school { color: #136b60; font-weight: 700; margin-block: 0 5px; }
    .comprehensive-subjects thead th:first-child { width: 40%; }
  `;
  const printStyles = styles + `
    @page { size: A4 portrait; margin: 12mm; }
    .comprehensive-table { min-width: 0; }
    .comprehensive-table :is(td, th) { padding: 2pt 2.5pt; }
    .comprehensive-table thead th { font-size: 7.3pt; print-color-adjust: exact; }
    .comprehensive-table tbody :is(th, td) { font-size: 8pt; }
    .comprehensive-detailed thead tr:nth-child(2) th,
    .comprehensive-ratios thead tr:last-child th:not(:first-child) { writing-mode: vertical-rl; height: 50pt; }
    .comprehensive-table .missing-component { print-color-adjust: exact; }
    @media print {
      .comprehensive-legend { break-inside: avoid; }
      .comprehensive-table-wrap { overflow: visible; }
      .comprehensive-section h2 { break-after: avoid; }
      .comprehensive-overview-section { margin-block-start: 32mm; }
      .comprehensive-detailed-section { break-before: page; }
      .comprehensive-ratios-section { break-inside: avoid; }
    }
  `;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet];

  function cell(row, value, { heading = false, colspan = 1, rowspan = 1, className = '' } = {}) {
    const node = document.createElement(heading ? 'th' : 'td');
    if (heading) node.scope = colspan > 1 ? 'colgroup' : row.parentElement.tagName === 'THEAD' ? 'col' : 'row';
    node.colSpan = colspan;
    node.rowSpan = rowspan;
    node.className = className;
    node.textContent = value;
    row.append(node);
    return node;
  }

  function section(target, caption, variant) {
    const box = document.createElement('section');
    box.className = 'comprehensive-section comprehensive-' + variant + '-section';
    const heading = document.createElement('h2');
    heading.textContent = caption;
    const scroller = document.createElement('div');
    scroller.className = 'comprehensive-table-wrap';
    const table = document.createElement('table');
    table.className = 'comprehensive-table comprehensive-' + variant;
    table.setAttribute('aria-label', caption);
    table.createTHead();
    table.createTBody();
    scroller.append(table);
    box.append(heading, scroller);
    target.append(box);
    return table;
  }

  function addHead(row, labels) {
    labels.forEach(label => cell(row, label, { heading: true }));
  }

  function lessonFacts(day) {
    if (day.holiday || day.empty || day.error) return [];
    return day.periods.flatMap((lesson, index) => lesson ? [{ ...lesson, href: day.links?.[index], period: index + 1 }] : []);
  }

  function summarize(lessons, details) {
    const prepared = lessons.filter(lesson => lesson.state !== 'unprepared');
    const componentLessons = prepared.filter(lesson => lesson.subject !== 'نشاط' || lesson.href);
    const values = fields.map(([key], index) => {
      const known = componentLessons.map(lesson => details.get(lesson.href)?.[key]).filter(Number.isInteger);
      const used = known.filter(value => value > 0).length;
      const total = index < 8 ? used : known.reduce((sum, value) => sum + value, 0);
      return { total, used, known: known.length, missing: componentLessons.length - known.length };
    });
    return {
      all: lessons.length, prepared: prepared.length, unprepared: lessons.length - prepared.length,
      async: prepared.filter(lesson => lesson.state === 'async').length,
      sync: prepared.filter(lesson => lesson.state === 'sync').length,
      other: prepared.filter(lesson => lesson.state !== 'sync' && lesson.state !== 'async').length,
      values,
    };
  }

  function summarizeDays(rows, dates, details) {
    return dates.map((_, index) => {
      const days = rows.map(row => row.days[index]);
      return {
        ...summarize(days.flatMap(lessonFacts), details),
        holiday: days.find(day => day.holiday)?.holiday,
        failures: days.filter(day => day.error && !day.empty).length,
        schedules: days.filter(day => !day.holiday).length,
      };
    });
  }

  function percent(value, denominator) {
    return denominator > 0 ? `${Math.round(value * 100 / denominator)}%` : divider;
  }

  function reported(line, value, { partial = false, unavailable = false, className = '' } = {}) {
    const text = unavailable ? divider : value;
    const node = cell(line, text, {
      className: partial || unavailable ? 'missing-component' : className,
    });
    if (typeof text === 'string' && text.endsWith('%')) node.dir = 'ltr';
    if (unavailable) node.title = 'البيانات غير متاحة';
    else if (partial) node.title = 'من السجلات التي أمكن قراءتها';
    return node;
  }

  function renderLegend(target) {
    const legend = document.createElement('div');
    legend.className = 'comprehensive-legend';
    const heading = document.createElement('span');
    heading.className = 'comprehensive-legend-title';
    heading.textContent = 'دليل الألوان';
    legend.append(heading);
    for (const [className, description] of [
      ['sync', 'الأزرق · تحضير متزامن'],
      ['async', 'الأخضر · تحضير غير متزامن'],
      ['unprepared', 'الأحمر · حصص غير محضّرة'],
      ['missing-component', 'الأصفر الفاتح · قراءة جزئية أو بيانات غير متاحة'],
      ['no-schedule', 'البرتقالي الفاتح · لا توجد جداول مسندة للمعلّم'],
      ['holiday', 'الأصفر الذهبي · إجازة'],
    ]) {
      const item = document.createElement('span');
      item.className = 'comprehensive-legend-item';
      const swatch = document.createElement('span');
      swatch.className = `comprehensive-legend-swatch ${className}`;
      swatch.setAttribute('aria-hidden', 'true');
      item.append(swatch, description);
      legend.append(item);
    }
    const note = document.createElement('span');
    note.className = 'comprehensive-legend-note';
    note.textContent = 'الرقم في الخلية الصفراء الفاتحة يخص السجلات التي أمكن قراءتها. الشرطة (—) تعني أن البيانات غير متاحة أو أن النسبة لا تنطبق.';
    legend.append(note);
    target.append(legend);
  }

  function renderOverview(target, dayNames, days) {
    const table = section(target, 'إحصائية الأسبوع العامة', 'overview');
    addHead(table.tHead.insertRow(), ['المؤشر', ...dayNames]);
    const indicators = [
      ['عدد الدروس', day => day.all], ['الدروس المحضّرة', day => day.prepared],
      ['الدروس غير المحضّرة', day => day.unprepared],
      ['الدروس المتزامنة', day => day.sync], ['الدروس غير المتزامنة', day => day.async],
      ['نسبة التحضير', day => percent(day.prepared, day.all)],
      ['نسبة عدم التحضير', day => percent(day.unprepared, day.all)],
    ];
    for (const [label, value] of indicators) {
      const line = table.tBodies[0].insertRow();
      cell(line, label, { heading: true });
      days.forEach(day => {
        if (day.holiday) cell(line, 'إجازة', { className: 'holiday' });
        else reported(line, value(day), { partial: day.failures > 0, unavailable: day.failures === day.schedules });
      });
    }
  }

  function renderSubjects(target, lessons) {
    const subjects = new Map();
    const unknown = { prepared: 0, unprepared: 0 };
    for (const lesson of lessons) {
      const subject = lesson.subject?.trim().replace(/\s+/g, ' ');
      const counts = !subject ? unknown : subjects.get(subject) ?? { prepared: 0, unprepared: 0 };
      counts[lesson.state === 'unprepared' ? 'unprepared' : 'prepared'] += 1;
      if (subject) subjects.set(subject, counts);
    }
    if (!lessons.length) return;
    const table = section(target, 'الدروس حسب المادة', 'subjects');
    addHead(table.tHead.insertRow(), ['المادة', 'الحصص', 'محضّرة', 'غير محضّرة']);
    const body = table.tBodies[0];
    for (const [subject, counts] of [...subjects].sort(([first], [second]) => first.localeCompare(second, 'ar'))) {
      const row = body.insertRow();
      cell(row, subject, { heading: true });
      cell(row, counts.prepared + counts.unprepared);
      cell(row, counts.prepared);
      cell(row, counts.unprepared);
    }
    if (unknown.prepared || unknown.unprepared) {
      const row = body.insertRow();
      cell(row, 'حصص تعذّر تحديد مادتها', { heading: true });
      cell(row, unknown.prepared + unknown.unprepared);
      cell(row, unknown.prepared);
      cell(row, unknown.unprepared);
      const review = section(target, 'تفاصيل الحصص التي تعذّر تحديد مادتها', 'subjects');
      addHead(review.tHead.insertRow(), ['المعلّم', 'التاريخ', 'الحصة', 'الفصل']);
      for (const lesson of lessons) {
        if (lesson.subject?.trim()) continue;
        const entry = review.tBodies[0].insertRow();
        for (const value of [lesson.teacher, lesson.date, lesson.period, lesson.classroom]) cell(entry, value || '—');
      }
    }
  }

  function renderTeachers(target, rows, details, dayNames) {
    const teachers = rows.map(row => ({
      ...row,
      ...summarize(row.days.flatMap(lessonFacts), details),
      absentDays: row.days.flatMap((day,i) => day.coveredAbsence ? [dayNames[i]] : []),
      missingDays: row.days.filter(day => day.error && !day.empty).length,
      noSchedule: row.days.some(day => !day.holiday) && row.days.every(day => day.holiday || day.empty),
    })).sort((first, second) => first.name.localeCompare(second.name, 'ar'));
    const showOther = teachers.some(teacher => teacher.other);
    const scheduleColumns = ['عدد الحصص', 'غير متزامنة', 'متزامنة', 'غير محضّرة', ...(showOther ? ['محضّرة أخرى'] : [])];
    const table = section(target, 'إحصائية الأسبوع التفصيلية', 'detailed');
    const head = table.tHead.insertRow();
    cell(head, 'م', { heading: true, rowspan: 2, className: 'number' });
    cell(head, 'اسم المعلّم', { heading: true, rowspan: 2, className: 'teacher' });
    cell(head, 'عدد الدروس', { heading: true, colspan: scheduleColumns.length });
    cell(head, 'العناصر المضافة في الدرس', { heading: true, colspan: fields.length });
    addHead(table.tHead.insertRow(), [...scheduleColumns, ...fields.map(([, label]) => label)]);
    teachers.forEach((teacher, index) => {
      const line = table.tBodies[0].insertRow();
      cell(line, index + 1);
      const absence = teacher.absentDays.length ? 'معلم غائب هذا اليوم · ' + teacher.absentDays.join('، ') : '';
      cell(line, teacher.name + (absence && !teacher.noSchedule ? ' — ' + absence : ''), { heading: true });
      if (teacher.noSchedule || teacher.missingDays === teacher.days.filter(day => !day.holiday).length) {
        cell(line, teacher.noSchedule ? (absence || noSchedule) : 'تعذّرت قراءة جداول الأسبوع', {
          colspan: scheduleColumns.length + fields.length,
          className: teacher.noSchedule ? 'no-schedule' : 'missing-component',
        });
        return;
      }
      const lessonCounts = [teacher.all, teacher.async, teacher.sync, teacher.unprepared, ...(showOther ? [teacher.other] : [])];
      lessonCounts.forEach((value, i) => reported(line, value,
        { partial: teacher.missingDays > 0, className: i === 3 && value ? 'unprepared' : '' }));
      teacher.values.forEach(value => reported(line, value.total,
        { partial: value.missing > 0 || teacher.missingDays > 0, unavailable: value.missing > 0 && !value.known }));
    });
    return teachers.filter(teacher => teacher.noSchedule && !teacher.absentDays.length).length;
  }

  function renderRatios(target, dayNames, days, week) {
    const table = section(target, 'نسب تفعيل العناصر في الدروس المحضّرة', 'ratios');
    addHead(table.tHead.insertRow(), ['اليوم', 'الدروس المحضّرة', ...fields.map(([, label]) => label)]);
    [...days, week].forEach((day, index) => {
      const line = table.tBodies[0].insertRow();
      cell(line, dayNames[index] ?? 'إجمالي الأسبوع', { heading: true });
      if (day.holiday) {
        cell(line, 'إجازة', { className: 'holiday', colspan: fields.length + 1 });
        return;
      }
      reported(line, day.prepared, { partial: day.failures > 0, unavailable: day.failures === day.schedules });
      day.values.forEach(value => reported(line, percent(value.used, value.known),
        { partial: value.missing > 0 || day.failures > 0, unavailable: value.missing > 0 && !value.known }));
    });
    const note = document.createElement('p');
    note.className = 'comprehensive-note';
    note.textContent = 'تُحسب نسبة كل عنصر من الدروس المحضّرة التي أمكن التحقق من ذلك العنصر فيها، مرة واحدة لكل درس.';
    table.closest('section').append(note);
  }

  const hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', {
    day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Asia/Riyadh',
  });
  function dateLabel(day) {
    const parts = Object.fromEntries(hijri.formatToParts(new Date(day + 'T12:00:00Z')).map(part => [part.type, part.value]));
    return `${parts.day}/${parts.month}/${parts.year} هـ`;
  }

  function render({ rows, details, sources, dates, dayNames, week, term, schoolName, target, counts }) {
    const subjectKey = value => String(value ?? '').normalize('NFKC').replace(/[أإآ]/g, 'ا')
      .replace(/[\u064b-\u065f\u0640]/g, '').replace(/\s+/g, ' ').trim();
    const knownNames = new Map();
    for (const row of rows) for (const day of row.days) {
      for (const lesson of lessonFacts(day)) {
        const name = subjectKey(lesson.subject);
        if (name) knownNames.set(name, lesson.subject);
      }
    }
    rows = rows.map(row => ({
      ...row,
      days: row.days.map(day => ({
        ...day,
        periods: day.periods.map(lesson => {
          if (!lesson || lesson.subject?.trim()) return lesson;
          const calendarName = subjectKey(lesson.calendarSubject);
          const title = subjectKey(lesson.title);
          const subject = calendarName !== title ? knownNames.get(calendarName) : undefined;
          if (!subject) return lesson;
          return subject === 'نشاط' ? { ...lesson, subject, state: 'prepared' } : { ...lesson, subject };
        }),
      })),
    }));
    const days = summarizeDays(rows, dates, details);
    const lessons = rows.flatMap(row => row.days.flatMap((day, dayIndex) =>
      lessonFacts(day).map(lesson => ({ ...lesson, teacher: row.name, date: dates[dayIndex] }))));
    const weekStats = {
      ...summarize(lessons, details),
      failures: days.reduce((sum, day) => sum + day.failures, 0),
      schedules: days.reduce((sum, day) => sum + day.schedules, 0),
    };
    const heading = document.createElement('p');
    heading.className = 'comprehensive-heading';
    const range = document.createElement('bdi');
    range.dir = 'ltr';
    range.textContent = `(${dates[0]} - ${dates.at(-1)})`;
    heading.append([term?.name, week, `${dateLabel(dates[0])} إلى ${dateLabel(dates.at(-1))}`].filter(Boolean).join(' · '), ' ', range);
    target.replaceChildren(heading);
    if (schoolName) {
      const school = document.createElement('p');
      school.className = 'comprehensive-school';
      school.textContent = schoolName;
      heading.before(school);
    }
    renderLegend(target);
    renderOverview(target, dayNames, days);
    const empty = renderTeachers(target, rows, details, dayNames);
    renderRatios(target, dayNames, days, weekStats);
    renderSubjects(target, lessons);
    counts.replaceChildren();
    const labels = [
      [`المعلّمون: ${rows.length}`, ''],
      [`متزامن: ${weekStats.sync}`, 'sync'],
      [`غير متزامن: ${weekStats.async}`, 'async'],
      [`${noSchedule}: ${empty}`, 'no-schedule'],
    ];
    if (sources?.componentFailures) labels.push([`طلبات عناصر دروس لم تُقرأ: ${sources.componentFailures}`, 'warning']);
    if (sources?.pageFailures) labels.push([`صفحات دروس تعذّرت قراءتها: ${sources.pageFailures}`, 'warning']);
    if (sources?.recoveredRequests) labels.push([`طلبات نجحت بعد إعادة المحاولة: ${sources.recoveredRequests}`, '']);
    if (weekStats.failures) labels.push([`أيام تعذّرت قراءة جداولها: ${weekStats.failures}`, 'warning']);
    for (const [label, className] of labels) {
      const badge = document.createElement('span');
      badge.className = `badge ${className}`;
      badge.textContent = label;
      counts.append(badge);
    }
  }

  const sharedRead = globalThis.TaqareeriWeeklyComponents;
  const read = Object.assign((rows, signal, progress) => sharedRead(rows, signal, progress, { includeSubjectDetails: true }),
    { lessonIdentifiers: sharedRead.lessonIdentifiers });
  return { title, read, render, printStyles };
};
