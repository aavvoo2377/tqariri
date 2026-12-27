globalThis.TaqareeriSchoolServices = (shadow, school, listStudents, studentReportEvidence) => {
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
  const attendanceStyles = `
    .attendance-options { display: flex; align-items: center; flex-wrap: wrap; gap: 12px 20px; margin-block: 12px; padding: 12px 16px;
      background: #fff; border: 1px solid #d4e5df; border-radius: 12px; }
    .attendance-brand { display: flex; align-items: center; gap: 14px; flex: 1 1 350px; }
    .attendance-brand img { width: 90px; height: 60px; object-fit: contain; }
    .attendance-brand label { flex: 1; display: grid; gap: 4px; }
    .attendance-options input, .attendance-options select { min-width: 0; padding: 7px 9px; }
    .attendance-options select { border: 1px solid #c9d8d5; border-radius: 8px; background: #fff; color: inherit; font: inherit; }
    .attendance-table :is(th, td) { vertical-align: middle; text-align: center; }
    .attendance-table :is(th, td):nth-child(2) { text-align: start; }
    .attendance-table tbody tr.attendance-recorded > td { background: #d9f2e5; color: #155038; print-color-adjust: exact; }
    .attendance-table tbody tr.attendance-unrecorded > td { background: #fbe2db; color: #802c19; print-color-adjust: exact; }
    .attendance-table tbody tr.attendance-unknown > td { background: #f4f5f5; color: #4b5f60; print-color-adjust: exact; }
    .attendance-table tbody td:last-child { font-weight: 650; }
    .attendance-print-brand { text-align: center; font-weight: 700; font-size: 12pt; margin-bottom: 5pt; break-after: avoid; }
    .attendance-print-brand img { display: block; width: 26mm; height: 18mm; object-fit: contain; margin: 0 auto 3pt; }
  `;
  const dashboardStyles = `
    .dashboard-summary { margin-block-end: 6px; color: #173b40; }
    .dashboard-context { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; margin-block-end: 10px; }
    .dashboard-context strong { font-size: 1.06em; }
    .dashboard-context time { display: inline-block; color: #486662; background: #e7f2ee; border-radius: 6px; padding: 3px 8px; font-variant-numeric: tabular-nums; }
    .dashboard-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; }
    .dashboard-card { min-width: 0; background: #fff; border: 1px solid #d8e7e1; border-block-start: 3px solid var(--accent, #28577a);
      border-radius: 13px; padding: 12px; display: grid; align-content: start; gap: 9px; }
    .dashboard-card h2 { font-size: 1em; margin: 0; }
    .dashboard-card-note { min-height: 0; margin: 0; color: #425e5f; font-size: .84em; }
    .dashboard-indicators { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .dashboard-indicator { text-align: center; min-width: 0; margin: 0; display: grid; justify-items: center; gap: 4px; }
    .dashboard-gauge { display: grid; place-items: center; width: min(96px,100%); aspect-ratio: 1; margin: auto; }
    .dashboard-gauge > * { grid-area: 1 / 1; }
    .dashboard-gauge svg { width: 100%; height: auto; transform: rotate(-90deg); }
    .dashboard-gauge strong { display: grid; place-items: center;
      color: #173b40; direction: ltr; font-size: clamp(1em, 2.5vw, 1.42em); font-variant-numeric: tabular-nums; }
    .dashboard-indicator figcaption { font-weight: 670; color: #204447; }
    .dashboard-indicator small { color: #496662; }
    .dashboard-context time, .dashboard-card, .dashboard-gauge strong { print-color-adjust: exact; }
    .dashboard-enrollment { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(144px,100%),1fr)); gap:10px; margin-bottom:12px; }
    .dashboard-enrollment figure { margin:0; padding:12px 15px; background:white; border:1px solid #d9e8e6; border-radius:14px; display:grid;
      grid-template-columns:1fr auto; align-items:center; gap:5px; color:#204447; print-color-adjust:exact; break-inside:avoid; }
    .dashboard-enrollment figcaption { grid-column:1/-1; font-weight:600; }
    .dashboard-enrollment strong { font-size:1.65em; line-height:1.2; color:var(--tone); }
    .dashboard-enrollment figure:first-child { background:linear-gradient(115deg,#087e73,#113e46); color:white; border:none; }
    .dashboard-enrollment small { opacity:.87; }
    .dashboard-track { grid-column:1/-1; height:5px; background:#e9f1f3; border-radius:8px; }
    .dashboard-track i { display:block; height:100%; background:var(--tone); border-radius:inherit; transform-origin:right; }
    .dashboard-indicator { border-radius:12px; padding:6px; background:linear-gradient(0deg,#f5f9fa,transparent); }
  `;
  const dashboardPrintStyles = dashboardStyles + `
    @page { size:A4 landscape; margin:9mm 10mm; }
    body { font-size:10.5pt; color:#173b40; }
    body > h1 { text-align:center; font-size:17pt; border-bottom:2pt solid #117767; padding-bottom:4pt; }
    body > p:not([hidden]) { text-align:center; font-size:9pt; color:#526567; margin:0; }
    .dashboard-summary { margin:4pt 0 0; print-color-adjust:exact; }
    .dashboard-context { margin-bottom:6pt; }
    .dashboard-context time { margin-inline-start:auto; }
    .dashboard-enrollment { grid-template-columns:repeat(auto-fit,minmax(90pt,1fr)); gap:6pt; margin-bottom:9pt; }
    .dashboard-enrollment figure { padding:6pt 9pt; gap:2pt; }
    .dashboard-enrollment figure:first-child { background:#10685f; }
    .dashboard-enrollment strong { font-size:16pt; }
    .dashboard-card { break-inside:avoid; gap:4pt; padding:8pt; box-shadow:none; }
    .dashboard-card h2 { font-size:12pt; }
    .dashboard-card-note, .dashboard-indicator small { font-size:9.5pt; }
    .dashboard-indicator { padding:5pt; gap:2pt; background:#f3f8f8; }
    .dashboard-gauge { width:65pt; }
    .dashboard-gauge strong { font-size:14pt; }
    .dashboard-enrollment:has(figure:nth-child(9)) + .dashboard-grid .dashboard-gauge { width:46pt; }
    .dashboard-enrollment:has(figure:nth-child(9)) + .dashboard-grid .dashboard-indicator { padding:2pt; }
  `;
  const engagementTableStyles = `
    .engagement-class h2 { margin: 0; }
    .engagement-table :is(th, td) { text-align: center; vertical-align: middle; }
    .engagement-table :is(th, td):nth-child(2) { text-align: start; }
    .engagement-table .row-number { width: 6%; }
    .engagement-table th:nth-child(2) { width: 30%; }
    .engagement-table th:nth-child(3) { width: 13%; }
    .engagement-table .engagement-class-note { color: #654800; line-height: 1.4; }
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
    .sheet-page + .sheet-page { break-before: page; }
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
    #school-service-sheets [data-sheet-options] {
      display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px;
      padding: 14px; border: 1px solid #d5e3df; border-radius: 12px; background: #fff;
    }
    #school-service-sheets [data-class-picks][hidden] { display: none; }
    #school-service-sheets .student-sheet caption { background: #e4f0eb; padding: 8px; font-weight: bold; text-align: right; }
    #school-service-sheets .student-sheet + .student-sheet { margin-top: 16px; }
    #school-service-sheets .sheet-settings-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px 14px; }
    #school-service-sheets [data-sheet-details] { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 14px; padding-block-start: 12px; border-top: 1px solid #e2ebe8; }
    #school-service-sheets [data-sheet-options] label { display: grid; align-content: start; gap: 5px; min-width: 0; font-size: 13px; }
    #school-service-sheets [data-sheet-options] :is(input:not([type="checkbox"]), select) {
      box-sizing: border-box; width: 100%; min-width: 0; height: 38px; margin: 0; padding: 6px 9px; font: inherit; font-weight: 400;
    }
    #school-service-sheets .sheet-display-options { display: flex; flex-wrap: wrap; gap: 12px 24px; padding-block-start: 11px; border-top: 1px solid #e2ebe8; }
    #school-service-sheets .sheet-display-options label { display: inline-flex; align-items: center; gap: 7px; cursor: pointer; }
    #school-service-sheets .sheet-display-options input { margin: 0; accent-color: #136b60; }
    #school-service-sheets [data-custom-label], #school-service-sheets [data-exam-options] { grid-column: 1 / -1; }
    #school-service-sheets [data-exam-options] { display: grid; }
    @media (max-width: 720px) {
      #school-service-sheets :is(.sheet-settings-grid, [data-sheet-details]) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 420px) {
      #school-service-sheets :is(.sheet-settings-grid, [data-sheet-details]) { grid-template-columns: minmax(0, 1fr); }
    }
    .school-service .metric { color: #154e45; background: #e7f4ee; border: 1px solid #cde3d8; }
    ${attendanceStyles}
    ${engagementTableStyles}
    #school-service-engagement .engagement-class + .engagement-class { margin-top: 14px; }
    #school-service-engagement .engagement-class-title { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px; padding: 8px 12px; background: #e4f0eb; color: #17483f; }
    #school-service-engagement .engagement-class-title h2 { font-size: 1em; }
    #school-service-engagement .engagement-table :is(th, td):nth-child(2) { text-align: start; }
    #school-service-engagement [data-engagement-search] { width: min(200px, 100%); }
    #school-service-engagement [data-engagement-student] { max-width: min(320px, 100%); }
    #school-service-engagement .engagement-empty { margin: 0; padding: 12px; }
    ${dashboardStyles}
    ${studentSheetStyles}
    #school-service-school-daily { width: min(1120px, calc(100vw - 28px)); background: #f2f7f5; }
    #school-service-school-daily [data-status]:empty { display: none; }
    #school-service-school-daily [data-status] { margin: 0; padding: 7px 10px; border-inline-start: 3px solid #6b9f93; background: #e8f3ef; color: #305951; border-radius: 5px; }
    #school-service-school-daily .dashboard-card { box-shadow: 0 4px 15px #143b3610; }
    @media screen and (prefers-reduced-motion: no-preference) {
      .dashboard-arc { animation: daily-ring .85s ease-out both; }
      .dashboard-track i { animation: daily-grow .7s ease-out both; }
      .dashboard-card, .dashboard-enrollment figure { animation: daily-appear .32s ease-out; }
    }
    @keyframes daily-ring { from { stroke-dasharray: 0 100; } }
    @keyframes daily-grow { from { transform:scaleX(0); } }
    @keyframes daily-appear { from { opacity:0; transform:translateY(5px); } }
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

  function attendanceMetrics(rows) {
    const positive = rows.filter(row => row[3] === 'تم الرصد').length;
    const negative = rows.filter(row => row[3] === 'لم يُرصد').length;
    return [['الحصص المنتهية المقروءة', rows.length], ['تم الرصد', positive], ['لم يُرصد', negative],
      ['غير متحقق', rows.length - positive - negative]];
  }

  const attendanceRowClass = state => state === 'تم الرصد' ? 'attendance-recorded'
    : state === 'لم يُرصد' ? 'attendance-unrecorded' : 'attendance-unknown';

  function filterAttendance(rows, selection, classroom = '') {
    if (classroom) rows = rows.filter(row => row[2] === classroom);
    if (selection === 'recorded') return rows.filter(row => row[3] === 'تم الرصد');
    if (selection === 'unrecorded') return rows.filter(row => row[3] === 'لم يُرصد');
    return rows;
  }

  async function attendance(date, signal, progress) {
    const schedules = await daySchedules(date, signal, progress);
    const now = schoolTime();
    const rows = schedules.rows.flatMap(row => endedLessons(row, date, now).map(({ slot, lesson }) =>
      [row.name, school.ordinals[slot], lesson.classroom || unknown, attendanceStatus(lesson.attendance)]));
    const names = new Set(schedules.rows.map(row => row.schoolName).filter(Boolean));
    return { rows, schoolName: schedules.schoolName || (names.size === 1 ? names.values().next().value : ''),
      metrics: attendanceMetrics(rows), note: schedules.incomplete ? 'تغطية الجداول غير مكتملة.' : '' };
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

  const pathGoalsLabel = /^(?:نسبه )?تحقيق اهداف المسار الافتراضي$/;
  function engagementMetric(label, progressValue) {
    const normalized = clean(label).replaceAll('٫', '.').replaceAll('٬', ',').replaceAll('٪', '%');
    const progress = clean(progressValue).replaceAll('٫', '.');
    const percent = text => /^\d+(?:\.\d+)?$/.test(text) && Number(text) <= 100 ? text : '';
    const bar = percent(progress);
    const result = normalized.match(/(?<![\d.,+-])(%\s*)?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(\s*%)?\s+من\s+(\d{1,3}(?:,\d{3})+|\d+)(?![\d.,])/);
    if (result) {
      const [, percentBefore, figure, percentAfter, totalText] = result;
      const total = Number(totalText.replaceAll(',', ''));
      if (!Number.isSafeInteger(total) || total === 0) return unknown;
      if (percentBefore || percentAfter || figure.includes('.')) {
        const rate = percent(figure) || bar;
        return rate ? `${rate}% من ${total}` : unknown;
      }
      const done = Number(figure.replaceAll(',', ''));
      const calculated = done * 100 / total;
      // An integer without a visible percent sign can still be the value of the bar.
      if (bar && (Number(bar) === done || Math.abs(Number(bar) - calculated) > 0.5)) return `${bar}% من ${total}`;
      if (!Number.isSafeInteger(done) || done > total) return unknown;
      const rate = bar || String(Number(calculated.toFixed(2)));
      return `${rate}% · ${done} من ${total}`;
    }
    const labelledRate = normalized.match(/(?<![\d.+-])(?:%\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*%)(?![\d.])/);
    const rate = percent(labelledRate?.[1] || labelledRate?.[2] || '') || bar;
    if (!rate) return unknown;
    const totalText = normalized.match(/(?:^|\s)من\s+(\d{1,3}(?:,\d{3})+|\d+)(?![\d.,])/)?.[1];
    if (!totalText) return `${rate}%`;
    const total = Number(totalText.replaceAll(',', ''));
    return Number.isSafeInteger(total) && total > 0 ? `${rate}% من ${total}` : unknown;
  }

  function engagementGrade(value) {
    const text = clean(value).replace(/ة/g, 'ه').split(/\s*[-–—]\s*مقررات العام الدراسي/)[0];
    const level = text.match(/(?:^|\s)(?:(?:الصف|السنه) )?(?:ال)?(اول|ثاني|ثالث|رابع|خامس|سادس)(?:ي|ه)?(?=\s|$)/);
    if (!level) return '';
    const afterLevel = text.slice(level.index + level[0].length).trim();
    const stage = /ابتدا[ئي]/.test(text) || /^ب(?:\s|\d|$)/.test(afterLevel) ? 'primary'
      : /متوسط/.test(text) || /^م(?:\s|\d|$)/.test(afterLevel) ? 'middle'
      : /ثانو/.test(text) || /^ث(?:\s|\d|$)/.test(afterLevel) ? 'secondary' : '';
    return stage ? `${stage}:${level[1]}` : '';
  }

  function engagementGradeLink(card, source, schoolId) {
    const urls = new Set();
    for (const control of card.querySelectorAll('a, [data-href], [data-url], [onclick]')) {
      if (!pathGoalsLabel.test(clean(control.textContent).replace(/ة/g, 'ه'))) continue;
      const targets = ['href', 'data-href', 'data-url'].map(attribute => control.getAttribute(attribute));
      for (const match of (control.getAttribute('onclick') ?? '').matchAll(/['"]([^'"]+)['"]/g)) targets.push(match[1]);
      for (const value of targets.filter(Boolean)) {
        const url = URL.parse(value, source);
        if (url?.origin !== source.origin || url.username || url.password || url.pathname === source.pathname ||
            !/^\/SchoolManagmentReports\//i.test(url.pathname)) continue;
        const scopes = [...url.searchParams].filter(([key]) => /^schoolid$/i.test(key)).map(([, id]) => id);
        if (scopes.some(id => id.toLowerCase() !== schoolId.toLowerCase())) continue;
        url.hash = '';
        urls.add(url.href);
      }
    }
    return urls.size === 1 ? urls.values().next().value : '';
  }

  function readEngagementGrade(doc) {
    if (![...doc.querySelectorAll('h1, h2, h3, h4, .page-title')].some(title =>
      pathGoalsLabel.test(clean(title.textContent).replace(/ة/g, 'ه')))) return '';
    const grades = new Set();
    for (const table of doc.querySelectorAll('table')) {
      const headers = table.tHead?.rows[0]?.cells ?? table.rows[0]?.cells;
      const index = [...headers ?? []].findIndex(cell => /^(?:المقرر الدراسي|المقرر)$/.test(clean(cell.textContent)));
      if (index < 0) continue;
      for (const body of table.tBodies) for (const row of body.rows) {
        if (row === table.rows[0]) continue;
        const grade = engagementGrade(row.cells[index]?.textContent);
        if (grade) grades.add(grade);
      }
    }
    return grades.size === 1 ? grades.values().next().value : '';
  }

  async function readStudentStatistics(schoolId, signal, progress, includePoints) {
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
      return engagementMetric(section?.querySelector('label')?.textContent, value);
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
        return [{ name, ...studentReportEvidence(card, endpoint), gradeLink: engagementGradeLink(card, endpoint, schoolId),
          points: includePoints && (() => {
            const values=new Set([...card.querySelectorAll('[data-excellence-points],label,span,strong')].map(node=>
              node.getAttribute('data-excellence-points')??clean(node.textContent).replace(/ة/g,'ه').match(/^(?:عدد )?نقاط التميز\s*[:：]\s*(\d+)$/)?.[1]).filter(x=>/^\d+$/.test(x??'')));
            return values.size===1?Number([...values][0]):null;
          })(),
          metrics: categories.map(category => metric(card, category)) }];
      });
      const none = /^(?:لا توجد (?:نتائج|بيانات|سجلات)(?: مطابقه)?|لم يتم العثور على (?:نتائج|بيانات))\.?$/.test(
        clean(page.body?.textContent).replace(/ة/g, 'ه'));
      if (!records.length && !none) throw Error('لم تظهر بطاقات إحصائيات الطلاب في مدرستي.');
      return { records, pages: Number(payload.totalPages) };
    }
    async function readPages() {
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
          try {
            const page = await readPage(index);
            pages[index - 1] = page.records;
            incomplete ||= Number.isInteger(page.pages) && page.pages !== first.pages;
          }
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
      return { records, incomplete };
    }
    async function readGrade(url) {
      const response = await request(url);
      return response.ok ? readEngagementGrade(parser.parseFromString(await response.text(), 'text/html')) : '';
    }
    return { ...await readPages(), semester: choice.textContent.trim(), readGrade };
  }

  async function engagement(signal, progress, includePoints=false) {
    progress('قراءة إحصائيات الطلاب للفصل الدراسي…');
    const schoolId = school.selectedSchoolId() || undefined;
    const [stats, roster] = await Promise.all([
      readStudentStatistics(schoolId, signal, progress, includePoints),
      listStudents(AbortSignal.any([signal, AbortSignal.timeout(35000)]), schoolId, { includeReportIds: true })
        .catch(() => ({ records: [], incomplete: true })),
    ]);
    const byName = Map.groupBy(roster.records, student => clean(student.name));
    const assignments = matchEngagementClasses(stats.records, byName);
    const ambiguity = await resolveEngagementGrades(stats, byName, assignments, signal, progress);
    if (school.selectedSchoolId() !== schoolId) throw Error('تغيّرت المدرسة أثناء قراءة تفاعل الطلاب.');
    const notes = new Map(), points=new Map();
    const rows = stats.records.map(record => {
      const row = [record.name, assignments.get(record) || unknown, ...record.metrics];
      if(Number.isFinite(record.points))points.set(row,record.points);
      if (ambiguity.has(record)) notes.set(row, ambiguity.get(record));
      return row;
    });
    return { groups: groupEngagement(rows), schoolId, notes, points,
      note: [stats.semester, stats.incomplete ? 'قُرئ جزء من صفحات الإحصائيات.' : '',
        roster.incomplete || rows.some(row => row[1] === unknown) ? 'بعض الفصول لم تُربط بأسماء الطلاب.' : ''].filter(Boolean).join(' · ') };
  }

  function matchEngagementClasses(records, byName) {
    const byId = Map.groupBy([...byName.values()].flat().flatMap(student =>
      (student.studentIds ?? []).map(id => ({ id, student }))), entry => entry.id);
    const matched = new Map();
    for (const record of records) {
      const name = clean(record.name);
      const sameName = byName.get(name) ?? [];
      const identities = new Set(record.studentIds.flatMap(id => (byId.get(id) ?? [])
        .map(({ student }) => student).filter(student => clean(student.name) === name)));
      const candidates = identities.size ? [...identities] : sameName;
      const classrooms = new Set(candidates.map(student => student.classroom));
      const classroom = record.classroom || (classrooms.size === 1 ? classrooms.values().next().value : '');
      if (classroom) matched.set(record, classroom);
    }
    return matched;
  }

  async function resolveEngagementGrades(stats, byName, assigned, signal, progress) {
    const notes = new Map();
    const jobs = [];
    for (const record of stats.records) {
      if (assigned.has(record)) continue;
      const name = clean(record.name);
      const candidates = byName.get(name) ?? [];
      if (new Set(candidates.map(student => student.classroom)).size < 2) continue;
      const grades = Map.groupBy(candidates, student => engagementGrade(student.classroom));
      if (grades.has('')) continue;
      const knownGrade = grades.size === 1 ? grades.keys().next().value : '';
      jobs.push({ record, name, grades, grade: knownGrade });
    }

    const pending = jobs.filter(job => !job.grade && job.record.gradeLink);
    if (pending.length) progress('التحقق من الصف الدراسي للطلاب المتشابهة أسماؤهم…');
    const reads = new Map();
    let cursor = 0;
    await Promise.all(Array.from({ length: Math.min(3, pending.length) }, async () => {
      while (cursor < pending.length) {
        signal.throwIfAborted();
        const job = pending[cursor++];
        const url = job.record.gradeLink;
        if (!reads.has(url)) reads.set(url, stats.readGrade(url).catch(() => ''));
        job.grade = await reads.get(url);
        signal.throwIfAborted();
      }
    }));

    const nameAndGrade = (name, grade) => JSON.stringify([name, grade]);
    const confirmed = Map.groupBy([...assigned], ([record, room]) => nameAndGrade(clean(record.name), engagementGrade(room)));
    for (const [key, group] of Map.groupBy(jobs.filter(job => job.grades.has(job.grade)), job => nameAndGrade(job.name, job.grade))) {
      const { grades, grade } = group[0];
      const candidates = grades.get(grade);
      const classrooms = new Set(candidates.map(student => student.classroom));
      const alreadyConfirmed = confirmed.get(key)?.length ?? 0;
      if (classrooms.size === 1 && group.length + alreadyConfirmed <= candidates.length) {
        for (const { record } of group) assigned.set(record, classrooms.values().next().value);
      } else if (classrooms.size > 1) {
        const explanation = candidates.length === 2
          ? 'يوجد طالبان بالاسم نفسه في الصف الدراسي نفسه، وتعذّر تحديد الفصل الذي ينتمي إليه كل منهما.'
          : 'يوجد أكثر من طالب بالاسم نفسه في الصف الدراسي نفسه، وتعذّر تحديد الفصل لكل منهم.';
        for (const { record } of group) notes.set(record, explanation);
      }
    }
    return notes;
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
      const values = rows.map(row => parseFloat(row[index])).filter(Number.isFinite);
      if (!values.length) return unknown;
      const average = values.reduce((sum, value) => sum + value, 0) / values.length;
      return `${Number(average.toFixed(2))}%`;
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

  function dashboardEnrollment(roster, schoolName) {
    const levels = ['أول','ثاني','ثالث','رابع','خامس','سادس'];
    const stages = { primary: 'ابتدائي', middle: 'متوسط', secondary: 'ثانوي' };
    const groups = new Map();
    const records = roster?.records ?? [];
    for (const { classroom } of records) {
      const text = clean(classroom || '').replace(/[-–—/]/g, ' ').replace(/\s+/g, ' ').trim();
      const match = text.match(/^(?:الصف |السنه |السنة )?(?:ال)?(اول|ثاني|ثالث|رابع|خامس|سادس)(?:ي|ة|ه)?(?=\s|$)/);
      let key = engagementGrade(text);
      if (!key && match) {
        const hint = clean(schoolName || '');
        const possible = [/ابتدا[ئي]/, /متوسط/, /ثانو/].filter(pattern => pattern.test(hint));
        key = possible.length === 1 ? engagementGrade(text + ' ' + hint) : '';
        if (!key) key = 'grade:' + match[1];
      }
      const [stage, level] = key.split(':');
      const index = levels.findIndex(label => clean(label) === level);
      const label = index < 0 ? 'صف غير محدد' : [levels[index], stages[stage]].filter(Boolean).join(' ');
      const order = index < 0 ? 99 : [...Object.keys(stages), 'grade'].indexOf(stage) * 6 + index;
      if (!groups.has(label)) groups.set(label, { label, order, count: 0 });
      groups.get(label).count++;
    }
    return { total: roster && (!roster.incomplete || records.length) ? records.length : null,
      partial: Boolean(roster?.incomplete), groups: [...groups.values()].sort((a,b) => a.order - b.order) };
  }

  async function dailyDashboard(date, signal, progress) {
    const teachingDay = school.weekday(date) < school.weekdays.length;
    const studentsForDate = readStudentLog(signal).catch(() => null);
    const studentRosterRequest = studentsForDate.then(async log => {
      const currentSchool = school.selectedSchoolId();
      const scope = log?.scope || currentSchool || undefined;
      const budget = AbortSignal.timeout(35000);
      const rosterSignal = AbortSignal.any([signal, budget]);
      const first = await listStudents(AbortSignal.any([rosterSignal, AbortSignal.timeout(22000)]), scope).catch(() => null);
      if (!scope || (first && !first.incomplete) || rosterSignal.aborted
          || (log?.scope && log?.scope.toLowerCase() !== (currentSchool || '').toLowerCase())) return first;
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
    const lessons = schedules.rows.filter(row => !row.error).flatMap(row => row.periods.filter(regularLesson))
      .map(lesson => /^(?:حصه )?(?:ال)?نشاط(?: (?:ال)?(?:طلابي|مدرسي))?$/.test(
        clean(lesson.subject || lesson.calendarSubject || '').replace(/[()]/g, '').replace(/ة/g, 'ه').trim())
        ? { ...lesson, state: 'prepared' } : lesson);
    const ended = schedules.rows.filter(row => !row.error).flatMap(row => endedLessons(row, date, now).map(item => item.lesson));
    const preparedLessons = lessons.filter(lesson => ['sync', 'async', 'prepared'].includes(lesson.state));
    const sync = preparedLessons.filter(lesson => (lesson.calendarMode ?? lesson.state) === 'sync').length;
    const async = preparedLessons.filter(lesson => (lesson.calendarMode ?? lesson.state) === 'async').length;
    const unprepared = lessons.filter(lesson => lesson.state === 'unprepared').length;
    const recorded = ended.filter(lesson => lesson.attendance === true).length;
    const unrecorded = ended.filter(lesson => lesson.attendance === false).length;
    const teacherLogin = loginRate(teachers, schedules.rows, !schedules.rosterIncomplete, date);
    const dashboardSchool = schedules.schoolName || school.currentSchoolName?.(school.selectedSchoolId() || undefined)
      || schedules.rows.find(row => row.schoolName)?.schoolName || '';
    const studentLogin = loginRate(students, studentRoster?.records ?? [], studentRoster && !studentRoster.incomplete, date);
    return {
      date, schoolName: dashboardSchool, day: new Intl.DateTimeFormat('ar-SA', { weekday: 'long', timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z')),
      preparation: [[preparedLessons.length, unprepared], [sync, async]], recording: [recorded, unrecorded],
      teacherLogin, studentLogin, enrollment: dashboardEnrollment(studentRoster, dashboardSchool),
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
    context.append(element('strong', '', data.schoolName));
    const time = element('time', '', data.day + ' · ');
    time.dateTime = data.date;
    time.append(element('bdi', '', data.date));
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
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 100 100');
        svg.setAttribute('aria-hidden', 'true');
        const track = document.createElementNS(svg.namespaceURI, 'circle');
        for (const [name, value] of Object.entries({ cx: 50, cy: 50, r: 43, fill: 'none', stroke: '#e7efef', 'stroke-width': 9, pathLength: 100 })) {
          track.setAttribute(name, value);
        }
        svg.append(track);
        if (parseFloat(percent) > 0) {
          const arc = track.cloneNode();
          arc.setAttribute('stroke', color);
          arc.setAttribute('stroke-linecap', 'round');
          arc.setAttribute('stroke-dasharray', parseFloat(percent) + ' 100');
          arc.setAttribute('class', 'dashboard-arc');
          svg.append(arc);
        }
        gauge.append(svg);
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
    paired('التحضير', 'تُحتسب حصص النشاط ضمن الحصص المحضّرة.', ['محضّرة', 'غير محضّرة'], prep, ['#11a690', '#e67142']);
    paired('نوع التحضير', 'من الحصص التي تأكّد أنها متزامنة أو غير متزامنة.',
      ['متزامنة', 'غير متزامنة'], modes, ['#3979e3', '#8a53d0']);
    paired('رصد حضور الحصص', 'من الحصص المنتهية التي تأكّدت حالة رصدها.',
      ['تم الرصد', 'لم يُرصد'], data.recording, ['#17a58d', '#e69b29']);
    card('دخول المنصة', '#655acb', 'من قائمة المدرسة. عند نقص السجل تظهر النسبة المؤكدة حتى الآن.', [
      ['المعلّمون', data.teacherLogin.count, data.teacherLogin.total, '#427bdf', data.teacherLogin.partial],
      ['الطلاب', data.studentLogin.count, data.studentLogin.total, '#8759cf', data.studentLogin.partial],
    ]);
    const enrollment = element('div', 'dashboard-enrollment');
    const { total, groups, partial } = data.enrollment;
    const tones = ['#087e73', '#3667bf', '#8154bf', '#ae601c'];
    function tile(label, count, detail, tone) {
      const figure = element('figure');
      figure.style.setProperty('--tone', tone);
      figure.append(element('figcaption', '', label), element('strong', '', count), element('small', '', detail));
      const track = element('div', 'dashboard-track');
      const bar = element('i');
      bar.style.width = total ? (100 * count / total) + '%' : '0%';
      track.append(bar);
      figure.append(track);
      enrollment.append(figure);
    }
    tile(partial ? 'طلاب القائمة الجزئية' : 'إجمالي الطلاب', total ?? unknown,
      total === null ? 'غير متاح' : partial ? 'قائمة جزئية' : 'طالب', '#fff');
    groups.forEach(({ label, count }, i) => tile(label, count, ratio(count, total), tones[i % tones.length]));
    target.replaceChildren(context, enrollment, grid);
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
    const isAttendance = key === 'attendance';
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
          ${isDashboard ? '<label>اسم المدرسة <input data-dashboard-school maxlength="150" placeholder="اكتب اسم المدرسة عند الحاجة"></label>' : ''}
          ${isEngagement ? '<button type="button" data-engagement-excel disabled>تنزيل Excel</button>' : ''}
        </div>
        ${isAttendance ? `<div class="attendance-options">
          <div class="attendance-brand">
            <img src="${chrome.runtime.getURL('icons/ministry-of-education.png')}" alt="شعار وزارة التعليم">
            <label>اسم المدرسة <input data-attendance-school maxlength="250" placeholder="اسم المدرسة"></label>
          </div>
          <label>الفصل <select data-attendance-class disabled><option value="">جميع الفصول</option></select></label>
          <label>عرض وطباعة <select data-attendance-filter disabled>
            <option value="all">كل الحصص</option><option value="recorded">تم الرصد فقط</option><option value="unrecorded">لم يُرصد فقط</option>
          </select></label>
        </div>` : ''}
        ${isEngagement ? `<div class="toolbar" data-engagement-options hidden>
          <label>الفصل <select data-engagement-class></select></label>
          <label>بحث باسم الطالب <input type="search" data-engagement-search placeholder="اكتب الاسم أو جزءًا منه"></label>
          <label>تحديد الطالب <select data-engagement-student></select></label>
          <label>اتجاه الطباعة <select data-engagement-orientation><option value="portrait">عمودي</option><option value="landscape">أفقي</option></select></label>
          <label>اسم المدرسة <input type="text" data-engagement-school maxlength="150"></label>
          <label><input type="checkbox" data-engagement-logo> إظهار شعار وزارة التعليم</label>
        </div>` : ''}
        ${isSheet ? `<div data-sheet-options hidden>
          <div class="sheet-settings-grid">
          <label>الفصل <select data-class></select></label>
          <label>نوع الكشف <select data-template>${Object.keys(templates).map(label => `<option>${label}</option>`).join('')}</select></label>
          <label>شكل الخانات <select data-sheet-layout><option value="plain">عادي</option><option value="squares">مربعات</option></select></label>
          <label>اتجاه الطباعة <select data-sheet-orientation><option value="landscape">عرضي</option><option value="portrait">طولي</option></select></label>
          <label data-custom-label hidden>عناوين الأعمدة <input data-custom maxlength="220" placeholder="افصل بين العناوين بفاصلة"></label>
          </div>
          <div class="sheet-display-options" data-class-picks hidden></div>
          <div data-sheet-details>
            <label>الإدارة التعليمية <input data-sheet-administration maxlength="150"></label>
            <label>مكتب التعليم <input data-sheet-office maxlength="150"></label>
            <label>اسم المدرسة <input data-sheet-school maxlength="150"></label>
            <label>الفصل الدراسي <input data-sheet-term maxlength="80"></label>
            <label>العام الدراسي <input data-sheet-year maxlength="40"></label>
            <label>المادة <input data-sheet-subject maxlength="120"></label>
            <label>اسم المعلّم <input data-sheet-teacher maxlength="120"></label>
          </div>
          <div class="sheet-display-options">
            <label><input type="checkbox" data-sheet-logo> إظهار شعار وزارة التعليم</label>
            <label><input type="checkbox" data-sheet-signature> إظهار خانة توقيع المعلّم</label>
          </div>
          <div data-exam-options hidden>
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
    let dashboardScope;
    let attendanceScope;
    if (isAttendance) {
      attendanceScope = school.selectedSchoolId();
      get('attendance-school').value = school.currentSchoolName(attendanceScope) || '';
    }
    if (isDashboard) get('dashboard-school').addEventListener('input', event => {
      if (!data) return;
      data.schoolName = event.target.value.trim();
      const name = metrics.querySelector('.dashboard-context strong');
      if (name) name.textContent = data.schoolName;
    });
    let reportDate = school.localDate();
    const sheetLayouts = new Map([[trackingTemplate, 'squares']]);
    const sheetOrientations = new Map([[periodExamTemplate, 'portrait']]);
    const sheetDrafts = new Map();
    let sheetClasses = [];

    function saveSheetEntries() {
      for (const table of result.querySelectorAll('.student-sheet')) {
        const activeSheet = table.dataset.draft;
        const entries = sheetDrafts.get(activeSheet) ?? new Map();
        for (const entry of table.querySelectorAll('[data-sheet-entry]')) {
          if (entry.textContent) entries.set(entry.dataset.sheetEntry, entry.textContent);
          else entries.delete(entry.dataset.sheetEntry);
        }
        if (entries.size) sheetDrafts.set(activeSheet, entries);
        else sheetDrafts.delete(activeSheet);
      }
    }

    function drawSheetTable(table, columns, rows, options) {
      const { layout, periodExam, tracking } = options;
      const grouped = layout === 'squares' && !periodExam && columns.length > 1;
      const headers = ['م', ...columns];
      const labels = columns.slice(1);
      const drafts = sheetDrafts.get(table.dataset.draft);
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
    function draw(columns, rows, values = data.metrics ?? []) {
      drawMetrics(values);
      const table = document.createElement('table');
      {
        addRow(table.createTHead(), ['م', ...columns], true);
        const body = table.createTBody();
        if (isAttendance) table.className = 'attendance-table';
        rows.forEach((row, index) => {
          const line = addRow(body, [index + 1, ...row], false);
          if (isAttendance) line.className = attendanceRowClass(row[3]);
        });
      }
      result.replaceChildren(table);
      result.hidden = !rows.length;
      print.disabled = !rows.length && key !== 'school-daily';
    }
    function drawAttendance() {
      if (!data) return;
      const rows = filterAttendance(data.rows, get('attendance-filter').value, get('attendance-class').value);
      draw(config.columns, rows, attendanceMetrics(rows));
      status.textContent = [data.note, rows.length ? '' : 'لا توجد حصص مطابقة للتحديد.'].filter(Boolean).join(' · ');
    }
    if (isAttendance) {
      get('attendance-filter').addEventListener('change', drawAttendance);
      get('attendance-class').addEventListener('change', drawAttendance);
    }

    function matchingEngagementGroups() {
      const selected = get('engagement-class').value;
      const groups = selected ? data.groups.filter(group => group.classroom === selected) : data.groups;
      const query = clean(get('engagement-search').value).toLocaleLowerCase('ar');
      return !query ? groups : groups.map(({ classroom, rows }) => ({
        classroom, rows: rows.filter(([name]) => clean(name).toLocaleLowerCase('ar').includes(query)),
      })).filter(group => group.rows.length);
    }
    function visibleEngagementGroups() {
      const groups = matchingEngagementGroups();
      const choice = get('engagement-student').value;
      if (!choice) return groups;
      const row = groups.flatMap(group => group.rows)[Number(choice) - 1];
      return row ? [{ classroom: row[1], rows: [row] }] : [];
    }
    function refreshEngagementStudents() {
      const rows = matchingEngagementGroups().flatMap(group => group.rows);
      const student = get('engagement-student');
      const labels = rows.map(([name, classroom]) => classroom === unknown ? name : `${name} · ${classroom}`);
      const counts = Map.groupBy(labels, label => label);
      const occurrences = new Map();
      student.replaceChildren(new Option('كل النتائج', ''), ...labels.map((label, index) => {
        const position = (occurrences.get(label) ?? 0) + 1;
        occurrences.set(label, position);
        return new Option(counts.get(label).length > 1 ? `${label} (${position})` : label, String(index + 1));
      }));
      student.disabled = !rows.length;
      drawEngagement();
    }
    function engagementTableRow(row, index) {
      const [name, classroom, ...values] = row;
      return [index + 1, name, data.notes.get(row) || classroom, ...values];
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
        rows.forEach((row, index) => {
          const line = addRow(body, engagementTableRow(row, index), false);
          if (data.notes.has(row)) line.cells[2].className = 'engagement-class-note';
        });
        section.append(heading, table);
        fragment.append(section);
      }
      if (!groups.length && data.groups.length) {
        const empty = document.createElement('p');
        empty.className = 'engagement-empty';
        empty.textContent = 'لا يوجد طالب يطابق البحث في الفصول المحددة.';
        fragment.append(empty);
      }
      result.replaceChildren(fragment);
      result.scrollTop = 0;
      result.hidden = !data.groups.length;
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
      const picks = get('class-picks');
      picks.hidden = selected !== '@picked';
      const classes = selected === '@all' ? sheetClasses : selected === '@picked'
        ? [...picks.querySelectorAll('input:checked')].map(input => input.value) : [selected];
      const title = type === 'الدرجات' ? 'كشف الدرجات' : type === 'مخصص' ? 'كشف متابعة مخصص' : type;
      let total = 0;
      const tables = classes.map(classroom => {
        const students = roster.records.filter(record => record.classroom === classroom)
          .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        total += students.length;
        const table = document.createElement('table');
        table.dataset.draft = JSON.stringify([classroom, type, columns]);
        drawSheetTable(table, [periodExam ? 'الاسم' : 'اسم الطالب', ...columns], students.map(({ name }) => [name]),
          { layout, periodExam, tracking: type === trackingTemplate });
        table.createCaption().textContent = classroom;
        return table;
      });
      const label = classes.length === 1 ? classes[0] : 'عدد الفصول ' + classes.length;
      data = { title, periodExam, classroom: classes.join('، '), partial: roster.incomplete,
        note: classes.length ? [label, type, roster.incomplete ? 'تغطية القائمة جزئية.' : ''].filter(Boolean).join(' · ')
          : 'حدّد فصلًا واحدًا على الأقل للطباعة.' };
      status.textContent = data.note;
      drawMetrics([['الطلاب', total]]);
      result.replaceChildren(...tables);
      result.hidden = print.disabled = !total;
    }
    if (isSheet) {
      get('class-picks').addEventListener('change', drawSheet);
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
      get('engagement-class').addEventListener('change', refreshEngagementStudents);
      get('engagement-search').addEventListener('input', refreshEngagementStudents);
      get('engagement-student').addEventListener('change', drawEngagement);
      get('engagement-excel').addEventListener('click', () => {
        try {
          const sheets = visibleEngagementGroups().map(({ classroom, rows }) => ({
            label: classroom === unknown ? 'فصل غير محدد' : classroom,
            rows: rows.map(engagementTableRow),
            rowHeights: rows.map(row => data.notes.has(row) ? 68 : 19),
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
      if (isAttendance) get('attendance-filter').disabled = get('attendance-class').disabled = true;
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
          sheetClasses = classes;
          get('class').replaceChildren(new Option('جميع الفصول', '@all'), new Option('حسب التحديد', '@picked'),
            ...classes.map(name => new Option(name, name)));
          get('class').value = classes[0];
          get('class-picks').replaceChildren(...classes.map(name => {
            const label = document.createElement('label');
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.value = name;
            label.append(input, name);
            return label;
          }));
          get('sheet-options').hidden = false;
          drawSheet();
        } else if (isDashboard) {
          data = await dailyDashboard(reportDate, signal, progress);
          signal.throwIfAborted();
          const field = get('dashboard-school');
          const scope = school.selectedSchoolId() || data.schoolName;
          if (!scope || dashboardScope !== scope || !field.value.trim()) field.value = data.schoolName;
          dashboardScope = scope;
          data.schoolName = field.value.trim();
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
          refreshEngagementStudents();
        } else {
          if (isAttendance) {
            const scope = school.selectedSchoolId();
            data = await attendance(reportDate, signal, progress);
            signal.throwIfAborted();
            if (school.selectedSchoolId() !== scope) throw Error('تغيّرت المدرسة أثناء جلب التقرير.');
            const schoolField = get('attendance-school');
            const name = data.schoolName || school.currentSchoolName(scope);
            if (attendanceScope !== scope || !schoolField.value.trim() || name) schoolField.value = name || '';
            attendanceScope = scope;
            const classField = get('attendance-class');
            const selected = classField.value;
            const classes = [...new Set(data.rows.map(row => row[2]).filter(Boolean))]
              .sort((a, b) => a === unknown ? 1 : b === unknown ? -1 : a.localeCompare(b, 'ar', { numeric: true }));
            classField.replaceChildren(new Option('جميع الفصول', ''), ...classes.map(name =>
              new Option(name === unknown ? 'فصل غير محدد' : name, name)));
            if (classes.includes(selected)) classField.value = selected;
            get('attendance-filter').disabled = classField.disabled = false;
            drawAttendance();
          } else {
            if (key === 'teacher-login') data = await teacherLogins(date.value, signal, progress);
            signal.throwIfAborted();
            draw(config.columns, data.rows);
          }
        }
        if (!isAttendance) status.textContent = isEngagement && print.disabled ? 'لا توجد سجلات لعرضها.' : data.note || (print.disabled ? 'لا توجد سجلات لعرضها.' : '');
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
    function prepareSheets(copy, orientation, printDate) {
      const title = copy.ownerDocument.querySelector('body > h1');
      title.remove();
      return Promise.all([...copy.querySelectorAll('table')].map(table => {
        const page = copy.ownerDocument.createElement('section');
        page.className = 'sheet-page';
        table.replaceWith(page);
        const heading = title.cloneNode(true);
        page.append(heading, table);
        return prepareSheet(table, orientation, printDate, heading);
      }));
    }

    function prepareSheet(content, orientation, printDate, heading) {
      const doc = content.ownerDocument;
      const className = content.caption.textContent;
      content.deleteCaption();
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
      classroom.textContent = 'الفصل ' + className;
      const count = doc.createElement('span');
      count.className = 'student-sheet-count';
      count.textContent = `عدد الطلاب ${content.tBodies[0].rows.length}`;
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
    if (!isEngagement) globalThis.TaqareeriReportWorkbook.bind(print, () => {
      const title = data.periodExam && get('exam-title').value.trim() || data.title || config.title;
      const metadata = [['التاريخ', reportDate], ['حالة القراءة', data.note]];
      if (isDashboard) {
        metadata.push(['المدرسة', data.schoolName], ['اليوم', data.day]);
        const rows = [...metrics.querySelectorAll('.dashboard-card')].flatMap(card =>
          [...card.querySelectorAll('figure')].map(figure => [card.querySelector('h2').textContent,
            figure.querySelector('figcaption').textContent, figure.querySelector('strong').textContent,
            figure.querySelector('small').textContent]));
        for (const figure of metrics.querySelectorAll('.dashboard-enrollment figure')) {
          rows.push(['الطلاب', figure.querySelector('figcaption').textContent, figure.querySelector('strong').textContent,
            figure.querySelector('small').textContent]);
        }
        const sheet = { label: 'المؤشرات', headings: ['القسم', 'المؤشر', 'النتيجة', 'التفاصيل'], rows, nameColumn: 'B' };
        globalThis.TaqareeriReportWorkbook.downloadTables(title, null, metadata, [sheet]);
        return;
      }
      if (isAttendance) metadata.push(['المدرسة', get('attendance-school').value.trim()],
        ['الفصل', get('attendance-class').selectedOptions[0]?.textContent],
        ['حالة الرصد', get('attendance-filter').selectedOptions[0]?.textContent]);
      if (isSheet) metadata.push(['المدرسة', get('sheet-school').value.trim()], ['الفصل', data.classroom],
        ['الفصل الدراسي', get('sheet-term').value.trim()], ['العام الدراسي', get('sheet-year').value.trim()],
        ['المادة', get('sheet-subject').value.trim()], ['المعلّم', get('sheet-teacher').value.trim()]);
      globalThis.TaqareeriReportWorkbook.downloadTables(title, result, metadata);
    }, status);

    async function prepareAttendance(copy) {
      const doc = copy.ownerDocument;
      const brand = doc.createElement('div');
      brand.className = 'attendance-print-brand';
      const logo = doc.createElement('img');
      logo.src = chrome.runtime.getURL('icons/ministry-of-education.png');
      logo.alt = 'شعار وزارة التعليم';
      brand.append(logo);
      const name = get('attendance-school').value.trim();
      if (name) brand.append(doc.createTextNode(name));
      doc.querySelector('body > h1').before(brand);
      await logo.decode().catch(() => logo.remove());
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
      const content = isDashboard ? metrics : isSheet ? result : result.querySelector('table');
      const counts = isDashboard || isSheet ? document.createElement('div') : metrics;
      const orientation = isSheet && get('sheet-orientation').value === 'portrait' ? 'portrait' : 'landscape';
      const title = data.periodExam && get('exam-title').value.trim() || data.title || config.title;
      const printDate = isSheet ? school.localDate() : reportDate;
      const styles = isAttendance ? attendanceStyles : isDashboard ? dashboardPrintStyles : isSheet
        ? studentSheetStyles + sheetPrintStyles + `@page { size: A4 ${orientation}; margin: 8mm; }`
          + (orientation === 'landscape' ? landscapeSheetGrid : portraitSheetPage) : '';
      if (!globalThis.TaqareeriPrint(content, counts, printDate, isSheet ? '' : data.note, title, styles,
        isAttendance ? prepareAttendance : isSheet ? copy => prepareSheets(copy, orientation, printDate) : undefined)) {
        status.textContent = 'اسمح بفتح نافذة الطباعة في Chrome.';
      }
    });
    return dialog;
  }
  return Object.assign(key => {
    if (!dialogs.has(key)) dialogs.set(key, createDialog(key));
    dialogs.get(key).showModal();
  }, {engagement,schoolTime,endedLessons});
};
