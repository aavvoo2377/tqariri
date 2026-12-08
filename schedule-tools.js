globalThis.TaqareeriScheduleTools = (ui, school, dataCheck) => {
  const titles = { builder: 'بناء الجدول المدرسي', assignments: 'إسناد المقررات للمعلمين', conflicts: 'فحص تعارض الجداول' };
  const params = (url, pattern) => [...url.searchParams].find(([name]) => pattern.test(name))?.[1];
  const key = value => String(value ?? '').replace(/[\u064b-\u065f\u0670ـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim();
  const tuple = (...values) => JSON.stringify(values);
  const roomKey = row => row.roomId || key(row.room);
  const special = /^(?:انتظار|منتظر|مناوبة|الراحة|الفسحة|استراحة)(?:\s|$)/;

  function exportButtons(panel, title, getData, excelWidths) {
    for (const label of ['حفظ PDF', excelWidths ? 'تنزيل Excel' : 'تنزيل Excel ‎(CSV)']) {
      panel.controls.append(ui.button(label, () => {
        const { columns, rows, note, printContent, printStyles } = getData();
        if (!rows.length) { panel.status.textContent = 'لا توجد نتائج جاهزة للتصدير.'; return; }
        try {
          if (label === 'حفظ PDF') ui.pdf(title, printContent ? printContent() : ui.table(columns, rows), note, printStyles);
          else if (excelWidths) globalThis.TaqareeriReportWorkbook.download(title, [{ label: 'الإسنادات', rows }], columns, excelWidths, 'A');
          else ui.downloadCsv(title, columns, rows);
        } catch (error) { panel.status.textContent = error.message; }
      }));
    }
  }

  async function classSchedule(signal, update) {
    const registry = await dataCheck.listPlanClasses(AbortSignal.any([signal, AbortSignal.timeout(45000)]));
    const eligible = registry.records.filter(room => room.url).length;
    let done = 0;
    const grids = await dataCheck.listSubjectClasses(AbortSignal.any([signal, AbortSignal.timeout(75000)]), registry.records,
      () => update('قراءة جداول الفصول', ++done, eligible));
    signal.throwIfAborted();
    const complete = grids.filter(grid => grid.daysRead.size === school.weekdays.length).length;
    const rows = grids.flatMap(grid => [...grid.slots].map(([position, lesson]) => {
      const [day, slot] = position.split(':').map(Number);
      return { day, slot, room: grid.name, roomId: grid.classroomId, teacher: lesson.teacher || '',
        subject: lesson.subject, subjectId: lesson.subjectId };
    })).filter(row => row.subject && !special.test(row.subject));
    return { rows, grids, rooms: registry.records.map(room => room.name), complete, total: registry.records.length,
      incomplete: registry.incomplete, periods: grids.some(grid => grid.periodCount === 8) ? 8 : 7 };
  }

  const { scopedTeacherId, read: readTeacherAssignments } = globalThis.TaqareeriTeacherAssignments;

  function assignmentLink(teacher, id) {
    const teacherId = scopedTeacherId(teacher, id);
    if (!teacherId) return null;
    const url = new URL('/SchoolManagment/Teachers/ManageTeacherCourses', location.origin);
    url.search = new URLSearchParams({ Teacherid: teacherId, Schoolid: id });
    return ui.element('a', 'فتح إسنادات المعلم', {
      href: url.href, target: '_blank', rel: 'noopener noreferrer', class: 'admin-assignment-link',
    });
  }


  async function supplementAssignments(teachers, id, assigned, inspected, signal, update) {
    const pending = teachers.flatMap((teacher, index) => {
      if (assigned.has(index) && !inspected.get(index)?.lessons.some(lesson => !lesson.subject)) return [];
      const teacherId = scopedTeacherId(teacher, id);
      return teacherId ? [{ index, teacherId }] : [];
    });
    let cursor = 0;
    let reviewed = 0;
    const results = new Map();
    await Promise.all(Array.from({ length: Math.min(3, pending.length) }, async () => {
      while (cursor < pending.length) {
        signal.throwIfAborted();
        const { index, teacherId } = pending[cursor++];
        try {
          const courses = await readTeacherAssignments(teacherId, id, signal);
          if (courses.length) results.set(index, courses);
        } catch {
          signal.throwIfAborted();
        }
        update('قراءة المواد من صفحات الإسناد الرسمية', ++reviewed, pending.length);
      }
    }));
    return results;
  }

  function teacherNameKey(value) {
    return key(String(value ?? '').normalize('NFKC').replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ''))
      .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/(^|\s)عبد\s+(?=ال)/g, '$1عبد')
      .replace(/^(?:(?:اسم )?المعلمه?\s*[:：]\s*)?(?:الاستاذ(?:ه)?\s+|ا\.\s*)?/, '').trim();
  }

  function teacherMatcher(teachers) {
    const names = teachers.map(teacher => teacherNameKey(teacher.name));
    return value => {
      const name = teacherNameKey(value);
      if (!name) return -1;
      const exact = names.flatMap((candidate, index) => candidate === name ? [index] : []);
      if (exact.length) return exact.length === 1 ? exact[0] : -1;
      const short = name.split(' ');
      if (short.length < 2) return -1;
      const expanded = names.flatMap((candidate, index) => {
        const words = candidate.split(' ');
        if (words.length <= short.length || words[0] !== short[0] || words.at(-1) !== short.at(-1)) return [];
        let position = 1;
        for (const word of words.slice(1, -1)) if (word === short[position]) position++;
        return position === short.length - 1 ? [index] : [];
      });
      return expanded.length === 1 ? expanded[0] : -1;
    };
  }

  const roomText = value => key(value).replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
    .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]/gu, '');
  const shortRoom = name => name.split(/\s+[-–—]\s+/).at(-1).trim();

  function assignmentRooms(schedule) {
    const aliases = new Map();
    for (const name of schedule.rooms) {
      for (const alias of new Set([roomText(name), roomText(shortRoom(name)), roomText(name.split(/\s*[-–—]\s*/).at(-1))])) {
        if (!alias) continue;
        if (!aliases.has(alias)) aliases.set(alias, new Set());
        aliases.get(alias).add(name);
      }
    }
    const namesById = new Map(schedule.grids.filter(grid => grid.classroomId).map(grid => [String(grid.classroomId), grid.name]));
    return {
      find(name, id) {
        const names = aliases.get(roomText(name));
        return namesById.get(String(id)) ?? (names?.size === 1 ? names.values().next().value : null);
      },
      label(name) {
        const short = shortRoom(name);
        return aliases.get(roomText(short))?.size > 1 ? name : short;
      },
    };
  }

  async function verifyAssignments(unmatched, schedule, teachers, assigned, rooms, signal, update) {
    const missing = teachers.map((_, index) => index).filter(index => !assigned.has(index));
    const selected = unmatched.length ? teachers.map((_, index) => index) : missing;
    const recovered = new Map();
    const inspected = new Map();
    if (!selected.length) return { recovered, inspected };
    const today = school.localDate();
    const dates = school.weekdays.map((_, day) => school.shiftDate(today, day - school.weekday(today)));
    const processed = new Set();
    const rows = await school.readWeek(selected.map(index => teachers[index]), dates, signal, (_, index, day) => {
      processed.add(tuple(index, day));
      update('التحقق من الإسنادات المتبقية في جداول المعلمين', processed.size, selected.length * dates.length);
    }, () => {}, { includeSubjects: true, directCalendar: true, verifySelectedDate: true });
    school.applySubjectNames(rows, dates, schedule.grids);
    for (const [position, row] of rows.entries()) {
      const days = row.days.filter(day => day && !day.error);
      const lessons = days.flatMap(day => day.periods)
        .filter(lesson => lesson && !special.test(lesson.subject ?? ''));
      const emptyWeek = !lessons.length && (days.some(day => day.weekWithoutAssignments)
        || (days.length === dates.length && days.every(day => day.empty && !day.periods.some(Boolean))));
      inspected.set(selected[position], { lessons, emptyWeek, schoolNames: days.map(day => day.schoolName).filter(Boolean) });
    }
    const pending = new Map(unmatched.map(row => [tuple(row.room, row.day, row.slot), row]));
    const candidates = new Map();
    rows.forEach((teacher, index) => teacher.days.forEach((day, dayIndex) => {
      if (!day || day.error) return;
      day.periods.forEach((lesson, slot) => {
        if (!lesson?.classroom) return;
        const room = rooms.find(lesson.classroom, lesson.classroomId);
        if (!room) return;
        const item = pending.get(tuple(room, dayIndex, slot));
        if (!item || (item.roomId && lesson.classroomId && String(item.roomId) !== String(lesson.classroomId))) return;
        if (lesson.subjectId && item.subjectId && String(lesson.subjectId) !== String(item.subjectId)
          && roomText(lesson.subject) !== roomText(item.subject)) return;
        if (!candidates.has(item)) candidates.set(item, new Set());
        candidates.get(item).add(selected[index]);
      });
    }));
    for (const [item, matches] of candidates) if (matches.size === 1) recovered.set(item, matches.values().next().value);
    return { recovered, inspected };
  }

  function assignments() {
    const panel = ui.panel(titles.assignments);
    panel.dialog.classList.add('assignment-dialog');
    const search = ui.field(panel.controls, 'بحث بالمعلم أو المقرر', 'input', { type: 'search' });
    const schoolField = ui.field(panel.controls, 'اسم المدرسة في التقرير', 'input', { type: 'text', maxlength: 150 });
    const columns = ['المعلم', 'المواد التي يدرّسها', 'الفصول'];
    const unassigned = 'لا توجد حصص مسندة للمعلم في الجدول';
    let list = [];
    let shown = [];
    let printedSchoolId;
    let coveragePartial = false;
    function courses(entry) {
      return entry.subjects.length ? entry.subjects : [{ subject: entry.state, rooms: ['—'] }];
    }
    function assignmentTable(forPrint) {
      const table = ui.table(forPrint ? ['م', ...columns] : [...columns, 'الإجراء'], []);
      if (!forPrint) table.className = 'admin-assignment-table';
      table.tBodies[0].remove();
      shown.forEach((entry, index) => {
        const group = table.createTBody();
        const assignments = courses(entry);
        const rowCount = assignments.reduce((count, course) => count + course.rooms.length, 0);
        for (const { subject, rooms } of assignments) {
          for (const [position, room] of rooms.entries()) {
            const first = !group.rows.length;
            const row = group.insertRow();
            if (first) {
              if (forPrint) {
                const number = row.insertCell();
                number.className = 'assignment-number';
                number.textContent = index + 1;
                number.rowSpan = rowCount;
              }
              const name = ui.element('th', entry.teacher.name, { scope: 'rowgroup', class: 'assignment-teacher' });
              name.rowSpan = rowCount;
              row.append(name);
            }
            if (!position) {
              const cell = row.insertCell();
              cell.className = 'assignment-subject';
              cell.rowSpan = rooms.length;
              if (subject === unassigned) cell.append(ui.element('strong', subject, { class: 'admin-assignment-empty' }));
              else cell.textContent = subject;
            }
            const classroom = row.insertCell();
            classroom.className = 'assignment-class';
            classroom.textContent = room;
            if (first && !forPrint) {
              const action = row.insertCell();
              action.className = 'assignment-action';
              action.rowSpan = rowCount;
              const link = assignmentLink(entry.teacher, entry.id);
              if (link) action.append(link);
              else action.textContent = '—';
            }
          }
        }
      });
      return table;
    }
    function render() {
      const query = teacherNameKey(search.value);
      shown = list.filter(({ teacher, subjects, state }) =>
        teacherNameKey([teacher.name, ...subjects.map(course => course.subject), state].join(' ')).includes(query));
      panel.results.replaceChildren(shown.length ? assignmentTable(false) : ui.element('p', 'لا توجد نتائج مطابقة.'));
    }
    function printReport() {
      const report = ui.element('section', null, { class: 'assignment-print' });
      const heading = ui.element('header');
      heading.append(ui.element('h1', titles.assignments), ui.element('p', schoolField.value.trim() || 'اسم المدرسة غير متاح', { class: 'assignment-school' }));
      const meta = ui.element('div', null, { class: 'assignment-meta' });
      const date = ui.element('span', 'تاريخ التقرير ');
      date.append(ui.element('bdi', school.localDate(), { dir: 'ltr' }));
      meta.append(date, ui.element('span', `عدد المعلمين في التقرير ${shown.length}`));
      heading.append(meta);
      report.append(heading);
      if (coveragePartial) report.append(ui.element('p', 'تغطية القراءة جزئية. راجع الحالات المبيّنة في الجدول.', { class: 'assignment-coverage' }));

      report.append(assignmentTable(true));
      return report;
    }
    panel.controls.prepend(ui.button('قراءة المعلمين والمقررات', () => panel.run(async (signal, update) => {
      const id = ui.schoolScope();
      const roster = await school.loadTeachers(signal);
      const schedule = await classSchedule(signal, update);
      const rooms = assignmentRooms(schedule);
      const match = teacherMatcher(roster.teachers);
      const unmatched = [];
      const assigned = new Map();
      function add(index, subject, room, roomId) {
        if (!assigned.has(index)) assigned.set(index, new Map());
        const subjects = assigned.get(index);
        const subjectKey = key(subject);
        if (!subjects.has(subjectKey)) subjects.set(subjectKey, { subject, rooms: new Map() });
        const classroom = rooms.find(room, roomId) || room?.trim();
        if (classroom) subjects.get(subjectKey).rooms.set(roomText(classroom), rooms.label(classroom));
      }
      for (const row of schedule.rows) {
        const index = match(row.teacher);
        if (index < 0) unmatched.push(row);
        else add(index, row.subject, row.room, row.roomId);
      }
      let recovered = new Map();
      let inspected = new Map();
      try {
        ({ recovered, inspected } = await verifyAssignments(unmatched, schedule, roster.teachers, assigned, rooms, signal, update));
      } catch {
        signal.throwIfAborted();
      }
      if (ui.schoolScope() !== id) throw Error('تغيّرت المدرسة أثناء القراءة.');
      const initiallyAssigned = new Set(assigned.keys());
      for (const [row, index] of recovered) add(index, row.subject, row.room, row.roomId);
      for (const [index, { lessons }] of inspected) {
        for (const lesson of lessons) {
          if (!lesson.subject || (initiallyAssigned.has(index) && !assigned.get(index).has(key(lesson.subject)))) continue;
          add(index, lesson.subject, lesson.classroom, lesson.classroomId);
        }
      }
      const official = await supplementAssignments(roster.teachers, id, assigned, inspected, signal, update);
      signal.throwIfAborted();
      if (ui.schoolScope() !== id) throw Error('تغيّرت المدرسة أثناء القراءة.');
      for (const [index, courses] of official) {
        for (const { subject, classrooms } of courses) {
          for (const room of classrooms) add(index, subject, room.name, room.classroomId);
        }
      }
      const remaining = unmatched.length - recovered.size;
      let unknown = 0;
      list = roster.teachers.map((teacher, index) => {
        const subjects = [...assigned.get(index)?.values() ?? []]
          .sort((a, b) => a.subject.localeCompare(b.subject, 'ar'))
          .map(({ subject, rooms }) => ({
            subject, rooms: rooms.size ? [...rooms.values()].sort((a, b) => a.localeCompare(b, 'ar', { numeric: true })) : ['غير متاح'],
          }));
        const verification = inspected.get(index);
        let state = '';
        if (!subjects.length) {
          if (verification?.emptyWeek) state = unassigned;
          else {
            unknown++;
            state = verification?.lessons.length ? 'توجد حصص مسندة · اسم المادة غير متاح' : 'تعذّرت قراءة جدول المعلّم بالكامل';
          }
        }
        return { teacher, id, subjects, state };
      });
      coveragePartial = Boolean(remaining || unknown || roster.incomplete || schedule.incomplete || schedule.complete < schedule.total || !schedule.total);
      const timetableNames = new Set([...inspected.values()].flatMap(record => record.schoolNames));
      const schoolName = roster.schoolName || (timetableNames.size === 1 ? timetableNames.values().next().value : '');
      if (printedSchoolId !== id || !schoolField.value.trim()) schoolField.value = schoolName;
      printedSchoolId = id;
      const note = `جداول الفصول المقروءة بالكامل ${schedule.complete} من ${schedule.total}`
        + ` · معلمون ظهرت لهم مقررات ${assigned.size} من ${roster.teachers.length}`
        + (recovered.size ? ` · ${recovered.size} حصة تأكدت من جداول المعلمين` : '')
        + (official.size ? ` · ${official.size} معلّمًا قُرئت موادهم من صفحات الإسناد الرسمية` : '')
        + (remaining ? ` · ${remaining} حصة لم تتأكد مطابقة معلّمها` : '')
        + (unknown ? ` · ${unknown} معلّمًا يلزم استكمال التحقق من جدوله أو مادته` : '')
        + (coveragePartial ? ' · التغطية جزئية' : '');
      update(note);
      render();
    }), true));
    search.addEventListener('input', render);
    exportButtons(panel, titles.assignments, () => ({
      columns, rows: shown.flatMap(entry => courses(entry).flatMap(({ subject, rooms }) =>
        rooms.map(room => [entry.teacher.name, subject, room]))),
      printContent: printReport,
      printStyles: `
        @page { size: A4 portrait; margin: 13mm 14mm; }
        body > h1, body > .counts { display: none; }
        @media screen { body { max-width: 183mm; } }
        .assignment-print { font: 10pt/1.4 Tahoma, Arial, sans-serif; color: #202b33; }
        .assignment-print header { text-align: center; border-top: 3pt solid #153846; padding-top: 13pt; margin-bottom: 14pt; }
        .assignment-print h1 { font-size: 20pt; color: #153846; margin: 0 0 5pt; }
        .assignment-print .assignment-school { font-size: 12pt; font-weight: 700; margin: 0 0 13pt; }
        .assignment-print .assignment-meta { display: flex; gap: 10pt; justify-content: space-between; border-block: 1px solid #b7c6cc; padding: 6pt 8pt; }
        .assignment-print .assignment-coverage { color: #6f501a; margin-bottom: 8pt; }
        .assignment-print th, .assignment-print td { padding: 6pt 7pt; vertical-align: middle; border-color: #acbbc2; }
        .assignment-print thead th { text-align: center; background: #e8eff2; color: #153846; font-weight: 700; font-size: 9.5pt; }
        .assignment-print thead th:first-child { width: 9%; }
        .assignment-print thead th:nth-child(2) { width: 37%; }
        .assignment-print thead th:nth-child(4) { width: 20%; }
        .assignment-print tbody { break-inside: avoid; }
        .assignment-print tbody:nth-of-type(4n+1) { --assignment-background: #eaf4ef; }
        .assignment-print tbody:nth-of-type(4n+2) { --assignment-background: #edf3fa; }
        .assignment-print tbody:nth-of-type(4n+3) { --assignment-background: #faf3e5; }
        .assignment-print tbody:nth-of-type(4n+4) { --assignment-background: #f4eef8; }
        .assignment-print tbody :is(th, td) { background: var(--assignment-background); print-color-adjust: exact; }
        .assignment-print tbody td { text-align: center; }
        .assignment-print .admin-assignment-empty { color: #a12d23; print-color-adjust: exact; }
      `,
    }), [40, 45, 28]);
    return panel.open;
  }

  function findOverlaps(rows, resource, counterpart) {
    const groups = new Map();
    for (const row of rows) {
      if (!resource(row) || !counterpart(row)) continue;
      const id = tuple(row.day, row.slot, resource(row));
      if (!groups.has(id)) groups.set(id, new Map());
      groups.get(id).set(counterpart(row), row);
    }
    return [...groups.values()].filter(group => group.size > 1).map(group => [...group.values()]);
  }

  function conflicts() {
    const panel = ui.panel(titles.conflicts);
    const controls = ui.element('div', null, { class: 'admin-form' });
    const week = ui.field(controls, 'تاريخ من أسبوع جداول المعلمين', 'input', { type: 'date', required: '' });
    const today = school.localDate();
    week.value = school.shiftDate(today, -school.weekday(today));
    panel.controls.before(controls);
    const columns = ['نوع التعارض', 'اليوم', 'الحصة', 'التفاصيل'];
    let rows = [];
    let note = '';
    panel.controls.prepend(ui.button('فحص الجداول', () => {
      if (!week.reportValidity()) return;
      panel.run(async (signal, update) => {
        const id = ui.schoolScope();
        const classes = await classSchedule(signal, update);
        const roster = await school.loadTeachers(signal);
        const dates = school.weekdays.map((_, day) => school.shiftDate(week.value, day - school.weekday(week.value)));
        const processed = new Set();
        const teachers = await school.readWeek(roster.teachers, dates, signal, (_, index, day) => {
          processed.add(tuple(index, day));
          update('قراءة جداول المعلمين', processed.size, roster.teachers.length * dates.length);
        }, () => {}, { directCalendar: true, includeSubjects: true, verifySelectedDate: true });
        signal.throwIfAborted();
        if (ui.schoolScope() !== id) throw Error('تغيّرت المدرسة أثناء القراءة.');
        const names = new Map();
        for (const teacher of roster.teachers) names.set(key(teacher.name), (names.get(key(teacher.name)) || 0) + 1);
        const confirmedClasses = classes.rows.filter(row => names.get(key(row.teacher)) === 1);
        const teacherRows = teachers.flatMap((teacher, teacherIndex) => teacher.days.flatMap((day, dayIndex) =>
          day.error ? [] : day.periods.flatMap((lesson, slot) => lesson?.classroom && !special.test(lesson.subject ?? '')
            ? [{ day: dayIndex, slot, room: lesson.classroom, roomId: lesson.classroomId, teacher: teacher.name, teacherIndex }] : [])));
        rows = [
          ...findOverlaps(confirmedClasses, row => key(row.teacher), roomKey).map(group =>
            ['المعلّم في أكثر من فصل · جدول الفصول الحالي', school.weekdays[group[0].day], group[0].slot + 1,
              group[0].teacher + ' — ' + group.map(row => row.room + ' (' + row.subject + ')').join('، ')]),
          ...findOverlaps(teacherRows, roomKey, row => String(row.teacherIndex)).map(group =>
            ['أكثر من معلّم في الفصل · أسبوع المعلمين', school.weekdays[group[0].day], group[0].slot + 1,
              group[0].room + ' — ' + group.map(row => row.teacher).join('، ')]),
        ];
        const unread = teachers.reduce((sum, teacher) => sum + teacher.days.filter(day => day.error && !day.empty).length, 0);
        const unmatched = classes.rows.length - confirmedClasses.length;
        const incomplete = roster.incomplete || classes.incomplete || classes.complete !== classes.total || !classes.total || unread || unmatched;
        note = `جداول الفصول الحالية ${classes.complete} من ${classes.total} · أسبوع المعلمين ${dates[0]} إلى ${dates.at(-1)}`
          + (unmatched ? ` · ${unmatched} حصة لم تتأكد مطابقة معلّمها` : '')
          + (incomplete ? ' · التغطية جزئية' : '');
        update(note);
        panel.results.replaceChildren(rows.length ? ui.table(columns, rows) : ui.element('p', 'لم تظهر تعارضات في الجداول المقروءة.'));
      });
    }, true));
    exportButtons(panel, titles.conflicts, () => ({ columns, rows, note }));
    return panel.open;
  }

  function builder() {
    const panel = ui.panel(titles.builder);
    const fields = ui.element('form', null, { class: 'admin-form' });
    const room = ui.field(fields, 'الفصل', 'input', { required: '', maxlength: 120, list: 'tq-builder-rooms' });
    const teacher = ui.field(fields, 'المعلّم', 'input', { required: '', maxlength: 120, list: 'tq-builder-teachers' });
    const subject = ui.field(fields, 'المقرر', 'input', { required: '', maxlength: 150, list: 'tq-builder-subjects' });
    const count = ui.field(fields, 'الحصص في الأسبوع', 'input', { type: 'number', value: 1, min: 1, max: 40, required: '' });
    const list = (id) => ui.element('datalist', null, { id });
    const rooms = list('tq-builder-rooms');
    const teachers = list('tq-builder-teachers');
    const subjects = list('tq-builder-subjects');
    const mode = ui.field(panel.controls, 'عدد الحصص في اليوم', 'select');
    const filter = ui.field(panel.controls, 'عرض فصل أو معلّم', 'input', { type: 'search' });
    for (const n of [7, 8]) mode.append(ui.element('option', n, { value: n }));
    fields.append(rooms, teachers, subjects, ui.element('button', 'إضافة أو تحديث المقرر', { type: 'submit', class: 'primary' }));
    panel.controls.before(ui.element('p', 'أضف احتياج كل فصل أو استورده من الجدول الحالي. بعد التوليد يمكنك نقل الحصص داخل المسودة.'), fields);
    const demands = ui.element('details');
    demands.open = true;
    const overview = ui.element('summary', 'احتياج الحصص');
    const demandsTable = ui.element('div', null, { class: 'admin-scroll' });
    demands.append(overview, demandsTable);
    panel.results.before(demands);
    const requirements = new Map();
    let planned = [];
    let moved;
    let scope;
    const totals = ['اليوم', 'الحصة', 'الفصل', 'المقرر', 'المعلّم'];
    const idOf = row => tuple(key(row.room), key(row.teacher), key(row.subject));
    const totalRequired = () => [...requirements.values()].reduce((sum, row) => sum + row.count, 0);
    const occupied = (row, day, slot, except) => planned.some((other, i) => i !== except && other.day === day && other.slot === slot
      && (key(other.room) === key(row.room) || key(other.teacher) === key(row.teacher)));
    function move(index, day, slot) {
      const row = planned[index];
      if (!row || !Number.isInteger(day) || !Number.isInteger(slot) || !school.weekdays[day] || slot < 0 || slot >= Number(mode.value)) return;
      if (occupied(row, day, slot, index)) {
        panel.status.textContent = 'الحصة مشغولة لهذا المعلم أو الفصل.';
        return;
      }
      row.day = day;
      row.slot = slot;
      moved = null;
      drawGrid();
      panel.status.textContent = `نُقلت حصة ${row.subject} إلى ${school.weekdays[day]}، الحصة ${slot + 1}.`;
    }

    function drawGrid() {
      const periods = Array.from({ length: Number(mode.value) }, (_, i) => i);
      const slots = new Map();
      const query = key(filter.value);
      planned.forEach((row, index) => {
        if (query && !key(row.room + ' ' + row.teacher).includes(query)) return;
        const position = tuple(row.day, row.slot);
        if (!slots.has(position)) slots.set(position, []);
        slots.get(position).push({ row, index });
      });
      const cells = [];
      for (const [day, name] of school.weekdays.entries()) {
        const line = [name];
        for (const slot of periods) {
          const box = ui.element('div', null, { class: 'admin-slot' });
          box.addEventListener('dragover', event => { if (moved != null) event.preventDefault(); });
          box.addEventListener('drop', event => {
            if (moved == null) return;
            event.preventDefault();
            move(moved, day, slot);
          });
          for (const { row, index } of slots.get(tuple(day, slot)) ?? []) {
            const label = row.room + ' · ' + row.subject + ' · ' + row.teacher;
            const item = ui.button(label, () => {
              moved = index;
              destination.hidden = false;
              moving.textContent = label;
              moveDay.value = day;
              moveSlot.value = slot + 1;
              moveSlot.max = mode.value;
              moveDay.focus();
            });
            item.draggable = true;
            item.addEventListener('dragstart', event => {
              moved = index;
              event.dataTransfer.setData('text/plain', label);
              event.dataTransfer.effectAllowed = 'move';
            });
            item.addEventListener('dragend', () => { moved = null; });
            box.append(item);
          }
          line.push(box);
        }
        cells.push(line);
      }
      destination.hidden = true;
      const grid = ui.table(['اليوم', ...periods.map(slot => 'حصة ' + (slot + 1))], cells);
      grid.className = 'admin-builder-grid';
      panel.results.replaceChildren(grid);
      overview.textContent = `احتياج الحصص · ${planned.length} موزعة من ${totalRequired()}`;
    }

    const destination = ui.element('form', null, { class: 'admin-form', hidden: '' });
    const moving = ui.element('p');
    const moveDay = ui.field(destination, 'اليوم الجديد', 'select');
    school.weekdays.forEach((day, index) => moveDay.append(ui.element('option', day, { value: index })));
    const moveSlot = ui.field(destination, 'الحصة الجديدة', 'input', { type: 'number', min: 1, required: '' });
    destination.append(moving, ui.element('button', 'نقل الحصة', { type: 'submit', class: 'primary' }),
      ui.button('إلغاء النقل', () => { moved = null; destination.hidden = true; }));
    destination.addEventListener('submit', event => {
      event.preventDefault();
      move(moved, Number(moveDay.value), Number(moveSlot.value) - 1);
    });
    panel.results.before(destination);

    function draw() {
      const distributed = new Map();
      for (const lesson of planned) distributed.set(idOf(lesson), (distributed.get(idOf(lesson)) || 0) + 1);
      const rows = [...requirements.values()].map(row => [row.room, row.subject, row.teacher, row.count, distributed.get(idOf(row)) || 0,
        ui.button('تعديل', () => {
          room.value = row.room;
          teacher.value = row.teacher;
          subject.value = row.subject;
          count.value = row.count;
          count.focus();
        }),
        ui.button('إزالة', () => {
          requirements.delete(idOf(row));
          planned = planned.filter(lesson => idOf(lesson) !== idOf(row));
          draw();
        })]);
      demandsTable.replaceChildren(rows.length ? ui.table(['الفصل', 'المقرر', 'المعلّم', 'الحصص المطلوبة', 'الموزعة', 'تعديل', 'إزالة'], rows)
        : ui.element('p', 'أضف مقررات للبدء.'));
      planned.length ? drawGrid() : panel.results.replaceChildren();
      if (!planned.length) {
        destination.hidden = true;
        overview.textContent = 'احتياج الحصص';
      }
    }

    function suggestions(node, values) {
      node.replaceChildren(...[...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'))
        .map(value => ui.element('option', null, { value })));
    }

    fields.addEventListener('submit', event => {
      event.preventDefault();
      const row = { room: room.value.trim(), teacher: teacher.value.trim(), subject: subject.value.trim(), count: Number(count.value) };
      if (!row.room || !row.teacher || !row.subject) return;
      requirements.set(idOf(row), row);
      let kept = 0;
      planned = planned.filter(lesson => idOf(lesson) !== idOf(row) || ++kept <= row.count);
      draw();
    });

    function generate() {
      if (!requirements.size) { panel.status.textContent = 'أضف احتياج الحصص أولًا.'; return; }
      if (planned.length) { panel.status.textContent = 'امسح توزيع المسودة قبل إعادة التوليد.'; return; }
      const teacherLoad = new Map();
      const roomLoad = new Map();
      for (const row of requirements.values()) {
        teacherLoad.set(key(row.teacher), (teacherLoad.get(key(row.teacher)) || 0) + row.count);
        roomLoad.set(key(row.room), (roomLoad.get(key(row.room)) || 0) + row.count);
      }
      const difficulty = row => teacherLoad.get(key(row.teacher)) + roomLoad.get(key(row.room));
      const batch = [...requirements.values()].sort((a, b) => difficulty(b) - difficulty(a) || b.count - a.count);
      const periods = Number(mode.value);
      const missed = [];
      const calendars = new Map();
      const getCalendar = id => {
        if (!calendars.has(id)) calendars.set(id, new Map());
        return calendars.get(id);
      };
      const times = Array.from({ length: school.weekdays.length * periods }, (_, i) => i);
      function place(lesson, time) {
        lesson.day = time % school.weekdays.length;
        lesson.slot = Math.floor(time / school.weekdays.length);
        lesson.teacherCalendar.set(time, lesson);
        lesson.roomCalendar.set(time, lesson);
      }
      for (const row of batch) {
        const teacherCalendar = getCalendar(tuple('teacher', key(row.teacher)));
        const roomCalendar = getCalendar(tuple('room', key(row.room)));
        for (let index = 0; index < row.count; index++) {
          const order = times.map(i => i - i % school.weekdays.length + (i + index) % school.weekdays.length);
          const teacherFree = order.filter(time => !teacherCalendar.has(time));
          const roomFree = order.filter(time => !roomCalendar.has(time));
          if (!teacherFree.length || !roomFree.length) { missed.push(row); continue; }
          let time = teacherFree.find(time => !roomCalendar.has(time));
          if (time == null) {
            // A two-slot alternating path frees the room's available slot for this teacher.
            const [first] = teacherFree;
            time = roomFree[0];
            const path = [];
            let calendar = teacherCalendar;
            let current = time;
            let lesson;
            while ((lesson = calendar.get(current))) {
              const next = current === first ? time : first;
              path.push({ lesson, from: current, to: next });
              calendar = calendar === lesson.teacherCalendar ? lesson.roomCalendar : lesson.teacherCalendar;
              current = next;
            }
            for (const { lesson, from } of path) {
              lesson.teacherCalendar.delete(from);
              lesson.roomCalendar.delete(from);
            }
            for (const { lesson, to } of path) place(lesson, to);
          }
          const lesson = { ...row, teacherCalendar, roomCalendar };
          place(lesson, time);
          planned.push(lesson);
        }
      }
      planned = planned.map(({ teacherCalendar, roomCalendar, ...row }) => row);
      draw();
      const warning = missed.length ? ` · بقيت ${missed.length} حصة بلا خانة. راجع الاحتياج أو عدد الحصص اليومية.` : '';
      panel.status.textContent = `وُزّعت ${planned.length} حصة${warning}`;
    }

    let imported;
    panel.controls.prepend(ui.button('جلب بيانات المدرسة', () => panel.run(async (signal, update) => {
      const id = ui.schoolScope();
      const roster = await school.loadTeachers(signal);
      const schedule = await classSchedule(signal, update);
      if (ui.schoolScope() !== id) throw Error('تغيّرت المدرسة أثناء القراءة.');
      suggestions(rooms, schedule.rooms);
      suggestions(teachers, roster.teachers.map(row => row.name));
      suggestions(subjects, schedule.rows.map(row => row.subject));
      const entries = new Map();
      for (const row of schedule.rows) {
        if (!row.teacher) continue;
        const id = idOf(row);
        entries.set(id, { ...row, count: (entries.get(id)?.count || 0) + 1 });
      }
      imported = { entries, periods: schedule.periods };
      update(`جداول الفصول المقروءة بالكامل ${schedule.complete} من ${schedule.total} · حصص بلا اسم معلّم ${schedule.rows.filter(row => !row.teacher).length}`);
    })));
    const importButton = ui.button('استيراد احتياج الجدول الحالي', () => {
      if (!imported?.entries.size) { panel.status.textContent = 'اجلب بيانات المدرسة أولًا وتحقق من ظهور المعلمين في الفصول.'; return; }
      if (requirements.size) { panel.status.textContent = 'امسح الاحتياج يدويًا قبل استيراد جدول آخر.'; return; }
      for (const [id, row] of imported.entries) requirements.set(id, row);
      mode.value = imported.periods;
      draw();
      panel.status.textContent = `استُورد احتياج ${imported.entries.size} إسنادًا من الجداول المقروءة.`;
    });
    panel.controls.append(importButton, ui.button('توليد الجدول', generate, true), ui.button('مسح توزيع المسودة', () => {
      planned = [];
      draw();
      panel.status.textContent = 'مُسح التوزيع وبقي احتياج الحصص.';
    }));
    const draftKey = () => 'taqareeri:timetable-draft:' + ui.schoolScope().toLowerCase();
    panel.controls.append(ui.button('حفظ المسودة', () => panel.run(async (signal, update) => {
      if (!requirements.size) throw Error('أضف احتياج الحصص أولًا.');
      const id = draftKey();
      const saved = (await chrome.storage.local.get(id))[id];
      signal.throwIfAborted();
      if (saved && !replaceDraft.checked) throw Error('حدّد خيار استبدال المسودة لتحديث المحفوظة.');
      await chrome.storage.local.set({ [id]: { requirements: [...requirements.values()], planned, periods: mode.value } });
      replaceDraft.checked = false;
      update('حُفظت المسودة في هذا المتصفح.');
    })), ui.button('فتح المسودة المحفوظة', () => panel.run(async (signal, update) => {
      const id = draftKey();
      const saved = (await chrome.storage.local.get(id))[id];
      signal.throwIfAborted();
      if (!saved) throw Error('لا توجد مسودة محفوظة لهذه المدرسة.');
      if (requirements.size) throw Error('افتح المسودة المحفوظة في تبويب جديد، أو أزل الاحتياج الحالي أولًا.');
      for (const row of saved.requirements) requirements.set(idOf(row), row);
      planned = saved.planned;
      mode.value = saved.periods;
      draw();
      update(`فُتحت المسودة · ${planned.length} حصة موزعة`);
    })));
    const replaceDraft = ui.field(panel.controls, 'استبدال المسودة المحفوظة', 'input', { type: 'checkbox' });
    mode.addEventListener('change', () => {
      if (planned.some(row => row.slot >= Number(mode.value))) {
        mode.value = '8';
        panel.status.textContent = 'انقل الحصص الموزعة في الثامنة قبل تقليل عدد الحصص اليومية.';
      }
      if (planned.length) drawGrid();
    });
    filter.addEventListener('input', () => { if (planned.length) drawGrid(); });
    exportButtons(panel, titles.builder, () => ({ columns: totals, rows: [...planned]
      .sort((a, b) => a.day - b.day || a.slot - b.slot || a.room.localeCompare(b.room, 'ar'))
      .map(row => [school.weekdays[row.day], row.slot + 1, row.room, row.subject, row.teacher]),
      note: `مسودة جدول المدرسة · ${planned.length} حصة موزعة من ${totalRequired()}` }));
    draw();
    return () => {
      panel.open();
      try {
        const next = ui.schoolScope();
        if (scope && next !== scope) {
          requirements.clear();
          planned = [];
          moved = null;
          imported = null;
          replaceDraft.checked = false;
          filter.value = '';
          fields.reset();
          for (const suggestions of [rooms, teachers, subjects]) suggestions.replaceChildren();
          draw();
        }
        scope = next;
      } catch (error) {
        panel.status.textContent = error.message;
      }
    };
  }

  const factories = { builder, assignments, conflicts };
  const panels = new Map();
  return type => {
    if (!panels.has(type)) panels.set(type, factories[type]());
    panels.get(type)();
  };
};
