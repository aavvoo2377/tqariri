globalThis.TaqareeriWeeklyPlans = (shadow, discoverClasses) => {
  const title = 'الخطة الأسبوعية لكل فصل';
  const sharedRead = globalThis.TaqareeriWeeklyComponents;
  const read = Object.assign((rows, signal, progress, previousDetails) => sharedRead(rows, signal, progress, { plan: true, previousDetails }), {
    lessonIdentifiers: sharedRead.lessonIdentifiers,
  });
  const tableStyles = `
    .class-plan { color: #18383a; }
    .plan-heading { margin-block: 0 10px; border-block-start: 3px solid #13796c; padding-block-start: 8px; break-after: avoid; }
    .plan-school { color: #136b60; font-size: 1.02em; font-weight: 700; margin: 0 0 3px; }
    .plan-heading h2 { font-size: 1.25em; margin: 0; }
    .plan-class-name { font-weight: 600; }
    .plan-meta { color: #456263; font-size: .9em; margin: 3px 0 0; }
    .plan-table { min-width: 0; border-collapse: collapse; table-layout: fixed; width: 100%; font-size: .95em; }
    .plan-table :is(th, td) { position: static; vertical-align: top; text-align: right; overflow-wrap: anywhere; }
    .plan-table thead th { background: #e3f0eb; color: #154941; font-weight: 650; white-space: normal; }
    .plan-table th:nth-child(1) { width: 16%; }
    .plan-table th:nth-child(2) { width: 16%; }
    .plan-table th:nth-child(3) { width: 20%; }
    .plan-table th:nth-child(4) { width: 27%; }
    .plan-table th:nth-child(5) { width: 21%; }
    .plan-table .plan-day th { background: #f1f7f5; color: #18544b; border-block-start: 1px solid #a6c6bf; }
    .plan-table .plan-day.holiday th { background: #fff0ae; color: #604600; }
    .plan-day-line { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .plan-day-date { font-weight: 500; }
    .plan-table .plan-lesson td:first-child { text-align: center; white-space: nowrap; }
    .plan-table .plan-lesson td:nth-child(2) { font-weight: 600; }
    .plan-table .plan-lesson:nth-child(even) td { background: #f6faf8; }
    .plan-table .plan-lesson.plan-activity td { background: #dceeff; }
    .plan-table td small { display: block; margin-top: 2px; color: #526a6b; }
    .plan-table ul { margin: 0; padding-inline-start: 14px; }
    .plan-table li + li { margin-top: 3px; }
    .plan-table .plan-unread { color: #65521e; }
  `;
  const screen = new CSSStyleSheet();
  screen.replaceSync(tableStyles + `
    #plans-weekly .plan-filter { margin-bottom: 12px; }
    #plans-weekly select { max-width: 100%; padding: 7px 10px; border: 1px solid #c9d8d5; border-radius: 8px; background: #fff; color: inherit; font: inherit; }
    #plans-weekly .class-plan + .class-plan { margin-top: 20px; }
    @media screen {
      #plans-weekly .class-plan {
        content-visibility: auto;
        contain-intrinsic-block-size: auto 2000px;
      }
    }
    #plans-weekly .plan-table-wrap { overflow-x: auto; }
    #plans-weekly .plan-table { min-width: 580px; }
  `);
  shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, screen];
  const printStyles = tableStyles + `
    @page { size: A4 portrait; margin: 7mm; }
    body > :is(h1, p, .counts), .plan-filter, [hidden] { display: none !important; }
    .class-plan { width: 196mm; break-inside: avoid; margin-inline: auto; }
    .plan-heading { margin-block-end: 7pt; padding-block-start: 5pt; }
    .plan-heading h2 { font-size: 13pt; line-height: 1.23; }
    .plan-school { font-size: 10pt; }
    .plan-meta { font-size: 8.5pt; }
    .plan-table { font-size: var(--plan-font-size, 11.25pt); line-height: 1.19; }
    .plan-table :is(th, td) { padding: .23em .42em; border: .5pt solid #aac0bb; }
    .plan-table tbody :is(th, td) { padding-block: calc(.23em + var(--plan-extra-padding, 0px)); }
    .plan-table thead th { font-size: .96em; background: #e0efe8; }
    .plan-table thead th:first-child { width: 8%; text-align: center; }
    .plan-table thead th:nth-child(2) { width: 15%; }
    .plan-table thead th:nth-child(3) { width: 22%; }
    .plan-table thead th:nth-child(4) { width: 36%; }
    .plan-table thead th:nth-child(5) { width: 19%; }
    .plan-table td small { font-size: .93em; margin: 0; }
    .plan-table ul { padding: 0; }
    .plan-table li { display: inline; }
    .plan-table li + li::before { content: ' · '; color: #456263; }
    .plan-table thead th, .plan-table .plan-day th, .plan-table .plan-lesson td { print-color-adjust: exact; }
    .plan-day { break-after: avoid; }
    @media print { .class-plan:not([hidden]) ~ .class-plan:not([hidden]) { break-before: page; } }
  `;

  function preparePreview(content) {
    // Allow for pagination and rounding within the 283 mm printable height.
    const maxHeight = 280 * 96 / 25.4;
    for (const section of content.querySelectorAll('.class-plan:not([hidden])')) {
      const measure = quarterPoints => {
        section.style.setProperty('--plan-font-size', `${quarterPoints / 4}pt`);
        return section.getBoundingClientRect().height;
      };
      let height = section.getBoundingClientRect().height;
      if (height > maxHeight) {
        let lower = 20;
        let upper = 44;
        while (lower < upper) {
          const middle = Math.ceil((lower + upper) / 2);
          if (measure(middle) <= maxHeight) lower = middle;
          else upper = middle - 1;
        }
        height = measure(lower);
      }
      if (height <= maxHeight) {
        const rows = section.querySelectorAll('.plan-table tbody tr').length;
        if (rows >= 20) {
          const extra = Math.min(2, Math.max(0, (maxHeight - height - 4) / (rows * 2)));
          section.style.setProperty('--plan-extra-padding', `${extra}px`);
        }
        continue;
      }
      const scale = maxHeight / height;
      section.style.zoom = scale;
      section.style.width = `${196 / scale}mm`;
    }
  }

  async function listRooms(signal) {
    try {
      return await discoverClasses(AbortSignal.any([signal, AbortSignal.timeout(45000)]));
    } catch {
      return { records: [], incomplete: true };
    }
  }

  function element(tag, text = '', className = '') {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function writeItems(cell, items, count, read, emptyLabel) {
    if (!items.length) {
      cell.textContent = count === 0 ? emptyLabel : read ? 'النص غير متاح' : 'لم يُقرأ';
      if (count !== 0) cell.className = 'plan-unread';
      return;
    }
    const list = element('ul');
    list.append(...items.map(item => element('li', item)));
    cell.append(list);
  }

  function classPlan(room, { dates, dayNames, holidays, week, term, schoolName }) {
    const section = element('section', '', 'class-plan');
    const heading = element('div', '', 'plan-heading');
    if (schoolName) heading.append(element('p', schoolName, 'plan-school'));
    const headingTitle = element('h2', 'الخطة الأسبوعية للفصل ');
    headingTitle.append(element('span', room.name, 'plan-class-name'));
    heading.append(headingTitle, element('p',
      [week, `من ${dates[0]} إلى ${dates.at(-1)}`, term?.name].filter(Boolean).join(' · '), 'plan-meta'));
    const table = element('table', '', 'plan-table');
    table.setAttribute('aria-label', `الخطة الأسبوعية لفصل ${room.name}`);
    const header = table.createTHead().insertRow();
    for (const label of ['الحصة', 'المادة', 'عنوان الدرس', 'الأهداف التعليمية', 'الواجبات']) {
      const th = element('th', label);
      th.scope = 'col';
      header.append(th);
    }
    const body = table.createTBody();
    dayNames.forEach((name, day) => {
      const group = body.insertRow();
      group.className = holidays[day] ? 'plan-day holiday' : 'plan-day';
      const dayCell = element('th');
      dayCell.colSpan = 5;
      const dayLine = element('div', '', 'plan-day-line');
      const date = element('bdi', dates[day], 'plan-day-date');
      date.dir = 'ltr';
      dayLine.append(element('span', `${name}${holidays[day] ? ` · ${holidays[day]}` : ''}`), date);
      dayCell.append(dayLine);
      group.append(dayCell);
      if (holidays[day]) return;
      const lessons = room.days[day].sort((a, b) => a.slot - b.slot);
      if (!lessons.length) {
        const empty = body.insertRow().insertCell();
        empty.colSpan = 5;
        empty.textContent = 'لم تظهر حصص لهذا الفصل في البيانات المقروءة';
        return;
      }
      for (const item of lessons) {
        const { lesson, details, slot } = item;
        const row = body.insertRow();
        row.className = 'plan-lesson';
        row.insertCell().textContent = String(slot + 1);
        if (/^(?:نشاط|النشاط|حصهالنشاط|نشاططلابي)$/.test(subjectKey(lesson.subject || lesson.calendarSubject || ''))) {
          row.classList.add('plan-activity');
          for (const value of ['نشاط', 'نشاط', '—', '—']) row.insertCell().textContent = value;
          continue;
        }
        const lessonTitle = row.insertCell();
        const title = details?.title || lesson.title;
        const subject = row.insertCell(1);
        subject.textContent = lesson.subject || (details?.subject && roomKey(details.subject) !== roomKey(title ?? '') ? details.subject : '')
          || (item.unverified ? '—' : 'المادة غير متاحة');
        lessonTitle.textContent = title || '';
        if (item.unverified || lesson.state === 'unprepared' || lesson.state === 'scheduled' || !title) lessonTitle.append(element('small',
          item.unverified ? 'تعذّر التحقق من الدرس' : lesson.state === 'unprepared' ? 'غير محضّر'
            : lesson.state === 'scheduled' ? 'لم تُتحقق حالة التحضير' : 'عنوان الدرس غير متاح'));
        const count = details?.counts ?? {};
        const goals = row.insertCell();
        const tasks = row.insertCell();
        if (item.unverified || lesson.state === 'unprepared' || lesson.state === 'scheduled') {
          goals.textContent = tasks.textContent = '—';
        } else {
          writeItems(goals, details?.goals ?? [], count.objectives, Boolean(details), 'لا توجد أهداف مضافة');
          writeItems(tasks, details?.tasks ?? [], count.homework, Boolean(details), 'لا توجد واجبات مضافة');
        }
      }
    });
    const wrap = element('div', '', 'plan-table-wrap');
    wrap.append(table);
    section.append(heading, wrap);
    return section;
  }

  const roomKey = (name = '') => name.normalize('NFKC').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي')
    .replace(/\p{M}|ـ/gu, '')
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/\s+/g, ' ').trim();
  const classroomKey = name => roomKey(name.replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')).replace(/\s*\/\s*/g, '/');
  const shortRoom = name => classroomKey(name.split(/\s*[-–—]\s*/).at(-1));
  const subjectKey = name => roomKey(name).replace(/[\p{P}\p{S}\s]/gu, '').replace(/ة/g, 'ه');
  const validSubject = (name, title) => {
    const key = subjectKey(name ?? '');
    return Boolean(key && !/^(?:المادهغيرمتاحه|غيرمتاح|غيرمتاحه|غيرمحدد|غيرمحدده)$/.test(key) &&
      (key === 'نشاط' || key !== subjectKey(title ?? '')));
  };
  const isBreak = name => /^(?:الراحه|راحه|الفسحه|فسحه|استراحه|الاستراحه)$/.test(subjectKey(name));
  const teacherKey = name => roomKey((name || '').replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')).replace(/^(?:الاستاذ|ا\.)\s+/, '')
    .replace(/(^|\s)عبد\s+(?=ال)/g, '$1عبد').replace(/ة/g, 'ه')
    .replace(/\s+(?:بن|ابن)\s+/g, ' ').trim();
  const shortTeacher = key => {
    const words = key.split(' ');
    return words.length > 1 ? words[0] + ' ' + words.at(-1) : '';
  };

  function orderLessons(candidates, assignments, sameTeacher) {
    const bySlot = new Map();
    for (const candidate of candidates) {
      if (!bySlot.has(candidate.slot)) bySlot.set(candidate.slot, []);
      bySlot.get(candidate.slot).push(candidate);
    }
    const unresolved = (slot, subject = '') => ({ slot, lesson: { subject }, unverified: true });
    function reportedSlot(slot, entries) {
      const [first] = entries;
      const sameLesson = entries.every(entry => entry === first || (entry.teacher === first.teacher && entry.link && entry.link === first.link));
      return sameLesson ? first : unresolved(slot);
    }
    if (!assignments.size) {
      return [...bySlot].map(([slot, entries]) => reportedSlot(slot, entries));
    }
    const used = new Set();
    const matched = new Map();
    const scheduled = [...assignments].filter(([, entry]) => entry.subject !== 'نشاط');
    const confirmedSlots = new Set();
    for (const [slot] of assignments) {
      const exact = (bySlot.get(slot) ?? []).filter(entry => entry.lesson.confirmedSlot);
      if (exact.length) confirmedSlots.add(slot);
      if (exact.length !== 1) continue;
      matched.set(slot, exact[0]);
      used.add(exact[0]);
    }
    function subjectMatches(candidate, assignment) {
      const subject = subjectKey(assignment.subject);
      return (assignment.subjectId && candidate.subjectIds.includes(assignment.subjectId)) || candidate.courses.includes(subject);
    }
    function match(candidate, assignment) {
      const teacherMatches = sameTeacher(candidate.teacher, assignment.teacher);
      const courseMatches = subjectMatches(candidate, assignment);
      if (teacherMatches && courseMatches) return 3;
      if (teacherMatches && !candidate.courses.length && !candidate.subjectIds.length) return 2;
      return !assignment.teacher && courseMatches ? 1 : 0;
    }
    for (const [slot, assignment] of scheduled) {
      if (confirmedSlots.has(slot)) continue;
      const entries = bySlot.get(slot) ?? [];
      const scores = entries.map(entry => match(entry, assignment));
      const best = Math.max(0, ...scores);
      const top = entries.filter((entry, index) => best > 0 && scores[index] === best);
      if (top.length !== 1) continue;
      matched.set(slot, top[0]);
      used.add(top[0]);
    }
    // A shifted lesson is usable only if its teacher and subject identify one remaining slot.
    const pending = scheduled.filter(([slot]) => !matched.has(slot) && !confirmedSlots.has(slot));
    const shifted = pending.map(([slot, assignment]) => [slot, candidates.filter(entry =>
      !entry.lesson.confirmedSlot && !used.has(entry) && match(entry, assignment) === 3)]);
    for (const [slot, entries] of shifted) {
      if (entries.length === 1 && shifted.filter(([, options]) => options.includes(entries[0])).length === 1) {
        matched.set(slot, entries[0]);
        used.add(entries[0]);
      }
    }
    // A short or changed teacher label cannot override an exact class, date, slot and unique subject.
    for (const [slot, assignment] of pending) {
      if (matched.has(slot)) continue;
      const entries = candidates.filter(entry => !entry.lesson.confirmedSlot && !used.has(entry) && subjectMatches(entry, assignment));
      if (entries.length !== 1 || entries[0].slot !== slot) continue;
      const [entry] = entries;
      if (scheduled.filter(([, other]) => subjectMatches(entry, other)).length !== 1) continue;
      matched.set(slot, entry);
      used.add(entry);
    }
    const result = [...assignments].map(([slot, assignment]) => {
      const item = matched.get(slot);
      if (item) {
        const { lesson } = item;
        const calendarSubject = subjectKey(lesson.calendarSubject) === subjectKey(item.details?.title || lesson.title)
          ? '' : lesson.calendarSubject;
        const matchesAssignment = (assignment.subjectId && item.subjectIds.includes(String(assignment.subjectId)))
          || sameTeacher(item.teacher, assignment.teacher);
        let subject = assignment.subject;
        if (lesson.confirmedSlot && (!matchesAssignment || assignment.subject === 'نشاط' || lesson.subject === 'نشاط')) {
          subject = lesson.subject || calendarSubject || assignment.subject;
        }
        return { ...item, slot, lesson: { ...lesson, subject } };
      }
      if (assignment.subject === 'نشاط' && !confirmedSlots.has(slot)) return { slot, lesson: { subject: 'نشاط' } };
      return unresolved(slot, assignment.subject);
    });
    for (const [slot, entries] of bySlot) {
      if (assignments.has(slot)) continue;
      const unused = entries.filter(entry => !used.has(entry));
      if (unused.length) result.push(reportedSlot(slot, unused));
    }
    return result.sort((left, right) => left.slot - right.slot);
  }

  function prepare({ rows, details, dates, holidays, classrooms, courseClasses, school }) {
    const rooms = new Map();
    const aliases = new Map();
    for (const { name } of classrooms.records) {
      const key = classroomKey(name);
      if (rooms.has(key)) continue;
      rooms.set(key, { name, days: dates.map(() => []) });
      const short = shortRoom(name);
      if (short === key) continue;
      aliases.set(short, aliases.has(short) ? null : key);
    }
    const roomId = name => {
      const key = classroomKey(name);
      const short = shortRoom(name);
      return rooms.has(key) ? key : aliases.has(short) ? aliases.get(short) : key;
    };
    const grids = new Map();
    const roomKeysById = new Map();
    for (const grid of courseClasses ?? []) {
      const key = roomId(grid.name);
      if (!key) continue;
      grids.set(key, grids.has(key) ? null : grid.slots);
      if (!rooms.has(key)) rooms.set(key, { name: grid.name, days: dates.map(() => []) });
      if (grid.classroomId) {
        const known = roomKeysById.get(grid.classroomId);
        roomKeysById.set(grid.classroomId, known === undefined || known === key ? key : null);
      }
    }
    const shortNames = new Map();
    const fullNames = new Map();
    for (const row of rows) {
      const name = teacherKey(row.name);
      const key = shortTeacher(name);
      shortNames.set(key, (shortNames.get(key) ?? 0) + 1);
      fullNames.set(name, (fullNames.get(name) ?? 0) + 1);
    }
    function sameTeacher(first, second) {
      const a = teacherKey(first);
      const b = teacherKey(second);
      const short = shortTeacher(a);
      return Boolean(a && b && (a === b && fullNames.get(a) === 1 ||
        short && short === shortTeacher(b) && shortNames.get(short) === 1));
    }
    const today = school.localDate();
    const sunday = school.shiftDate(today, -school.weekday(today));
    const friday = school.shiftDate(sunday, 5);
    const assignmentsBySlot = new Map();
    for (const [key, grid] of grids) {
      for (const [slot, assignment] of grid ?? []) {
        if (!assignment.teacher || isBreak(assignment.subject)) continue;
        if (!assignmentsBySlot.has(slot)) assignmentsBySlot.set(slot, []);
        assignmentsBySlot.get(slot).push({ key, ...assignment });
      }
    }
    function findRoom(date, slot, teacher, courses, subjectIds) {
      if (date < sunday || date >= friday) return null;
      const entries = assignmentsBySlot.get(`${school.weekday(date)}:${slot}`) ?? [];
      const matches = entries.filter(assignment => {
        if (!sameTeacher(teacher, assignment.teacher)) return false;
        return ((!courses.length && !subjectIds.length)
          || (assignment.subjectId && subjectIds.includes(String(assignment.subjectId)))
          || courses.includes(subjectKey(assignment.subject)));
      });
      return matches.length === 1 ? matches[0].key : null;
    }
    let omitted = 0;
    let unread = 0;
    let subjectsFromGrid = 0;
    const retryDays = new Map();
    rows.forEach((teacher, teacherIndex) => teacher.days.forEach((day, index) => {
      if (day.error && !day.scheduleMissing) unread += 1;
      if (day.error || holidays[index]) return;
      day.periods.forEach((lesson, slot) => {
        if (!lesson || isBreak(lesson.subject)) return;
        const name = lesson.classroom?.trim();
        const link = day.links?.[slot];
        const record = details.get(link);
        const title = record?.title || lesson.title;
        const courses = [...new Set([subjectKey(lesson.subject), ...[record?.subject, lesson.calendarSubject]
          .map(subjectKey).filter(subject => subject !== subjectKey(title))].filter(Boolean))];
        const subjectIds = [lesson.subjectId, record?.subjectId].filter(Boolean).map(String);
        const sourceSlot = lesson.nativeSlot ?? slot;
        const knownById = roomKeysById.get(lesson.classroomId);
        const knownByName = name ? roomId(name) : null;
        const key = knownByName && rooms.has(knownByName) ? knownByName : knownById || knownByName
          || findRoom(dates[index], sourceSlot, teacher.name, courses, subjectIds);
        if (!key) { omitted += 1; return; }
        if (!rooms.has(key)) rooms.set(key, { name, days: dates.map(() => []) });
        rooms.get(key).days[index].push({ lesson, details: record, slot: sourceSlot, sourceSlot,
          link, teacher: teacher.name, teacherIndex, courses, subjectIds });
      });
    }));
    for (const [key, room] of rooms) {
      room.days = room.days.map((candidates, index) => {
        if (holidays[index]) return [];
        const date = dates[index];
        const grid = date >= sunday && date < friday ? grids.get(key) : null;
        const assignments = new Map();
        if (grid) {
          const weekday = school.weekday(date);
          school.ordinals.forEach((_, slot) => {
            const entry = grid.get(`${weekday}:${slot}`);
            if (entry && !isBreak(entry.subject)) assignments.set(slot, entry);
          });
        }
        const ordered = orderLessons(candidates, assignments, sameTeacher);
        // The class schedules screen uses exactly this grid and weekday/slot key.
        // The plan already establishes the classroom and the date of each lesson.
        // Recover only the subject, keeping the original lesson details.
        const classGrid = grids.get(key);
        for (const item of ordered) {
          const title = item.details?.title || item.lesson.title;
          if (!item.unverified && !validSubject(item.lesson.subject, title) && classGrid &&
              item.sourceSlot === item.slot && item.teacher &&
              (!item.lesson.classroom || gridRoomKey(shortRoom(item.lesson.classroom)) === gridRoomKey(shortRoom(room.name)))) {
            const cell = classGrid.get(`${school.weekday(date)}:${item.slot}`);
            if (cell?.subject && !isBreak(cell.subject) && sameTeacher(item.teacher, cell.teacher)) {
              item.lesson = { ...item.lesson, subject: cell.subject, subjectFromClassGrid: true };
            }
          }
          if (item.lesson.subjectFromClassGrid && !item.unverified) subjectsFromGrid += 1;
          if (!item.unverified) continue;
          const assignment = assignments.get(item.slot);
          const assigned = assignment?.teacher
            ? rows.flatMap((row, index) => sameTeacher(row.name, assignment.teacher) ? [index] : []) : [];
          const subject = subjectKey(assignment?.subject);
          const relevant = assigned.length === 1 ? assigned : candidates.filter(candidate => candidate.slot === item.slot
            || (subject && candidate.courses.includes(subject)) || (assignment?.subjectId && candidate.subjectIds.includes(assignment.subjectId)))
            .map(candidate => candidate.teacherIndex);
          for (const teacherIndex of relevant) {
            if (!retryDays.has(teacherIndex)) retryDays.set(teacherIndex, new Set());
            retryDays.get(teacherIndex).add(index);
          }
        }
        return ordered;
      });
    }
    return { rooms, omitted, unread, retryDays, subjectsFromGrid };
  }

  // Never import the undated grid as another week's timetable. Only copy the
  // subject of a dated lesson when room, teacher, weekday and period agree.
  const fullTeacherKey = name => teacherKey(name || '').replace(/[\s\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  const gridRoomKey = name => classroomKey(name || '').replace(/\s+/g, '');
  async function resolvePlanCourses({ rows, dates, school, details, courseClasses, goalCatalog = new Map() }, signal) {
    const byClass = new Map(), byName = new Map(), pending = [];
    const index = (map, key, grid) => {
      if (key) map.set(key, map.has(key) && map.get(key) !== grid ? null : grid);
    };
    const teacherCounts = new Map(), abbreviatedCounts = new Map();
    for (const row of rows) {
      const key = fullTeacherKey(row.name);
      teacherCounts.set(key, (teacherCounts.get(key) || 0) + 1);
      const short = shortTeacher(teacherKey(row.name));
      if (short) abbreviatedCounts.set(short, (abbreviatedCounts.get(short) || 0) + 1);
    }
    for (const grid of courseClasses ?? []) {
      index(byClass, String(grid.classroomId ?? ''), grid);
      index(byName, gridRoomKey(grid.name), grid);
      index(byName, gridRoomKey(shortRoom(grid.name)), grid);
    }
    for (const row of rows) row.days.forEach((day, dayIndex) => {
      if (day.error || day.holiday) return;
      day.periods.forEach((lesson, slot) => {
        if (!lesson) return;
        const record = details.get(day.links?.[slot]);
        if (validSubject(lesson.subject, record?.title || lesson.title)) return;
        lesson.subject = '';
        const name = gridRoomKey(lesson.classroom);
        const roomId = String(lesson.classroomId ?? '');
        const named = byName.has(name) ? byName.get(name) : byName.get(gridRoomKey(shortRoom(lesson.classroom || '')));
        const grid = byClass.has(roomId) ? byClass.get(roomId) : named;
        if (named && named !== grid) return;
        if (!grid || (roomId && grid.classroomId && String(grid.classroomId) !== roomId)) return;
        const ids = new Set([lesson.subjectId, record?.subjectId].filter(Boolean).map(String));
        const options = grid.options ?? [];
        const teacher = fullTeacherKey(row.name);
        if (dates[dayIndex] && teacher && teacherCounts.get(teacher) === 1 &&
            (lesson.confirmedSlot || Number.isInteger(lesson.nativeSlot))) {
          const weekday = school.weekday(dates[dayIndex]);
          const period = lesson.nativeSlot ?? slot;
          const cell = grid.slots.get(weekday + ':' + period);
          const cellTeacher = teacherKey(cell?.teacher || '');
          const rowTeacher = teacherKey(row.name);
          const short = shortTeacher(rowTeacher);
          const abbreviated = short && abbreviatedCounts.get(short) === 1 && short === shortTeacher(cellTeacher);
          const teacherMatches = fullTeacherKey(cell?.teacher) === teacher || abbreviated;
          if (cell?.subject && !isBreak(cell.subject) && teacherMatches) {
            lesson.subject = cell.subject;
            lesson.subjectFromClassGrid = true;
            return;
          }
        }
        if (ids.size > 1) return;
        const exact = new Set(options.filter(([id]) => ids.has(String(id))).map(([, course]) => course));
        if (exact.size === 1) { lesson.subject = [...exact][0]; return; }
        const lessonId = String(record?.lessonId || (!record && day.componentIds?.[slot]?.TreeId) || '').trim().toLowerCase();
        if (!lessonId || /^(?:0+|undefined|null)$/.test(lessonId)) return;
        const choices = options.filter(([id, course]) => id && String(id) !== '0' && course && course !== 'نشاط'
          && (!exact.size || ids.has(String(id))));
        const cachedChoices = choices.filter(([id]) => goalCatalog.has(String(id)));
        if (cachedChoices.length === choices.length && choices.length) pending.push({ lesson, lessonId, choices: cachedChoices });
      });
    });
    const lessons = new Map();
    const cachedIds = new Set(pending.flatMap(item => item.choices.map(([id]) => String(id))));
    await Promise.all([...cachedIds].map(async subjectId => {
      const catalog = await goalCatalog.get(subjectId);
      lessons.set(subjectId, new Set((catalog ?? []).map(entry => String(entry?.LessonId ?? entry?.lessonId ?? '').trim().toLowerCase())));
    }));
    signal.throwIfAborted();
    for (const { lesson, lessonId, choices } of pending) {
      const matches = new Map();
      for (const [id, course] of choices) {
        if (lessons.get(String(id))?.has(lessonId)) matches.set(subjectKey(course), course);
      }
      if (matches.size === 1) lesson.subject = matches.values().next().value;
    }
  }

  // Use only the school grids and lesson evidence read during this operation.
  // A unique official lesson ID or an identical title and objectives can confirm
  // a course when the undated grid does not identify the same teacher.
  async function completeRemainingSubjects(prepared, { courseClasses, dates, school, goalCatalog = new Map() }, signal) {
    const grids = new Map();
    const index = (name, grid) => {
      const key = gridRoomKey(name);
      if (key) grids.set(key, grids.has(key) && grids.get(key) !== grid ? null : grid);
    };
    for (const grid of courseClasses ?? []) {
      index(grid.name, grid);
      index(shortRoom(grid.name), grid);
    }
    const gridFor = name => {
      const key = gridRoomKey(name);
      return grids.has(key) ? grids.get(key) : grids.get(gridRoomKey(shortRoom(name)));
    };
    const lessonId = item => {
      const id = String(item.details?.lessonId ?? '').trim();
      return /^(?:0*|undefined|null)$/i.test(id) ? '' : id.toLowerCase();
    };
    const evidenceKey = item => {
      const title = subjectKey(item.details?.title || item.lesson.title || '');
      const goals = subjectKey((item.details?.goals ?? []).join(' '));
      return title && goals ? title + ':' + goals : '';
    };
    const byId = new Map(), byContent = new Map();
    function add(map, key, subject) {
      if (!key) return;
      if (!map.has(key)) map.set(key, new Set());
      map.get(key).add(subjectKey(subject));
    }
    for (const room of prepared.rooms.values()) for (const item of room.days.flat()) {
      if (item.unverified) continue;
      const title = item.details?.title || item.lesson.title;
      const subject = validSubject(item.lesson.subject, title) ? item.lesson.subject : item.details?.subject;
      if (!validSubject(subject, title) || isBreak(subject)) continue;
      add(byId, lessonId(item), subject);
      add(byContent, evidenceKey(item), subject);
    }

    const pending = [], requested = new Set();
    for (const room of prepared.rooms.values()) {
      const grid = gridFor(room.name);
      if (!grid) continue;
      const names = new Map(), ids = new Map();
      const addCourse = (id, name) => {
        if (!name || isBreak(name) || !id) return;
        const key = subjectKey(name);
        const value = String(id);
        if (!ids.has(value)) ids.set(value, new Set());
        ids.get(value).add(key);
      };
      for (const cell of grid.slots.values()) {
        if (!cell.subject || isBreak(cell.subject)) continue;
        names.set(subjectKey(cell.subject), cell.subject);
        addCourse(cell.subjectId, cell.subject);
      }
      for (const [id, subject] of grid.options ?? []) {
        if (names.has(subjectKey(subject))) addCourse(id, subject);
      }
      room.days.forEach((items, dayIndex) => {
        for (const item of items) {
          const title = item.details?.title || item.lesson.title;
          if (item.unverified || validSubject(item.lesson.subject, title) || validSubject(item.details?.subject, title)) continue;
          const id = lessonId(item);
          const known = new Set([...(byId.get(id) ?? []), ...(byContent.get(evidenceKey(item)) ?? [])]);
          if (known.size === 1 && names.has(known.values().next().value)) {
            item.lesson = { ...item.lesson, subject: names.get(known.values().next().value) };
            continue;
          }
          if (known.size > 1 || !id) continue;
          const cell = grid.slots.get(school.weekday(dates[dayIndex]) + ':' + item.slot);
          // The slot is only a candidate for the independent curriculum check.
          // Never copy its subject on that basis alone.
          const candidates = [...ids].filter(([, values]) => values.size === 1);
          const preferred = candidates.filter(([, values]) => cell?.subject && values.has(subjectKey(cell.subject)));
          for (const [courseId] of preferred) if (!goalCatalog.has(courseId)) requested.add(courseId);
          pending.push({ item, id, names, candidates });
        }
      });
    }
    const limit = AbortSignal.any([signal, AbortSignal.timeout(8000)]);
    const queue = [...requested];
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
      while (!limit.aborted && next < queue.length) {
        await sharedRead.courseCatalog({ subjectId: queue[next++] }, goalCatalog, limit);
      }
    }));
    signal.throwIfAborted();
    const catalogIds = new Map();
    const cached = new Set(pending.flatMap(({ candidates }) => candidates.map(([id]) => id)).filter(id => goalCatalog.has(id)));
    await Promise.all([...cached].map(async id => {
      const catalog = await goalCatalog.get(id);
      catalogIds.set(id, new Set((catalog ?? []).map(entry => String(entry?.LessonId ?? entry?.lessonId ?? '').trim().toLowerCase()).filter(Boolean)));
    }));
    for (const { item, id, names, candidates } of pending) {
      const matches = new Set();
      for (const [courseId, keys] of candidates) if (catalogIds.get(courseId)?.has(id)) {
        for (const key of keys) matches.add(key);
      }
      if (matches.size === 1) {
        const name = names.get(matches.values().next().value);
        if (name) item.lesson = { ...item.lesson, subject: name };
      }
    }
    return prepared;
  }

  async function completePlanAssignments(prepared, input, teachers, signal, progress) {
    const service = globalThis.TaqareeriTeacherAssignments;
    const { school, dates, courseClasses } = input;
    const schoolId = school.selectedSchoolId?.();
    if (!service || !schoolId) return prepared;
    const today = school.localDate();
    const sunday = school.shiftDate(today, -school.weekday(today));
    const currentWeek = dates[0] === sunday;
    const rows = teachers.map(teacher => ({ name: teacher.name, days: dates.map(() => ({ periods: [] })) }));
    const pending = new Map();
    const grids = new Map();
    for (const grid of courseClasses ?? []) {
      const key = gridRoomKey(grid.name);
      grids.set(key, grids.has(key) ? null : grid);
      const short = gridRoomKey(shortRoom(grid.name));
      if (short !== key) grids.set(short, grids.has(short) && grids.get(short) !== grid ? null : grid);
    }
    for (const room of prepared.rooms.values()) room.days.forEach((items, dayIndex) => {
      const key = gridRoomKey(room.name);
      const grid = grids.has(key) ? grids.get(key) : grids.get(gridRoomKey(shortRoom(room.name)));
      for (const item of items) {
        const title = item.details?.title || item.lesson.title;
        if (item.unverified || !rows[item.teacherIndex] || validSubject(item.lesson.subject, title) || validSubject(item.details?.subject, title)) continue;
        const lesson = { ...item.lesson, subject: '', classroom: room.name,
          classroomId: item.lesson.classroomId || grid?.classroomId,
          subjectId: item.details?.subjectId || item.lesson.subjectId };
        const cell = grid?.slots.get(school.weekday(dates[dayIndex]) + ':' + item.slot);
        rows[item.teacherIndex].days[dayIndex].periods.push(lesson);
        pending.set(lesson, { item, cell, grid });
      }
    });
    if (!pending.size) return prepared;
    const normalizeCourse = name => roomKey(name || '').replace(/(?:^|\s)ال(?=\p{L})/gu, ' ').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
    function validateCandidate(lesson, subject, exactSubject) {
      // Current and upcoming plans may use a unique official assignment.
      // For historical plans, require the exact course ID or corroboration.
      if (exactSubject || currentWeek || dates[0] > today) return true;
      const { cell, grid } = pending.get(lesson) ?? {};
      if (!cell?.subject || !grid) return false;
      if (subjectKey(cell.subject) === subjectKey(subject)) return true;
      const short = normalizeCourse(cell.subject), full = normalizeCourse(subject);
      // Course labels can be shortened in the table. Require a unique matching
      // displayed course, and a complete word boundary, not a substring.
      if (!short || !full || !short.includes(' ') || !full.startsWith(short + ' ')) return false;
      const matched = new Set([...grid.slots.values()].map(entry => normalizeCourse(entry.subject))
        .filter(name => name && (full === name || full.startsWith(name + ' '))));
      return matched.size === 1 && matched.has(short);
    }
    const limit = AbortSignal.any([signal, AbortSignal.timeout(12000)]);
    try {
      await service.completeSchedules(rows, teachers, schoolId, currentWeek, limit,
        (done, total) => progress('إسنادات المعلمين', done, total),
        { allowUniqueClassAssignment: true, validateCandidate });
    } catch (error) {
      if (!limit.aborted) throw error;
      signal.throwIfAborted();
    }
    if (school.selectedSchoolId?.() !== schoolId) throw Error('تغيّرت المدرسة أثناء استكمال أسماء المواد.');
    for (const [lesson, { item }] of pending) if (lesson.subject) item.lesson = { ...item.lesson, subject: lesson.subject };
    return prepared;
  }

  async function verify(input, teachers, signal, progress) {
    await resolvePlanCourses(input, signal);
    const initial = prepare(input);
    const { school, dates, details, rows, courseClasses } = input;
    const { retryDays } = initial;
    const missing = item => !item.unverified && item.teacherIndex !== undefined && !item.lesson.subject &&
      !validSubject(item.details?.subject, item.details?.title || item.lesson.title);
    initial.gridsRead = (courseClasses ?? []).filter(grid => grid.slots.size).length;
    if (!retryDays.size) return completePlanAssignments(await completeRemainingSubjects(initial, input, signal), input, teachers, signal, progress);
    const total = [...retryDays.values()].reduce((sum, days) => sum + days.size, 0);
    let done = 0;
    progress('جداول المعلمين', done, total);
    const refreshed = await school.readWeek(teachers, dates, signal, () => progress('جداول المعلمين', ++done, total), () => {}, {
      retryDays, maxOpenSchedules: 3, verifySelectedDate: true, includeSubjects: true, useCalendarSchedule: false, identifyComponents: read.lessonIdentifiers,
    });
    const reread = refreshed.map(row => ({ ...row, days: row.days.map(day => day && !day.error ? day : { periods: [] }) }));
    const { details: extraDetails } = await read(reread, signal, (done, total) => progress('تفاصيل الدروس', done, total), details);
    signal.throwIfAborted();
    school.applySubjectNames(reread, dates, courseClasses ?? [], extraDetails);
    await resolvePlanCourses({ ...input, rows: reread, details: extraDetails }, signal);
    const trialRows = rows.map((row, teacher) => ({ ...row, days: row.days.map((day, index) => {
      const fresh = refreshed[teacher].days[index];
      return fresh && !fresh.error ? fresh : day;
    }) }));
    const trial = prepare({ ...input, rows: trialRows, details: extraDetails });
    const source = item => item.link || (item.teacherIndex === undefined ? `slot:${item.slot}` : `${item.teacherIndex}:${item.sourceSlot}`);
    let recovered = 0;
    for (const [key, room] of initial.rooms) {
      const after = trial.rooms.get(key);
      if (!after) continue;
      room.days = room.days.map((items, day) => {
        const bySlot = new Map(after.days[day].map(item => [item.slot, item]));
        const kept = new Set(items.filter(item => !item.unverified).map(source));
        const existingSlots = new Set(items.map(item => item.slot));
        const merged = items.map(item => {
          const candidate = bySlot.get(item.slot);
          if (missing(item) && candidate && !candidate.unverified && candidate.lesson.subject &&
              item.teacherIndex === candidate.teacherIndex && item.sourceSlot === candidate.sourceSlot &&
              gridRoomKey(shortRoom(item.lesson.classroom || '')) === gridRoomKey(shortRoom(candidate.lesson.classroom || ''))) {
            recovered += 1;
            return { ...item, lesson: { ...item.lesson, subject: candidate.lesson.subject } };
          }
          if (!item.unverified || !candidate || candidate.unverified || kept.has(source(candidate))) return item;
          kept.add(source(candidate));
          recovered += 1;
          return candidate;
        });
        for (const item of bySlot.values()) {
          if (existingSlots.has(item.slot) || item.unverified || kept.has(source(item))) continue;
          merged.push(item);
          kept.add(source(item));
          recovered += 1;
        }
        return merged.sort((left, right) => left.slot - right.slot);
      });
    }
    for (const [key, room] of trial.rooms) {
      if (initial.rooms.has(key) || !room.days.some(items => items.some(item => !item.unverified))) continue;
      initial.rooms.set(key, room);
      recovered += room.days.reduce((total, items) => total + items.filter(item => !item.unverified).length, 0);
    }
    return completePlanAssignments(await completeRemainingSubjects({ ...initial, attempted: total, recovered }, input, signal), input, teachers, signal, progress);
  }

  function render({ prepared, dates, dayNames, holidays, week, term, classrooms, schoolName, target, counts }) {
    const { rooms } = prepared;
    const plans = [...rooms.values()].sort((a, b) => a.name.localeCompare(b.name, 'ar', { numeric: true }));
    const withLessons = plans.filter(room => room.days.some(day => day.some(item => !item.unverified))).length;
    const sections = plans.map(room => classPlan(room, { dates, dayNames, holidays, week, term, schoolName }));
    const filter = element('div', '', 'toolbar plan-filter');
    const label = element('label', 'عرض خطة الفصل');
    label.htmlFor = 'plans-class';
    const select = element('select');
    select.id = label.htmlFor;
    select.add(new Option('كل الفصول', ''));
    plans.forEach((room, index) => select.add(new Option(room.name, String(index))));
    select.addEventListener('change', () => sections.forEach((section, index) => {
      section.hidden = select.value !== '' && select.value !== String(index);
    }));
    filter.append(label, select);
    target.replaceChildren(...(sections.length ? [filter, ...sections] : []));
    counts.replaceChildren();
    const note = schoolName ? '' : 'لم يظهر اسم المدرسة تلقائيًا في بيانات مدرستي.';
    return {
      hasPlans: plans.length > 0,
      status: [withLessons ? 'اكتمل إعداد الخطط الأسبوعية.' : 'لم تُؤكّد حصص مرتبطة بفصول لهذا الأسبوع.', note,
        classrooms.incomplete ? 'تعذّرت قراءة قائمة الفصول كاملة.' : ''].filter(Boolean).join(' '),
    };
  }

  return { kind: 'plans', title, listRooms, read, verify, render, printStyles, preparePreview };
};
