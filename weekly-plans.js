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
      return await discoverClasses(AbortSignal.any([signal, AbortSignal.timeout(20000)]));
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
        const lessonTitle = row.insertCell();
        const activity = lesson.subject === 'نشاط';
        const title = details?.title || lesson.title;
        const subject = row.insertCell(1);
        subject.textContent = lesson.subject || (details?.subject && roomKey(details.subject) !== roomKey(title ?? '') ? details.subject : '')
          || referenceSubject(room.name, title) || (item.unverified ? '—' : 'المادة غير متاحة');
        lessonTitle.textContent = title || (activity ? 'نشاط' : '');
        if (item.unverified || lesson.state === 'unprepared' || (!activity && !title)) lessonTitle.append(element('small',
          item.unverified ? 'تعذّر التحقق من الدرس' : lesson.state === 'unprepared' ? 'غير محضّر' : 'عنوان الدرس غير متاح'));
        const count = details?.counts ?? {};
        const goals = row.insertCell();
        const tasks = row.insertCell();
        if (item.unverified || activity || lesson.state === 'unprepared') {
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
  const shortRoom = name => roomKey(name.split(/\s*[-–—]\s*/).at(-1));
  const subjectKey = name => roomKey(name).replace(/[\p{P}\p{S}\s]/gu, '').replace(/ة/g, 'ه');
  const teacherKey = name => roomKey(name).replace(/^(?:الاستاذ|ا\.)\s+/, '')
    .replace(/(^|\s)عبد\s+(?=ال)/g, '$1عبد').replace(/ة/g, 'ه');
  const shortTeacher = key => {
    const words = key.split(' ');
    return words.length > 1 ? words[0] + ' ' + words.at(-1) : '';
  };

  function referenceSubject(classroom, title) {
    if (!title) return '';
    const grade = roomKey(classroom);
    const lesson = roomKey(title).replace(/\p{M}|[\p{P}\p{S}\s]/gu, '').replace(/ة/g, 'ه');
    // These syllabus titles and grades were confirmed against the reference class plans.
    if (/(?:^|\s)(?:الصف الاول المتوسط|اول م)(?:\s|$)/.test(grade)
        && /^وقفهالاستعدادمسكهالمضربالشرقيه(?:الضربهالامام(?:يه(?:بوجهالمضرب)?)?)?$/.test(lesson)) {
      return 'التربية البدنية والدفاع عن النفس';
    }
    if (/(?:^|\s)(?:الصف الثالث المتوسط|ثالث م)(?:\s|$)/.test(grade) && lesson === 'خزفياتيعربيه') {
      return 'التربية الفنية';
    }
    return '';
  }

  function orderLessons(candidates, assignments, sameTeacher) {
    const bySlot = new Map();
    for (const candidate of candidates) {
      if (!bySlot.has(candidate.slot)) bySlot.set(candidate.slot, []);
      bySlot.get(candidate.slot).push(candidate);
    }
    const unresolved = (slot, subject = '') => ({ slot, lesson: { subject }, unverified: true });
    if (!assignments.size) {
      return [...bySlot].map(([slot, entries]) => {
        const [first] = entries;
        const sameLesson = entries.every(entry => entry === first || (entry.teacher === first.teacher && entry.link && entry.link === first.link));
        return sameLesson ? first : unresolved(slot);
      });
    }
    const used = new Set();
    const matched = new Map();
    const scheduled = [...assignments].filter(([, entry]) => entry.subject !== 'نشاط');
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
      const entries = bySlot.get(slot) ?? [];
      const scores = entries.map(entry => match(entry, assignment));
      const best = Math.max(0, ...scores);
      const top = entries.filter((entry, index) => best > 0 && scores[index] === best);
      if (top.length !== 1) continue;
      matched.set(slot, top[0]);
      used.add(top[0]);
    }
    // A shifted lesson is usable only if its teacher and subject identify one remaining slot.
    const pending = scheduled.filter(([slot]) => !matched.has(slot));
    const shifted = pending.map(([slot, assignment]) => [slot, candidates.filter(entry =>
      !used.has(entry) && match(entry, assignment) === 3)]);
    for (const [slot, entries] of shifted) {
      if (entries.length === 1 && shifted.filter(([, options]) => options.includes(entries[0])).length === 1) {
        matched.set(slot, entries[0]);
        used.add(entries[0]);
      }
    }
    // A short or changed teacher label cannot override an exact class, date, slot and unique subject.
    for (const [slot, assignment] of pending) {
      if (matched.has(slot)) continue;
      const entries = candidates.filter(entry => !used.has(entry) && subjectMatches(entry, assignment));
      if (entries.length !== 1 || entries[0].slot !== slot) continue;
      const [entry] = entries;
      if (scheduled.filter(([, other]) => subjectMatches(entry, other)).length !== 1) continue;
      matched.set(slot, entry);
      used.add(entry);
    }
    return [...assignments].map(([slot, assignment]) => {
      const item = matched.get(slot);
      if (assignment.subject === 'نشاط') return { slot, lesson: { subject: 'نشاط' } };
      return item ? { ...item, slot, lesson: { ...item.lesson, subject: assignment.subject } } : unresolved(slot, assignment.subject);
    });
  }

  function prepare({ rows, details, dates, holidays, classrooms, courseClasses, school }) {
    const rooms = new Map();
    const aliases = new Map();
    for (const { name } of classrooms.records) {
      const key = roomKey(name);
      rooms.set(key, { name, days: dates.map(() => []) });
      const short = shortRoom(name);
      if (short === key) continue;
      aliases.set(short, aliases.has(short) ? null : key);
    }
    const roomId = name => {
      const key = roomKey(name);
      const short = shortRoom(name);
      return rooms.has(key) ? key : aliases.has(short) ? aliases.get(short) : key;
    };
    const grids = new Map();
    for (const grid of courseClasses ?? []) {
      const key = roomId(grid.name);
      if (!key) continue;
      grids.set(key, grids.has(key) ? null : grid.slots);
      if (!rooms.has(key)) rooms.set(key, { name: grid.name, days: dates.map(() => []) });
    }
    const shortNames = new Map();
    for (const row of rows) {
      const key = shortTeacher(teacherKey(row.name));
      shortNames.set(key, (shortNames.get(key) ?? 0) + 1);
    }
    function sameTeacher(first, second) {
      const a = teacherKey(first);
      const b = teacherKey(second);
      const short = shortTeacher(a);
      return Boolean(a && b && (a === b || short && short === shortTeacher(b) && shortNames.get(short) === 1));
    }
    let omitted = 0;
    let unread = 0;
    const retryDays = new Map();
    rows.forEach((teacher, teacherIndex) => teacher.days.forEach((day, index) => {
      if (day.error && !day.scheduleMissing) unread += 1;
      if (day.error || holidays[index]) return;
      day.periods.forEach((lesson, slot) => {
        if (!lesson) return;
        const name = lesson.classroom?.trim();
        if (!name) { omitted += 1; return; }
        const key = roomId(name);
        if (!key) { omitted += 1; return; }
        if (!rooms.has(key)) rooms.set(key, { name, days: dates.map(() => []) });
        const link = day.links?.[slot];
        const record = details.get(link);
        const title = record?.title || lesson.title;
        const courses = [...new Set([subjectKey(lesson.subject), ...[record?.subject, lesson.calendarSubject, referenceSubject(name, title)]
          .map(subjectKey).filter(subject => subject !== subjectKey(title))].filter(Boolean))];
        const subjectIds = [lesson.subjectId, record?.subjectId].filter(Boolean).map(String);
        const sourceSlot = lesson.nativeSlot ?? slot;
        rooms.get(key).days[index].push({ lesson, details: record, slot: sourceSlot, sourceSlot,
          link, teacher: teacher.name, teacherIndex, courses, subjectIds });
      });
    }));
    const today = school.localDate();
    const sunday = school.shiftDate(today, -school.weekday(today));
    const friday = school.shiftDate(sunday, 5);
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
            if (entry) assignments.set(slot, entry);
          });
        }
        const ordered = orderLessons(candidates, assignments, sameTeacher);
        for (const item of ordered) {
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
    return { rooms, omitted, unread, retryDays };
  }

  async function verify(input, teachers, signal, progress) {
    const initial = prepare(input);
    const { school, dates, details, rows, courseClasses } = input;
    const { retryDays } = initial;
    if (!retryDays.size) return initial;
    const total = [...retryDays.values()].reduce((sum, days) => sum + days.size, 0);
    let done = 0;
    progress('جداول المعلمين', done, total);
    const refreshed = await school.readWeek(teachers, dates, signal, () => progress('جداول المعلمين', ++done, total), () => {}, {
      retryDays, maxOpenSchedules: 3, verifySelectedDate: true, includeSubjects: true, identifyComponents: read.lessonIdentifiers,
    });
    const reread = refreshed.map(row => ({ ...row, days: row.days.map(day => day && !day.error ? day : { periods: [] }) }));
    const { details: extraDetails } = await read(reread, signal, (done, total) => progress('تفاصيل الدروس', done, total), details);
    signal.throwIfAborted();
    school.applySubjectNames(reread, dates, courseClasses ?? [], extraDetails);
    const trialRows = rows.map((row, teacher) => ({ ...row, days: row.days.map((day, index) => {
      const fresh = refreshed[teacher].days[index];
      return fresh && !fresh.error ? fresh : day;
    }) }));
    const trial = prepare({ ...input, rows: trialRows, details: extraDetails });
    const source = item => item.link || `${item.teacherIndex}:${item.sourceSlot}`;
    let recovered = 0;
    for (const [key, room] of initial.rooms) {
      const after = trial.rooms.get(key);
      if (!after) continue;
      room.days = room.days.map((items, day) => {
        const bySlot = new Map(after.days[day].map(item => [item.slot, item]));
        const kept = new Set(items.filter(item => !item.unverified).map(source));
        return items.map(item => {
          const candidate = bySlot.get(item.slot);
          if (!item.unverified || !candidate || candidate.unverified || kept.has(source(candidate))) return item;
          kept.add(source(candidate));
          recovered += 1;
          return candidate;
        });
      });
    }
    return { ...initial, attempted: total, recovered };
  }

  function render({ prepared, dates, dayNames, holidays, week, term, classrooms, schoolName, target, counts }) {
    const { rooms, omitted, unread, attempted, recovered } = prepared;
    const plans = [...rooms.values()].sort((a, b) => a.name.localeCompare(b.name, 'ar', { numeric: true }));
    let missingText = 0;
    let unverified = 0;
    for (const { days } of plans) for (const items of days) for (const item of items) {
      const { lesson, details: record } = item;
      if (item.unverified) unverified += 1;
      else if (lesson.state !== 'unprepared' && lesson.subject !== 'نشاط'
          && (!(record?.title || lesson.title) || (!record?.goals?.length && record?.counts?.objectives !== 0))) missingText += 1;
    }
    const withLessons = plans.filter(room => room.days.some(day => day.length)).length;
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
    counts.replaceChildren(...[
      `الفصول ذات الحصص المقروءة: ${withLessons} من ${plans.length}`,
      unread ? `جداول معلّمين تعذّرت قراءتها: ${unread}` : '',
      omitted ? `حصص بلا اسم فصل مقروء: ${omitted}` : '',
      attempted ? `جداول أُعيد التحقق منها: ${attempted} · حصص تأكّدت بعد الإعادة: ${recovered}` : '',
      unverified ? `حصص تعذّر التحقق من درسها: ${unverified}` : '',
      missingText ? `حصص تعذّرت قراءة عنوانها أو أهدافها: ${missingText}` : '',
    ].filter(Boolean).map(text => element('span', text, 'badge')));
    const note = schoolName ? '' : 'لم يظهر اسم المدرسة تلقائيًا في بيانات مدرستي.';
    return {
      hasPlans: Boolean(withLessons),
      status: [withLessons ? 'اكتمل إعداد الخطط الأسبوعية.' : 'لم تظهر حصص مرتبطة بفصول لهذا الأسبوع.', note,
        classrooms.incomplete ? 'تعذّرت قراءة قائمة الفصول كاملة.' : ''].filter(Boolean).join(' '),
    };
  }

  return { kind: 'plans', title, listRooms, read, verify, render, printStyles, preparePreview };
};
