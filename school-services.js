globalThis.TaqareeriSchoolServices = (shadow, school, listStudents) => {
  const reports = {
    attendance: { title: 'متابعة رصد حضور الحصص', dateLabel: 'تاريخ الحصص', columns: ['المعلّم', 'الحصة', 'الفصل', 'الرصد'] },
    'teacher-login': { title: 'دخول المعلمين للمنصة', dateLabel: 'من تاريخ', columns: ['المعلّم', 'آخر دخول ظاهر', 'حالة الدخول خلال الفترة'] },
    sheets: { title: 'كشوف متابعة الطلاب', columns: ['الطالب'] },
    engagement: { title: 'تفاعل الطلاب', columns: ['الطالب', 'الفصل', 'الواجبات', 'الاختبارات', 'الأنشطة'] },
    'school-daily': { title: 'لوحة المدرسة اليومية' },
  };
  const templates = {
    'المتابعة الأسبوعية': school.weekdays,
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
    .school-service .metric { color: #154e45; background: #e7f4ee; border: 1px solid #cde3d8; }
    ${dashboardStyles}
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
    if (!schoolId) throw Error('افتح لوحة المدرسة المطلوبة في مدرستي ثم أعد الجلب.');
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
    const [stats, roster] = await Promise.all([
      readStudentStatistics(signal, progress),
      listStudents(AbortSignal.any([signal, AbortSignal.timeout(35000)]), school.selectedSchoolId() || undefined)
        .catch(() => ({ records: [], incomplete: true })),
    ]);
    const classes = new Map();
    for (const student of roster.records) {
      const key = clean(student.name);
      classes.set(key, classes.has(key) ? '' : student.classroom);
    }
    const rows = stats.records.map(({ name, metrics }) => [name, classes.get(clean(name)) || unknown, ...metrics]);
    const avg = index => {
      const values = rows.map(row => row[index]).filter(value => value !== unknown).map(value => parseInt(value, 10));
      return values.length ? `${Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)}%` : unknown;
    };
    return { rows, metrics: [['الطلاب المقروءون', rows.length], ['متوسط الواجبات المقروءة', avg(2)],
      ['متوسط الاختبارات المقروءة', avg(3)], ['متوسط الأنشطة المقروءة', avg(4)]], note: [stats.semester,
      stats.incomplete ? 'قُرئ جزء من صفحات الإحصائيات.' : '',
      roster.incomplete ? 'بعض الفصول لم تُربط بأسماء الطلاب.' : ''].filter(Boolean).join(' · ') };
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

  function addRow(table, values, heading, editable = false) {
    const row = table.insertRow();
    values.forEach((value, index) => {
      const cell = document.createElement(heading ? 'th' : 'td');
      if (heading) cell.scope = 'col';
      if (editable && index > 1) cell.contentEditable = 'plaintext-only';
      cell.textContent = value;
      row.append(cell);
    });
  }

  const dialogs = new Map();
  function createDialog(key) {
    const config = reports[key];
    const isSheet = key === 'sheets';
    const isDashboard = key === 'school-daily';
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
        </div>
        ${isSheet ? `<div class="toolbar" data-sheet-options hidden>
          <label>الفصل <select data-class></select></label>
          <label>نوع الكشف <select data-template>${Object.keys(templates).map(label => `<option>${label}</option>`).join('')}</select></label>
          <label data-custom-label hidden>عناوين الأعمدة <input data-custom maxlength="220" placeholder="افصل بين العناوين بفاصلة"></label>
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
    let reportDate = school.localDate();
    function draw(columns, rows, editable = false) {
      metrics.replaceChildren();
      for (const [name, value] of data.metrics ?? []) {
        const badge = document.createElement('span');
        badge.className = 'badge metric';
        badge.textContent = `${name} · ${value}`;
        metrics.append(badge);
      }
      metrics.hidden = !metrics.childElementCount;
      const table = document.createElement('table');
      addRow(table.createTHead(), ['م', ...columns], true);
      const body = table.createTBody();
      rows.forEach((row, index) => addRow(body, [index + 1, ...row], false, editable));
      result.replaceChildren(table);
      result.hidden = !rows.length;
      print.disabled = !rows.length && key !== 'school-daily';
    }
    function drawSheet() {
      if (!roster) return;
      const selected = get('class').value;
      const type = get('template').value;
      get('custom-label').hidden = type !== 'مخصص';
      const columns = type === 'مخصص' ? get('custom').value.split(/[,،]/).map(value => value.trim()).filter(Boolean).slice(0, 8) : templates[type];
      const students = roster.records.filter(record => record.classroom === selected)
        .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
      data = { note: [selected, type, roster.incomplete ? 'تغطية القائمة جزئية.' : ''].filter(Boolean).join(' · '),
        metrics: [['الطلاب', students.length]] };
      draw([...config.columns, ...columns], students.map(({ name }) => [name, ...columns.map(() => '')]), true);
    }
    if (isSheet) {
      get('class').addEventListener('change', drawSheet);
      get('template').addEventListener('change', drawSheet);
      get('custom').addEventListener('change', drawSheet);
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
      progress('جاري جلب البيانات…');
      try {
        if (isSheet) {
          progress('قراءة أسماء الطلاب وفصولهم…');
          roster = await listStudents(signal, school.selectedSchoolId() || undefined);
          signal.throwIfAborted();
          const classes = [...new Set(roster.records.map(record => record.classroom).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
          if (!classes.length) throw Error('لم تُقرأ فصول الطلاب من مدرستي.');
          get('class').replaceChildren(...classes.map(name => new Option(name, name)));
          get('sheet-options').hidden = false;
          drawSheet();
        } else if (isDashboard) {
          data = await dailyDashboard(reportDate, signal, progress);
          signal.throwIfAborted();
          drawDashboard(metrics, data);
          print.disabled = false;
        } else {
          if (key === 'attendance') data = await attendance(reportDate, signal, progress);
          if (key === 'teacher-login') data = await teacherLogins(date.value, signal, progress);
          if (key === 'engagement') data = await engagement(signal, progress);
          signal.throwIfAborted();
          draw(config.columns, data.rows);
        }
        status.textContent = data.note || (print.disabled ? 'لا توجد سجلات لعرضها.' : '');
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
    print.addEventListener('click', () => {
      if (print.disabled) return;
      const content = isDashboard ? metrics : result.querySelector('table');
      const counts = isDashboard ? document.createElement('div') : metrics;
      if (!globalThis.TaqareeriPrint(content, counts, reportDate, data.note, config.title, isDashboard ? dashboardPrintStyles : '')) {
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
