globalThis.TaqareeriSchoolServices = (shadow, school, listStudents) => {
  const reports = {
    attendance: { title: 'متابعة رصد حضور الحصص', dateLabel: 'تاريخ الحصص', columns: ['المعلّم', 'الحصة', 'الفصل', 'الرصد'] },
    'teacher-login': { title: 'دخول المعلمين للمنصة', dateLabel: 'من تاريخ', columns: ['المعلّم', 'آخر دخول ظاهر', 'حالة الدخول خلال الفترة'] },
    sheets: { title: 'كشوف متابعة الطلاب', columns: ['الطالب'] },
    engagement: { title: 'تفاعل الطلاب', columns: ['الطالب', 'الفصل', 'الواجبات', 'الاختبارات', 'الأنشطة'] },
    'school-daily': { title: 'لوحة المدرسة اليومية' },
  };
  const trackingTemplate = 'كشف متابعة';
  const periodExamTemplate = 'كشف رصد درجة اختبار الفترة';
  const templates = {
    'المتابعة الأسبوعية': school.weekdays,
    [trackingTemplate]: ['الواجبات', 'المشاركة', 'المشاريع', 'الحضور'],
    [periodExamTemplate]: ['درجة الاختبار'],
    'الواجبات': ['الواجب', 'التسليم', 'ملاحظات'],
    'المشاركة': ['المشاركة', 'ملاحظات'],
    'الدرجات': ['الدرجة', 'الدرجة الكاملة', 'ملاحظات'],
    'كشف فارغ': [],
    'مخصص': [],
  };
  const readTeacherLog = globalThis.TaqareeriStudentLogin(shadow, school, null, 'teachers');
  const readStudentLog = globalThis.TaqareeriStudentLogin(shadow, school, null, 'students');
  const clean = value => String(value ?? '').normalize('NFKC').replace(/[\p{M}ـ\u200e\u200f\u061c]/gu, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/\s+/g, ' ').trim();
  const unknown = '—';
  const regularLesson = lesson => lesson && !/^(?:الراحة|راحة|الفسحة|فسحة|الاستراحة|استراحة)$/.test(clean(lesson.subject));
  const ratio = (count, total) => total ? `${Math.round(100 * count / total)}%` : unknown;
  const dashboardStyles = `
    .dashboard-summary { margin-block-end: 6px; color: #173b40; }
    .dashboard-context { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; margin-block-end: 10px; }
    .dashboard-context strong { font-size: 1.06em; }
    .dashboard-context time { display: inline-block; color: #486662; background: #e7f2ee; border-radius: 6px; padding: 3px 8px; font-variant-numeric: tabular-nums; }
    .dashboard-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; }
    .dashboard-card { min-width: 0; background: #fff; border: 1px solid #d8e7e1; border-block-start: 3px solid var(--accent, #28577a);
      border-radius: 13px; padding: 12px; display: grid; align-content: start; gap: 9px; }
    .dashboard-card h2 { font-size: 1em; margin: 0; }
    .dashboard-card-note { min-height: 2.65em; margin: 0; color: #425e5f; font-size: .84em; }
    .dashboard-indicators { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .dashboard-indicator { text-align: center; min-width: 0; margin: 0; display: grid; justify-items: center; gap: 4px; }
    .dashboard-gauge { display: grid; place-items: center; width: min(92px, 100%); aspect-ratio: 1; margin: 0 auto; border-radius: 50%;
      background: conic-gradient(var(--meter-color) 0 var(--progress), #e5efed var(--progress) 100%); print-color-adjust: exact; }
    .dashboard-gauge[data-unavailable] { background: #e5efed; }
    .dashboard-gauge strong { display: grid; place-items: center; width: 75%; aspect-ratio: 1; border-radius: 50%; background: #fff;
      color: #173b40; direction: ltr; font-size: clamp(1em, 2.5vw, 1.42em); font-variant-numeric: tabular-nums; }
    .dashboard-indicator figcaption { font-weight: 670; color: #204447; }
    .dashboard-indicator small { color: #496662; }
    .dashboard-context time, .dashboard-card, .dashboard-gauge strong { print-color-adjust: exact; }
  `;
  const dashboardPrintStyles = dashboardStyles + `
    .dashboard-summary { break-inside: avoid; margin-block: 10pt; }
    .dashboard-card { break-inside: avoid; box-shadow: none; padding: 8pt; }
    .dashboard-gauge { width: 55pt; }
  `;
  const engagementTableStyles = `
    .engagement-class h2 { margin: 0; }
    .engagement-table :is(th, td) { text-align: center; vertical-align: middle; }
    .engagement-table :is(th, td):nth-child(2) { text-align: start; }
    .engagement-table .row-number { width: 6%; }
    .engagement-table th:nth-child(2) { width: 30%; }
    .engagement-table th:nth-child(3) { width: 13%; }
  `;
  const engagementPrintStyles = engagementTableStyles + `
    body > h1 { display: none; }
    .engagement-print-heading { text-align: center; border-bottom: 1pt solid #548477; margin-bottom: 7pt; padding-bottom: 5pt; break-inside: avoid; break-after: avoid; }
    .engagement-print-heading h1 { margin: 0 0 3pt; color: #17483f; }
    .engagement-print-heading p { margin: 2pt 0; }
    .engagement-print-heading img { display: block; width: 23mm; height: 18mm; object-fit: contain; margin: 0 auto 3pt; }
    .engagement-class-title { display: flex; align-items: baseline; justify-content: space-between; gap: 6pt; margin: 0 0 5pt; break-after: avoid; }
    .engagement-class-title h2 { font-size: 12pt; color: #17483f; }
    .engagement-table :is(th, td) { padding: 2.5pt 3pt; font-size: 8.5pt; line-height: 1.3; white-space: normal; }
    .engagement-table thead th { background: #dceee7; font-weight: 700; }
    .engagement-table tbody tr:nth-child(even) td { background: #f3f8f6; print-color-adjust: exact; }
    .engagement-report { width: 100%; max-width: 100%; min-width: 0; margin-inline: auto; overflow: visible; }
    .engagement-report .engagement-table { width: 100%; min-width: 0; max-width: 100%; table-layout: fixed; }
    .engagement-report .engagement-table th:nth-child(n+4) { width: 17%; }
    .engagement-report :is(h1, h2, p, th, td) { overflow-wrap: anywhere; }
    @media print {
      html, body { width: auto; min-width: 0; max-width: none; margin: 0; padding: 0; }
      .engagement-report { padding-inline: 2mm; }
      .engagement-class + .engagement-class { break-before: page; }
    }
  `;
  const studentSheetStyles = `
    .student-sheet .sheet-entry { display: block; min-width: 0; min-height: 1.4em; }
    .student-sheet[data-period-exam][data-layout="squares"] .sheet-entry { display: grid; place-items: center; box-sizing: border-box;
      width: 1.9em; height: 1.9em; margin-inline: auto; border: 1px solid #617b79; background: #fff; }
    .student-sheet .sheet-entry:focus { outline: 2px solid #136b60; outline-offset: 1px; }
    .student-sheet[data-period-exam] thead th:first-child { width: 10%; }
    .student-sheet[data-period-exam] thead th:nth-child(2) { width: 62%; }
    .student-sheet[data-period-exam] tr > * { text-align: center; vertical-align: middle; }
    .student-sheet.sheet-grid { table-layout: fixed; border-collapse: collapse; width: 100%; }
    .student-sheet.sheet-grid :is(th, td) { position: static; border: 1px solid #9aaca9; padding: 2px; vertical-align: middle; text-align: center; }
    .student-sheet.sheet-grid .sheet-number { width: 4%; }
    .student-sheet.sheet-grid .sheet-student { width: 24%; }
    .student-sheet.sheet-grid tbody .sheet-student { text-align: start; padding-inline: 6px; }
    .student-sheet.sheet-grid .sheet-group { font-weight: 700; color: #173b40; background: var(--sheet-band); white-space: normal; }
    .student-sheet.sheet-grid .sheet-cell { padding: 0; height: 1.6em; font-variant-numeric: tabular-nums; }
    .student-sheet.sheet-grid .sheet-entry { min-width: 0; min-height: 1.5em; padding: 0; overflow-wrap: anywhere; background: transparent; }
    .student-sheet.sheet-grid .sheet-total { background: #e5ecea; border-inline-end: 1.5px solid #718985; }
    .student-sheet.sheet-grid :is(.sheet-group, .sheet-total) { print-color-adjust: exact; }
    .student-sheet.sheet-plain { table-layout: fixed; width: 100%; font-size: 9pt; }
    .student-sheet.sheet-plain :is(th, td) { border: 1px solid #9aaca9; text-align: center; vertical-align: middle; padding: 2pt 4pt; }
    .student-sheet.sheet-plain thead th { font-weight: 700; color: #173b40; background: var(--sheet-band, #e7f2ee); print-color-adjust: exact; }
    .student-sheet.sheet-plain .sheet-number { width: 5%; }
    .student-sheet.sheet-plain .sheet-student { width: 27%; }
    .student-sheet.sheet-plain tbody :nth-child(2) { text-align: start; }
    .student-sheet.sheet-plain .sheet-entry { min-height: 1.2em; overflow-wrap: anywhere; }
  `;
  const sheetPrintStyles = `
    .student-sheet-masthead { display: grid; grid-template-columns: minmax(0, 1fr) 30mm minmax(0, 1fr);
      align-items: center; gap: 4pt 9pt; margin: 0 0 4pt; color: #153e40; text-align: center; }
    .student-sheet-masthead :is(.sheet-administration, .sheet-period) { display: grid; gap: 2pt; min-width: 0; overflow-wrap: anywhere; }
    .student-sheet-masthead .student-sheet-school { font-weight: 700; }
    .student-sheet-title { margin: 0 0 4pt; text-align: center; color: #153e40; }
    .student-sheet-logo { display: block; width: 26mm; height: 20mm; object-fit: contain; margin-inline: auto; }
    .student-sheet-details { display: flex; flex-wrap: wrap; justify-content: center; gap: 3pt 28pt;
      margin: 3pt 0; padding: 0 6pt; text-align: center; }
    .student-sheet-details span { overflow-wrap: anywhere; }
    .student-sheet-context { display: flex; flex-wrap: wrap; align-items: baseline; gap: 3pt 12pt; margin: 4pt 0 5pt; }
    .student-sheet-context .student-sheet-count { padding: 1pt 5pt; background: #edf4f1; border: 1px solid #c8d8d2;
      border-radius: 3px; print-color-adjust: exact; }
    .student-sheet tbody tr { height: var(--sheet-row-height, auto); }
    .student-sheet.sheet-grid { font-size: 8.5pt; }
    .student-sheet.sheet-grid thead .sheet-cell { font-size: 7pt; }
    .student-sheet-exam :is(.student-sheet, .student-sheet-masthead, .student-sheet-details, .student-sheet-context, .student-sheet-signature) {
      width: min(100%, 148mm); margin-inline: auto; }
    .student-sheet[data-period-exam] thead th { background: #dceae7; color: #153e40; font-weight: 700; }
    .student-sheet[data-period-exam] tbody td { padding-block: 3pt; }
    .student-sheet[data-period-exam] tbody td:first-child { color: #466564; background: #f1f6f4; }
    .student-sheet[data-period-exam] tbody tr:nth-child(even) td:not(:first-child) { background: #fafcfb; }
    .student-sheet[data-period-exam] :is(th, td) { print-color-adjust: exact; }
    .student-sheet-signature { display: flex; align-items: end; gap: 8pt; margin-block: 11pt 0;
      min-height: 17pt; break-inside: avoid; }
    .student-sheet-signature .signature-line { width: 40mm; border-bottom: 1px solid #708b85; }
  `;
  const landscapeSheetGrid = `
    @media print {
      .student-sheet.sheet-grid .sheet-cell { height: 1.3em; }
      .student-sheet.sheet-grid .sheet-entry { min-height: 1.2em; }
      .student-sheet.sheet-grid tbody :is(th, td) { padding-block: 0; }
    }
  `;
  const portraitSheetPage = `
    @page { margin: 8mm 12mm; }
    @media screen { body { width: 186mm; max-width: calc(100% - 32px); padding: 0; } }
    @media print {
      body { width: auto; max-width: 100%; padding: 0; }
      .student-sheet { width: 100%; max-width: 100%; }
    }
  `;

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    .school-service { width: min(1040px, calc(100vw - 28px)); }
    .school-service .body { display: grid; gap: 12px; }
    .school-service :is(label, output) { font-size: .94em; }
    .school-service .toolbar select { font: inherit; border: 1px solid #c9d8d5; border-radius: 8px; padding: 7px; background: #fff; color: inherit; max-width: 100%; }
    .school-service progress { width: 100%; accent-color: #136b60; }
    .school-service .school-service-results { overflow: auto; max-height: 54vh; border: 1px solid #d1e1dd; border-radius: 10px; }
    .school-service table { min-width: 520px; }
    .school-service :is(td, th):not(:first-child) { text-align: center; }
    .school-service [contenteditable] { min-width: 72px; background: #fff; }
    .school-service .sheet-grid { min-width: var(--sheet-screen-width); }
    .school-service [data-sheet-details] { flex-basis: 100%; }
    .school-service .metric { color: #154e45; background: #e7f4ee; border: 1px solid #cde3d8; }
    ${engagementTableStyles}
    #school-service-engagement .engagement-class + .engagement-class { margin-top: 14px; }
    #school-service-engagement .engagement-class-title { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px; padding: 8px 12px; background: #e4f0eb; color: #17483f; }
    #school-service-engagement .engagement-class-title h2 { font-size: 1em; }
    #school-service-engagement .engagement-table :is(th, td):nth-child(2) { text-align: start; }
    ${dashboardStyles}
    ${studentSheetStyles}
    #school-service-school-daily { width: min(1120px, calc(100vw - 28px)); background: #f2f7f5; }
    #school-service-school-daily [data-status]:empty { display: none; }
    #school-service-school-daily [data-status] { margin: 0; padding: 7px 10px; border-inline-start: 3px solid #6b9f93; background: #e8f3ef; color: #305951; border-radius: 5px; }
    #school-service-school-daily .dashboard-card { box-shadow: 0 4px 15px #143b3610; }
    @media (max-width: 485px) {
      .dashboard-grid { grid-template-columns: minmax(0, 1fr); }
      #school-service-school-daily .body { padding-inline: 12px; }
    }
  `);
  shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet];

  async function daySchedules(date, signal, progress) {
    if (school.weekday(date) >= school.weekdays.length) throw Error('اختر يومًا دراسيًا من الأحد إلى الخميس.');
    progress('قراءة قائمة المعلمين…');
    const roster = await school.loadTeachers(AbortSignal.any([signal, AbortSignal.timeout(15000)]));
    const visited = new Set();
    const rows = await school.readDay(roster.teachers, date, signal, (_, index) => {
      visited.add(index);
      progress(`قراءة الجداول · ${visited.size} من ${roster.teachers.length}`);
    }, pending => progress(`إعادة قراءة ${pending} من الجداول…`), { allowUnknownPreparation: true });
    return { rows, schoolName: roster.schoolName, rosterIncomplete: roster.incomplete,
      incomplete: roster.incomplete || rows.some(row => row.error) };
  }

  function endedLessons(row, date, now) {
    return row.periods.flatMap((lesson, slot) => {
      if (!regularLesson(lesson) || date > now.date) return [];
      const ended = date < now.date || (Number.isInteger(lesson.endMinutes)
        ? lesson.endMinutes <= now.minutes : lesson.ended === true);
      if (!ended) return [];
      return [{ slot, lesson }];
    });
  }

  function schoolTime() {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Riyadh', hourCycle: 'h23', hour: 'numeric', minute: 'numeric',
    }).formatToParts(new Date());
    const { hour, minute } = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return { date: school.localDate(), minutes: Number(hour) * 60 + Number(minute) };
  }

  function attendanceStatus(value) {
    return value === true ? 'تم الرصد' : value === false ? 'لم يُرصد' : 'غير متحقق';
  }

  async function attendance(date, signal, progress) {
    const schedules = await daySchedules(date, signal, progress);
    const now = schoolTime();
    const rows = schedules.rows.flatMap(row => endedLessons(row, date, now).map(({ slot, lesson }) =>
      [row.name, school.ordinals[slot], lesson.classroom || unknown, attendanceStatus(lesson.attendance)]));
    const positive = rows.filter(row => row[3] === 'تم الرصد').length;
    const negative = rows.filter(row => row[3] === 'لم يُرصد').length;
    return { rows, metrics: [['الحصص المنتهية المقروءة', rows.length], ['تم الرصد', positive], ['لم يُرصد', negative],
      ['غير متحقق', rows.length - positive - negative]], note: schedules.incomplete ? 'تغطية الجداول غير مكتملة.' : '' };
  }

  async function teacherLogins(from, signal, progress) {
    const today = school.localDate();
    progress('قراءة أسماء المعلمين وسجل المستخدمين…');
    const [roster, log] = await Promise.all([
      school.loadTeachers(AbortSignal.any([signal, AbortSignal.timeout(15000)])), readTeacherLog(signal),
    ]);
    const counts = new Map();
    for (const { name } of roster.teachers) counts.set(clean(name), (counts.get(clean(name)) || 0) + 1);
    const byName = new Map();
    for (const record of log.rows) {
      const key = clean(record.student);
      byName.set(key, byName.has(key) ? null : record);
    }
    const rows = roster.teachers.map(({ name }) => {
      const key = clean(name);
      const match = counts.get(key) === 1 ? byName.get(key) : null;
      const status = match?.date && match.date <= today && match.date >= from ? 'دخل'
        : match?.never || (match?.latest && match.date && match.date < from) ? 'لم يدخل' : 'غير متحقق';
      return [name, match?.display || unknown, status];
    });
    const rank = { دخل: 0, 'لم يدخل': 1, 'غير متحقق': 2 };
    rows.sort((a, b) => rank[a[2]] - rank[b[2]] || a[0].localeCompare(b[0], 'ar'));
    return { rows, metrics: [['المعلّمون', rows.length], ['دخلوا', rows.filter(row => row[2] === 'دخل').length],
      ['لم يدخلوا', rows.filter(row => row[2] === 'لم يدخل').length], ['غير متحقق', rows.filter(row => row[2] === 'غير متحقق').length]],
      note: [`الفترة من ${from} إلى ${today}`, log.incomplete || roster.incomplete ? 'التغطية غير مكتملة.' : ''].filter(Boolean).join(' · ') };
  }

  async function readStudentStatistics(signal, progress) {
    const schoolId = school.selectedSchoolId();
    if (!schoolId) throw Error(school.schoolAccessMessage);
    const semesterPage = new URL('/SchoolManagmentReports/TeacherDetailsReport/EducationalReports', location.origin);
    semesterPage.searchParams.set('SchoolId', schoolId);
    const request = (url, body) => fetch(url, { method: body ? 'POST' : 'GET', body, credentials: 'same-origin',
      redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
    const response = await request(semesterPage);
    if (!response.ok) throw Error('تعذّر قراءة الفصل الدراسي من مدرستي.');
    const parser = new DOMParser();
    const semester = parser.parseFromString(await response.text(), 'text/html').querySelector('#SemesterId, select[name="SemesterId" i]');
    const choice = semester?.selectedOptions[0]?.value ? semester.selectedOptions[0]
      : [...semester?.options ?? []].find(option => option.value && !option.disabled);
    if (!choice || !/^[\w%+/=.-]{1,256}$/.test(choice.value)) throw Error('تعذّر تحديد الفصل الدراسي من مدرستي.');
    const endpoint = new URL('/SchoolManagmentReports/StudentStatistics/GetStudentReport', location.origin);
    endpoint.searchParams.set('SchoolId', schoolId);
    const categories = ['الواجبات', 'الاختبارات', 'الانشطه'];
    function metric(card, category) {
      const section = [...card.querySelectorAll('.my-2')].find(node =>
        clean(node.querySelector('a')?.textContent).replace(/ة/g, 'ه').includes(category));
      const value = section?.querySelector('.progress-bar[aria-valuenow]')?.getAttribute('aria-valuenow');
      const label = clean(section?.querySelector('label')?.textContent);
      const fraction = label.match(/([\d,]+)\s+من\s+([\d,]+)/);
      if (fraction) {
        const [done, total] = fraction.slice(1).map(number => Number(number.replaceAll(',', '')));
        return total && done <= total ? `${ratio(done, total)} · ${done} من ${total}` : unknown;
      }
      if (value?.trim() && Number(value) >= 0 && Number(value) <= 100) {
        return `${Math.round(Number(value))}%`;
      }
      return unknown;
    }
    async function readPage(pageNumber) {
      const body = new URLSearchParams({ semesterId: choice.value, pageNumber: String(pageNumber), searchInput: '',
        SelectedStageId: '', SelectedTrees_2: '', SelectedTrees_3: '', SelectedTrees_4: '', classroomId: '', NationalId: '' });
      const response = await request(endpoint, body);
      if (!response.ok) throw Error('تعذّر قراءة تقرير إحصائيات الطلاب.');
      const payload = await response.json();
      if (typeof payload?.html !== 'string' || payload.html.length > 3000000) throw Error('لم تُرجع مدرستي صفحات الإحصائيات.');
      const page = parser.parseFromString(payload.html, 'text/html');
      const records = [...page.querySelectorAll('.card')].flatMap(card => {
        const name = card.querySelector('h4')?.textContent.trim().replace(/^اسم الطالب\s*[:：]\s*/, '');
        if (!name || !card.querySelector('.progress-bar, .my-2 label')) return [];
        return [{ name, metrics: categories.map(category => metric(card, category)) }];
      });
      const none = /^(?:لا توجد (?:نتائج|بيانات|سجلات)(?: مطابقه)?|لم يتم العثور على (?:نتائج|بيانات))\.?$/.test(
        clean(page.body?.textContent).replace(/ة/g, 'ه'));
      if (!records.length && !none) throw Error('لم تظهر بطاقات إحصائيات الطلاب في مدرستي.');
      return { records, pages: Number(payload.totalPages) };
    }
    const first = await readPage(1);
    const total = Number.isInteger(first.pages) && first.pages > 0 ? Math.min(first.pages, 200) : 1;
    const pages = [first.records];
    let incomplete = !Number.isInteger(first.pages) || first.pages > total;
    let next = 2;
    let done = 1;
    progress(`قراءة إحصائيات الطلاب · ${done} من ${total}`);
    await Promise.all(Array.from({ length: Math.min(3, total - 1) }, async () => {
      while (next <= total) {
        signal.throwIfAborted();
        const index = next++;
        try { pages[index - 1] = (await readPage(index)).records; }
        catch { signal.throwIfAborted(); incomplete = true; }
        progress(`قراءة إحصائيات الطلاب · ${++done} من ${total}`);
      }
    }));
    const seen = new Set();
    const records = pages.flatMap(page => {
      if (!page.length) return [];
      const signature = JSON.stringify(page);
      if (seen.has(signature)) { incomplete = true; return []; }
      seen.add(signature);
      return page;
    });
    return { records, semester: choice.textContent.trim(), incomplete };
  }

  async function engagement(signal, progress) {
    progress('قراءة إحصائيات الطلاب للفصل الدراسي…');
    const schoolId = school.selectedSchoolId() || undefined;
    const [stats, roster] = await Promise.all([
      readStudentStatistics(signal, progress),
      listStudents(AbortSignal.any([signal, AbortSignal.timeout(35000)]), schoolId)
        .catch(() => ({ records: [], incomplete: true })),
    ]);
    const classes = new Map();
    for (const student of roster.records) {
      const key = clean(student.name);
      classes.set(key, classes.has(key) ? '' : student.classroom);
    }
    const rows = stats.records.map(({ name, metrics }) => [name, classes.get(clean(name)) || unknown, ...metrics]);
    return { groups: groupEngagement(rows), schoolId,
      note: [stats.semester, stats.incomplete ? 'قُرئ جزء من صفحات الإحصائيات.' : '',
        roster.incomplete || rows.some(row => row[1] === unknown) ? 'بعض الفصول لم تُربط بأسماء الطلاب.' : ''].filter(Boolean).join(' · ') };
  }

  const engagementOrder = new Intl.Collator('ar', { numeric: true });
  const unmatchedClass = 'طلاب تعذّر تحديد فصلهم';
  function groupEngagement(rows) {
    const groups = new Map();
    for (const row of rows) {
      const classroom = row[1];
      if (!groups.has(classroom)) groups.set(classroom, []);
      groups.get(classroom).push(row);
    }
    const ordinal = name => {
      const match = clean(name).match(/(?:^|الصف )(?:ال)?(اول|ثاني|ثالث|رابع|خامس|سادس)(?=\s|$)/);
      return ['اول', 'ثاني', 'ثالث', 'رابع', 'خامس', 'سادس'].indexOf(match?.[1]) + 1 || 7;
    };
    const stage = name => {
      const label = clean(name);
      if (/ابتدا[ئي]/.test(label) || /\sب\s*\d/.test(label)) return 0;
      if (label.includes('متوسط') || /\sم\s*\d/.test(label)) return 1;
      if (label.includes('ثانو') || /\sث\s*\d/.test(label)) return 2;
      return 3;
    };
    return [...groups].sort(([a], [b]) => Number(a === unknown) - Number(b === unknown) ||
      stage(a) - stage(b) || ordinal(a) - ordinal(b) || engagementOrder.compare(a, b)).map(([classroom, students]) => ({
      classroom, rows: students.sort((a, b) => engagementOrder.compare(a[0], b[0])),
    }));
  }

  function engagementMetrics(rows) {
    const avg = index => {
      const values = rows.map(row => row[index]).filter(value => value !== unknown).map(value => parseInt(value, 10));
      return values.length ? `${Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)}%` : unknown;
    };
    return [['الطلاب المقروءون', rows.length], ['متوسط الواجبات المقروءة', avg(2)],
      ['متوسط الاختبارات المقروءة', avg(3)], ['متوسط الأنشطة المقروءة', avg(4)]];
  }

  function loginRate(log, records, complete, date) {
    if (!log) return { count: null, total: null };
    const entered = log.rows.filter(row => row.date === date);
    if (!complete || !records.length) return { count: entered.length, total: null };
    const names = new Map();
    const namesRead = new Map();
    const nameKey = name => clean(name).replace(/\s/g, '');
    const keys = new Set(records.map(record => record.key).filter(Boolean));
    const matched = new Set();
    for (const record of records) {
      const name = nameKey(record.name);
      names.set(name, names.has(name) ? null : record);
    }
    for (const row of entered) {
      const name = nameKey(row.student);
      namesRead.set(name, (namesRead.get(name) ?? 0) + 1);
    }
    for (const row of entered) {
      const name = nameKey(row.student);
      if (row.nationalKey && keys.has(row.nationalKey)) matched.add(row.nationalKey);
      else {
        const record = names.get(name);
        if (record && namesRead.get(name) === 1 && !(record.key && row.nationalKey)) matched.add(record.key || name);
      }
    }
    const partial = Boolean(log.incomplete || matched.size !== entered.length || log.rows.some(row => !row.date && !row.never));
    return { count: matched.size, total: partial && !matched.size ? null : records.length, partial };
  }

  async function dailyDashboard(date, signal, progress) {
    const teachingDay = school.weekday(date) < school.weekdays.length;
    const studentsForDate = readStudentLog(signal).catch(() => null);
    const studentRosterRequest = studentsForDate.then(async log => {
      if (!log) return null;
      const currentSchool = school.selectedSchoolId();
      const scope = log.scope || currentSchool || undefined;
      const budget = AbortSignal.timeout(35000);
      const rosterSignal = AbortSignal.any([signal, budget]);
      const first = await listStudents(AbortSignal.any([rosterSignal, AbortSignal.timeout(22000)]), scope).catch(() => null);
      if (!scope || (first && !first.incomplete) || rosterSignal.aborted
          || (log.scope && log.scope.toLowerCase() !== currentSchool.toLowerCase())) return first;
      const retry = await listStudents(rosterSignal).catch(() => null);
      return retry && (!retry.incomplete || retry.records.length > (first?.records.length ?? 0)) ? retry : first;
    }).catch(() => null);
    const [schedules, teachers, students, studentRoster] = await Promise.all([
      teachingDay ? daySchedules(date, signal, progress) : { rows: [], incomplete: false },
      readTeacherLog(signal).catch(() => null),
      studentsForDate,
      studentRosterRequest,
    ]);
    signal.throwIfAborted();
    const now = schoolTime();
    const lessons = schedules.rows.filter(row => !row.error).flatMap(row => row.periods.filter(regularLesson));
    const ended = schedules.rows.filter(row => !row.error).flatMap(row => endedLessons(row, date, now).map(item => item.lesson));
    const preparedLessons = lessons.filter(lesson => ['sync', 'async', 'prepared'].includes(lesson.state));
    const sync = preparedLessons.filter(lesson => (lesson.calendarMode ?? lesson.state) === 'sync').length;
    const async = preparedLessons.filter(lesson => (lesson.calendarMode ?? lesson.state) === 'async').length;
    const unprepared = lessons.filter(lesson => lesson.state === 'unprepared').length;
    const recorded = ended.filter(lesson => lesson.attendance === true).length;
    const unrecorded = ended.filter(lesson => lesson.attendance === false).length;
    const teacherLogin = loginRate(teachers, schedules.rows, !schedules.rosterIncomplete, date);
    const studentLogin = loginRate(students, studentRoster?.records ?? [], studentRoster && !studentRoster.incomplete, date);
    return {
      date, schoolName: schedules.schoolName,
      preparation: [[preparedLessons.length, unprepared], [sync, async]], recording: [recorded, unrecorded],
      teacherLogin, studentLogin,
      note: [!teachingDay ? 'اليوم خارج أيام الدراسة الأسبوعية.' : '',
        schedules.incomplete ? 'تغطية الجداول غير مكتملة.' : '',
        !teachers || !students ? 'تعذّر قراءة أحد سجلات الدخول.' : '',
        teachers?.incomplete || students?.incomplete || teacherLogin.partial || studentLogin.partial ? 'تغطية سجلات الدخول جزئية.' : '',
        students && !studentLogin.total ? 'لم تكتمل مطابقة سجل الطلاب بقائمة المدرسة.' : ''].filter(Boolean).join(' '),
    };
  }

  function drawDashboard(target, data) {
    function element(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = String(text);
      return node;
    }
    const context = element('div', 'dashboard-context');
    if (data.schoolName) context.append(element('strong', '', data.schoolName));
    const time = element('time', '', data.date);
    time.dateTime = data.date;
    time.dir = 'ltr';
    context.append(time);
    const grid = element('div', 'dashboard-grid');
    function card(title, accent, caption, measures) {
      const section = element('section', 'dashboard-card');
      section.style.setProperty('--accent', accent);
      const indicators = element('div', 'dashboard-indicators');
      for (const [label, count, denominator, color, partial] of measures) {
        const percent = partial && denominator ? `${Math.floor(100 * count / denominator)}%`
          : count === null ? unknown : ratio(count, denominator);
        const figure = element('figure', 'dashboard-indicator');
        const gauge = element('div', 'dashboard-gauge');
        gauge.style.setProperty('--meter-color', color);
        gauge.style.setProperty('--progress', percent === unknown ? '0%' : percent);
        if (percent === unknown) gauge.setAttribute('data-unavailable', '');
        const reading = percent === unknown && count !== null ? count : partial && percent !== unknown ? '≥' + percent : percent;
        gauge.append(element('strong', '', reading));
        figure.append(gauge, element('figcaption', '', label));
        figure.append(element('small', '', denominator ? `${partial ? 'حد أدنى مؤكد · ' : ''}${count} من ${denominator}`
          : count === null ? 'غير متاح' : 'عدد الدخول المقروء · النسبة غير متاحة'));
        indicators.append(figure);
      }
      section.append(element('h2', '', title), element('p', 'dashboard-card-note', caption), indicators);
      grid.append(section);
    }
    function paired(title, caption, labels, values, colors) {
      const denominator = values ? values[0] + values[1] : null;
      card(title, colors[0], caption, labels.map((label, i) =>
        [label, denominator ? values[i] : null, denominator, colors[i]]));
    }
    const [prep, modes] = data.preparation;
    paired('التحضير', 'من الحصص التي تأكّدت حالة تحضيرها.', ['محضّرة', 'غير محضّرة'], prep, ['#11a690', '#e67142']);
    paired('نوع التحضير', 'من الحصص التي تأكّد أنها متزامنة أو غير متزامنة.',
      ['متزامنة', 'غير متزامنة'], modes, ['#3979e3', '#8a53d0']);
    paired('رصد حضور الحصص', 'من الحصص المنتهية التي تأكّدت حالة رصدها.',
      ['تم الرصد', 'لم يُرصد'], data.recording, ['#17a58d', '#e69b29']);
    card('دخول المنصة', '#655acb', 'من قائمة المدرسة. عند نقص السجل تظهر النسبة المؤكدة حتى الآن.', [
      ['المعلّمون', data.teacherLogin.count, data.teacherLogin.total, '#427bdf', data.teacherLogin.partial],
      ['الطلاب', data.studentLogin.count, data.studentLogin.total, '#8759cf', data.studentLogin.partial],
    ]);
    target.replaceChildren(context, grid);
    target.hidden = false;
  }

  function addRow(table, values, heading, fields) {
    const row = table.insertRow();
    values.forEach((value, index) => {
      const cell = document.createElement(heading ? 'th' : 'td');
      if (heading) cell.scope = 'col';
      if (!heading && fields?.[index]) {
        const entry = document.createElement('span');
        entry.className = 'sheet-entry';
        entry.contentEditable = 'plaintext-only';
        entry.setAttribute('aria-label', fields[index]);
        entry.textContent = value;
        cell.append(entry);
      } else cell.textContent = value;
      row.append(cell);
    });
    return row;
  }

  const dialogs = new Map();
  function createDialog(key) {
    const config = reports[key];
    const isSheet = key === 'sheets';
    const isDashboard = key === 'school-daily';
    const isEngagement = key === 'engagement';
    const dialog = document.createElement('dialog');
    dialog.id = `school-service-${key}`;
    dialog.className = 'school-service';
    dialog.dir = 'rtl';
    dialog.setAttribute('aria-labelledby', dialog.id + '-title');
    dialog.innerHTML = `<header><h1 id="${dialog.id}-title">${config.title}</h1><button type="button" data-close>إغلاق</button></header>
      <section class="body">
        <div class="toolbar">
          ${config.dateLabel ? `<label>${config.dateLabel} <input type="date" data-date required></label>` : ''}
          <button type="button" data-load class="primary">${isSheet ? 'جلب الفصول' : isDashboard ? 'تحديث اللوحة' : 'جلب التقرير'}</button>
          <button type="button" data-stop hidden>إيقاف</button><button type="button" data-print disabled>طباعة أو حفظ PDF</button>
          ${isEngagement ? '<button type="button" data-engagement-excel disabled>تنزيل Excel</button>' : ''}
        </div>
        ${isEngagement ? `<div class="toolbar" data-engagement-options hidden>
          <label>الفصل <select data-engagement-class></select></label>
          <label>اتجاه الطباعة <select data-engagement-orientation><option value="portrait">عمودي</option><option value="landscape">أفقي</option></select></label>
          <label>اسم المدرسة <input type="text" data-engagement-school maxlength="150"></label>
          <label><input type="checkbox" data-engagement-logo> إظهار شعار وزارة التعليم</label>
        </div>` : ''}
        ${isSheet ? `<div class="toolbar" data-sheet-options hidden>
          <label>الفصل <select data-class></select></label>
          <label>نوع الكشف <select data-template>${Object.keys(templates).map(label => `<option>${label}</option>`).join('')}</select></label>
          <label>شكل الخانات <select data-sheet-layout><option value="plain">عادي</option><option value="squares">مربعات</option></select></label>
          <label>اتجاه الطباعة <select data-sheet-orientation><option value="landscape">عرضي</option><option value="portrait">طولي</option></select></label>
          <label data-custom-label hidden>عناوين الأعمدة <input data-custom maxlength="220" placeholder="افصل بين العناوين بفاصلة"></label>
          <div class="toolbar" data-sheet-details>
            <label>الإدارة التعليمية <input data-sheet-administration maxlength="150"></label>
            <label>مكتب التعليم <input data-sheet-office maxlength="150"></label>
            <label>اسم المدرسة <input data-sheet-school maxlength="150"></label>
            <label>الفصل الدراسي <input data-sheet-term maxlength="80"></label>
            <label>العام الدراسي <input data-sheet-year maxlength="40"></label>
            <label>المادة <input data-sheet-subject maxlength="120"></label>
            <label>اسم المعلّم <input data-sheet-teacher maxlength="120"></label>
            <label><input type="checkbox" data-sheet-logo> إظهار شعار وزارة التعليم</label>
            <label><input type="checkbox" data-sheet-signature> إظهار خانة توقيع المعلّم</label>
          </div>
          <div class="toolbar" data-exam-options hidden>
            <label>مسمّى الاختبار <input data-exam-title maxlength="140" placeholder="كشف رصد درجة اختبار الفترة"></label>
          </div>
        </div>` : ''}
        <p data-status role="status"></p><progress data-progress aria-label="جاري جلب البيانات" hidden></progress>
        <div class="${isDashboard ? 'dashboard-summary' : 'counts'}" data-metrics hidden></div>
        ${isDashboard ? '' : '<div class="school-service-results" data-results hidden></div>'}
      </section>`;
    shadow.append(dialog);
    const get = attr => dialog.querySelector(`[data-${attr}]`);
    const status = get('status');
    const metrics = get('metrics');
    const result = get('results');
    const load = get('load');
    const print = get('print');
    const date = get('date');
    if (date) date.value = date.max = school.localDate();
    let operation;
    let data;
    let roster;
    let sheetScope;
    let engagementScope;
    let reportDate = school.localDate();
    const sheetLayouts = new Map([[trackingTemplate, 'squares']]);
    const sheetOrientations = new Map([[periodExamTemplate, 'portrait']]);
    const sheetDrafts = new Map();
    let activeSheet;

    function saveSheetEntries() {
      const table = result.querySelector('.student-sheet');
      if (!activeSheet || !table) return;
      const entries = sheetDrafts.get(activeSheet) ?? new Map();
      for (const entry of table.querySelectorAll('[data-sheet-entry]')) {
        if (entry.textContent) entries.set(entry.dataset.sheetEntry, entry.textContent);
        else entries.delete(entry.dataset.sheetEntry);
      }
      if (entries.size) sheetDrafts.set(activeSheet, entries);
      else sheetDrafts.delete(activeSheet);
    }

    function drawSheetTable(table, columns, rows, options) {
      const { layout, periodExam, tracking } = options;
      const grouped = layout === 'squares' && !periodExam && columns.length > 1;
      const headers = ['م', ...columns];
      const labels = columns.slice(1);
      const drafts = sheetDrafts.get(activeSheet);
      const plain = !grouped && !periodExam;
      const bands = ['#e6efdc', '#dfeaf4', '#f8ebd6', '#e8e2f2'];
      table.className = grouped ? 'student-sheet sheet-grid' : plain ? 'student-sheet sheet-plain' : 'student-sheet';
      table.dataset.layout = layout;
      table.toggleAttribute('data-period-exam', periodExam);
      const head = table.createTHead();
      let fields = labels.map((name, index) => ({ name, index, slot: 1 }));
      if (grouped) {
        const groups = addRow(head, headers, true);
        const slots = head.insertRow();
        groups.cells[0].className = 'sheet-number';
        groups.cells[1].className = 'sheet-student';
        groups.cells[0].rowSpan = groups.cells[1].rowSpan = 2;
        fields = labels.flatMap((name, index) => {
          const size = tracking && name !== 'المشاريع' ? 10 : 5;
          const group = groups.cells[index + 2];
          group.colSpan = size + 1;
          group.scope = 'colgroup';
          group.className = 'sheet-group';
          group.style.setProperty('--sheet-band', bands[index % bands.length]);
          return [...Array.from({ length: size }, (_, i) => ({ name, index, slot: i + 1 })), { name, index, slot: 'T' }];
        });
        table.style.setProperty('--sheet-screen-width', `${220 + fields.length * 24}px`);
        for (const { name, slot } of fields) {
          const th = document.createElement('th');
          th.scope = 'col';
          th.textContent = slot;
          th.title = slot === 'T' ? `مجموع ${name}` : `${name} ${slot}`;
          th.className = slot === 'T' ? 'sheet-cell sheet-total' : 'sheet-cell';
          slots.append(th);
        }
      } else {
        const heading = addRow(head, headers, true);
        if (plain) {
          heading.cells[0].className = 'sheet-number';
          heading.cells[1].className = 'sheet-student';
          labels.forEach((_, index) => heading.cells[index + 2].style.setProperty('--sheet-band', bands[index % bands.length]));
        }
      }
      const body = table.createTBody();
      const fixed = 2;
      rows.forEach(([name], index) => {
        const keys = fields.map(field => JSON.stringify([index, field.index, field.slot]));
        const captions = fields.map(field => field.slot === 'T' ? `مجموع ${field.name}` : field.name + (grouped ? ' ' + field.slot : ''));
        const row = addRow(body, [index + 1, name, ...keys.map(key => drafts?.get(key) ?? '')],
          false, [...Array(fixed).fill(''), ...captions]);
        if (grouped) row.cells[1].className = 'sheet-student';
        fields.forEach((field, position) => {
          const cell = row.cells[fixed + position];
          cell.firstElementChild.dataset.sheetEntry = keys[position];
          if (grouped) cell.className = field.slot === 'T' ? 'sheet-cell sheet-total' : 'sheet-cell';
        });
      });
    }
    function drawMetrics(values) {
      metrics.replaceChildren();
      for (const [name, value] of values) {
        const badge = document.createElement('span');
        badge.className = 'badge metric';
        badge.textContent = `${name} · ${value}`;
        metrics.append(badge);
      }
      metrics.hidden = !metrics.childElementCount;
    }
    function draw(columns, rows, sheetOptions) {
      drawMetrics(data.metrics ?? []);
      const table = document.createElement('table');
      if (sheetOptions) drawSheetTable(table, columns, rows, sheetOptions);
      else {
        addRow(table.createTHead(), ['م', ...columns], true);
        const body = table.createTBody();
        rows.forEach((row, index) => addRow(body, [index + 1, ...row], false));
      }
      result.replaceChildren(table);
      result.hidden = !rows.length;
      print.disabled = !rows.length && key !== 'school-daily';
    }
    function visibleEngagementGroups() {
      const selected = get('engagement-class').value;
      return selected ? data.groups.filter(group => group.classroom === selected) : data.groups;
    }
    function drawEngagement() {
      const groups = visibleEngagementGroups();
      const fragment = document.createDocumentFragment();
      for (const { classroom, rows } of groups) {
        const section = document.createElement('section');
        section.className = 'engagement-class';
        const heading = document.createElement('div');
        heading.className = 'engagement-class-title';
        const label = document.createElement('h2');
        label.textContent = classroom === unknown ? unmatchedClass : `الفصل ${classroom}`;
        const count = document.createElement('span');
        count.textContent = `عدد الطلاب ${rows.length}`;
        heading.append(label, count);
        const table = document.createElement('table');
        table.className = 'engagement-table';
        addRow(table.createTHead(), ['م', ...config.columns], true).cells[0].className = 'row-number';
        const body = table.createTBody();
        rows.forEach((row, index) => addRow(body, [index + 1, ...row], false));
        section.append(heading, table);
        fragment.append(section);
      }
      result.replaceChildren(fragment);
      result.scrollTop = 0;
      result.hidden = !groups.length;
      drawMetrics(engagementMetrics(groups.flatMap(group => group.rows)));
      print.disabled = get('engagement-excel').disabled = !groups.length;
    }
    function drawSheet() {
      if (!roster) return;
      saveSheetEntries();
      const selected = get('class').value;
      const type = get('template').value;
      const layout = sheetLayouts.get(type) ?? 'plain';
      const periodExam = type === periodExamTemplate;
      get('sheet-layout').value = layout;
      get('sheet-orientation').value = sheetOrientations.get(type) ?? 'landscape';
      get('custom-label').hidden = type !== 'مخصص';
      get('exam-options').hidden = !periodExam;
      const columns = type === 'مخصص' ? get('custom').value.split(/[,،]/).map(value => value.trim()).filter(Boolean).slice(0, 8) : templates[type];
      activeSheet = JSON.stringify([selected, type, columns]);
      const students = roster.records.filter(record => record.classroom === selected)
        .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
      const title = type === 'الدرجات' ? 'كشف الدرجات' : type === 'مخصص' ? 'كشف متابعة مخصص' : type;
      data = { title, periodExam, classroom: selected, partial: roster.incomplete, studentCount: students.length,
        note: [selected, type, roster.incomplete ? 'تغطية القائمة جزئية.' : ''].filter(Boolean).join(' · '),
        metrics: [['الطلاب', students.length]] };
      draw([periodExam ? 'الاسم' : 'اسم الطالب', ...columns], students.map(({ name }) => [name]), { layout, periodExam, tracking: type === trackingTemplate });
    }
    if (isSheet) {
      get('class').addEventListener('change', drawSheet);
      get('template').addEventListener('change', drawSheet);
      get('custom').addEventListener('change', drawSheet);
      get('sheet-layout').addEventListener('change', event => {
        sheetLayouts.set(get('template').value, event.target.value);
        drawSheet();
      });
      get('sheet-orientation').addEventListener('change', event => sheetOrientations.set(get('template').value, event.target.value));
    }
    if (isEngagement) {
      get('engagement-class').addEventListener('change', drawEngagement);
      get('engagement-excel').addEventListener('click', () => {
        try {
          const sheets = visibleEngagementGroups().map(({ classroom, rows }) => ({
            label: classroom === unknown ? 'فصل غير محدد' : classroom,
            rows: rows.map((row, index) => [index + 1, ...row]),
          }));
          globalThis.TaqareeriReportWorkbook.download(`${config.title} - ${reportDate}`, sheets,
            ['م', ...config.columns], [6, 40, 24, 25, 25, 25], 'B');
        } catch {
          status.textContent = 'تعذّر إعداد ملف Excel. أعد محاولة التصدير.';
        }
      });
    }
    load.addEventListener('click', async () => {
      if (operation || (date && !date.reportValidity())) return;
      operation = new AbortController();
      const { signal } = operation;
      const progress = text => { if (!signal.aborted) status.textContent = text; };
      reportDate = key === 'teacher-login' ? school.localDate() : date?.value || school.localDate();
      load.disabled = print.disabled = true;
      get('progress').hidden = get('stop').hidden = false;
      metrics.hidden = true;
      if (result) result.hidden = true;
      if (isSheet) get('sheet-options').hidden = true;
      if (isEngagement) {
        get('engagement-options').hidden = true;
        get('engagement-excel').disabled = true;
      }
      progress('جاري جلب البيانات…');
      try {
        if (isSheet) {
          progress('قراءة أسماء الطلاب وفصولهم…');
          const scope = school.selectedSchoolId() || undefined;
          roster = await listStudents(signal, scope);
          signal.throwIfAborted();
          const classes = [...new Set(roster.records.map(record => record.classroom).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
          if (!classes.length) throw Error(school.schoolAccessMessage);
          const schoolField = get('sheet-school');
          if (sheetScope !== scope || !schoolField.value.trim()) schoolField.value = school.currentSchoolName(scope);
          sheetScope = scope;
          sheetDrafts.clear();
          activeSheet = undefined;
          get('class').replaceChildren(...classes.map(name => new Option(name, name)));
          get('sheet-options').hidden = false;
          drawSheet();
        } else if (isDashboard) {
          data = await dailyDashboard(reportDate, signal, progress);
          signal.throwIfAborted();
          drawDashboard(metrics, data);
          print.disabled = false;
        } else if (isEngagement) {
          data = await engagement(signal, progress);
          signal.throwIfAborted();
          const schoolField = get('engagement-school');
          if (engagementScope !== data.schoolId || !schoolField.value.trim()) schoolField.value = school.currentSchoolName(data.schoolId) || '';
          engagementScope = data.schoolId;
          const select = get('engagement-class');
          const selected = select.value;
          select.replaceChildren(new Option('كل الفصول', ''), ...data.groups.map(({ classroom }) =>
            new Option(classroom === unknown ? unmatchedClass : classroom, classroom)));
          if (data.groups.some(({ classroom }) => classroom === selected)) select.value = selected;
          get('engagement-options').hidden = !data.groups.length;
          drawEngagement();
        } else {
          if (key === 'attendance') data = await attendance(reportDate, signal, progress);
          if (key === 'teacher-login') data = await teacherLogins(date.value, signal, progress);
          signal.throwIfAborted();
          draw(config.columns, data.rows);
        }
        status.textContent = isEngagement && print.disabled ? 'لا توجد سجلات لعرضها.' : data.note || (print.disabled ? 'لا توجد سجلات لعرضها.' : '');
      } catch (error) {
        status.textContent = signal.aborted ? 'توقّف جلب البيانات.' : error.message || 'تعذّر جلب التقرير.';
      } finally {
        operation = null;
        load.disabled = false;
        get('progress').hidden = get('stop').hidden = true;
      }
    });
    get('close').addEventListener('click', () => dialog.close());
    get('stop').addEventListener('click', () => operation?.abort());
    dialog.addEventListener('close', () => operation?.abort());
    function prepareSheet(content, orientation, printDate) {
      const doc = content.ownerDocument;
      const heading = doc.querySelector('body > h1');
      heading.classList.add('student-sheet-title');

      const masthead = doc.createElement('header');
      masthead.className = 'student-sheet-masthead';
      const administration = doc.createElement('div');
      administration.className = 'sheet-administration';
      for (const field of ['sheet-administration', 'sheet-office', 'sheet-school']) {
        const value = get(field).value.trim();
        if (!value) continue;
        const line = doc.createElement('div');
        if (field === 'sheet-school') line.className = 'student-sheet-school';
        line.textContent = value;
        administration.append(line);
      }
      const brand = doc.createElement('div');
      const period = doc.createElement('div');
      period.className = 'sheet-period';
      const dateLine = doc.createElement('div');
      const printedDate = doc.createElement('bdi');
      printedDate.textContent = printDate;
      printedDate.dir = 'ltr';
      dateLine.append('التاريخ ', printedDate);
      period.append(dateLine);
      for (const [field, label] of [['sheet-term', 'الفصل الدراسي'], ['sheet-year', 'العام الدراسي']]) {
        const value = get(field).value.trim();
        if (!value) continue;
        const line = doc.createElement('div');
        line.textContent = label + ' ' + value;
        period.append(line);
      }
      masthead.append(administration, brand, period);
      heading.before(masthead);
      const details = doc.createElement('div');
      details.className = 'student-sheet-details';
      for (const [field, label] of [['sheet-subject', 'المادة'], ['sheet-teacher', 'المعلّم']]) {
        const value = get(field).value.trim();
        if (!value) continue;
        const line = doc.createElement('span');
        line.textContent = label + ' · ' + value;
        details.append(line);
      }
      if (details.childElementCount) heading.after(details);
      const context = doc.createElement('p');
      context.className = 'student-sheet-context';
      const classroom = doc.createElement('strong');
      classroom.textContent = 'الفصل ' + data.classroom;
      const count = doc.createElement('span');
      count.className = 'student-sheet-count';
      count.textContent = `عدد الطلاب ${data.studentCount}`;
      context.append(classroom, count);
      if (data.partial) {
        const coverage = doc.createElement('span');
        coverage.textContent = 'تغطية القائمة جزئية';
        context.append(coverage);
      }
      content.before(context);

      let logo;
      if (get('sheet-logo').checked) {
        logo = doc.createElement('img');
        logo.className = 'student-sheet-logo';
        logo.alt = 'شعار وزارة التعليم';
        logo.src = chrome.runtime.getURL('icons/ministry-of-education.png');
        brand.append(logo);
      }
      let last = content;
      if (data.periodExam) doc.body.classList.add('student-sheet-exam');
      if (get('sheet-signature').checked) {
        const signature = doc.createElement('p');
        signature.className = 'student-sheet-signature';
        const teacher = get('sheet-teacher').value.trim();
        signature.append('اسم المعلّم');
        const name = doc.createElement('span');
        name.textContent = teacher;
        if (!teacher) name.className = 'signature-line';
        const line = doc.createElement('span');
        line.className = 'signature-line';
        signature.append(name, 'التوقيع', line);
        content.after(signature);
        last = signature;
      }

      if (orientation === 'portrait') {
        const usableHeight = 277 * 96 / 25.4;
        function fitRows() {
          content.style.removeProperty('--sheet-row-height');
          const top = masthead.getBoundingClientRect().top;
          if (last.getBoundingClientRect().bottom - top >= usableHeight) return;
          // Increase row height only while the report still fits the portrait page.
          let low = 0;
          let high = 40;
          for (let i = 0; i < 10; i++) {
            const height = (low + high) / 2;
            content.style.setProperty('--sheet-row-height', `${height}px`);
            if (last.getBoundingClientRect().bottom - top <= usableHeight) low = height;
            else high = height;
          }
          content.style.setProperty('--sheet-row-height', `${low}px`);
        }
        fitRows();
        doc.defaultView.addEventListener('beforeprint', fitRows);
      }
      if (logo) return logo.decode().catch(() => {
        logo.remove();
        status.textContent = 'تعذّر عرض شعار وزارة التعليم في معاينة الطباعة.';
      });
    }
    function printEngagement() {
      const orientation = get('engagement-orientation').value === 'landscape' ? 'landscape' : 'portrait';
      const schoolName = get('engagement-school').value.trim();
      const showLogo = get('engagement-logo').checked;
      const styles = engagementPrintStyles + `@page { size: A4 ${orientation}; margin: 10mm 12mm; }`;
      return globalThis.TaqareeriPrint(result, document.createElement('div'), reportDate, '', config.title, styles, async copy => {
        copy.className = 'engagement-report';
        const doc = copy.ownerDocument;
        const logoSrc = showLogo ? chrome.runtime.getURL('icons/ministry-of-education.png') : '';
        const logos = [];
        for (const section of copy.querySelectorAll('.engagement-class')) {
          const header = doc.createElement('header');
          header.className = 'engagement-print-heading';
          if (logoSrc) {
            const logo = doc.createElement('img');
            logo.src = logoSrc;
            logo.alt = 'شعار وزارة التعليم';
            header.append(logo);
            logos.push(logo);
          }
          if (schoolName) {
            const name = doc.createElement('p');
            name.textContent = schoolName;
            header.append(name);
          }
          const title = doc.createElement('h1');
          title.textContent = config.title;
          header.append(title);
          if (data.note) {
            const period = doc.createElement('p');
            period.textContent = data.note;
            header.append(period);
          }
          section.prepend(header);
        }
        await Promise.all(logos.map(logo => logo.decode().catch(() => {
          logo.remove();
          status.textContent = 'تعذّر عرض شعار وزارة التعليم في معاينة الطباعة.';
        })));
      });
    }

    print.addEventListener('click', () => {
      if (print.disabled) return;
      if (isEngagement) {
        if (!printEngagement()) status.textContent = 'اسمح بفتح نافذة الطباعة في Chrome.';
        return;
      }
      const content = isDashboard ? metrics : result.querySelector('table');
      const counts = isDashboard || isSheet ? document.createElement('div') : metrics;
      const orientation = isSheet && get('sheet-orientation').value === 'portrait' ? 'portrait' : 'landscape';
      const title = data.periodExam && get('exam-title').value.trim() || data.title || config.title;
      const printDate = isSheet ? school.localDate() : reportDate;
      const styles = isDashboard ? dashboardPrintStyles : isSheet
        ? studentSheetStyles + sheetPrintStyles + `@page { size: A4 ${orientation}; margin: 8mm; }`
          + (orientation === 'landscape' ? landscapeSheetGrid : portraitSheetPage) : '';
      if (!globalThis.TaqareeriPrint(content, counts, printDate, isSheet ? '' : data.note, title, styles,
        isSheet ? table => prepareSheet(table, orientation, printDate) : undefined)) {
        status.textContent = 'اسمح بفتح نافذة الطباعة في Chrome.';
      }
    });
    return dialog;
  }
  return key => {
    if (!dialogs.has(key)) dialogs.set(key, createDialog(key));
    dialogs.get(key).showModal();
  };
};
