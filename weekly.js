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

  function renderDetails(row) {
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
    let lessons = 0;
    let prepared = 0;
    const preparation = { sync: 0, async: 0 };
    let emptyTeachers = 0;
    let missingDays = 0;
    for (const row of rows) {
      const line = body.insertRow();
      const number = line.insertCell();
      number.className = 'row-number';
      number.textContent = line.sectionRowIndex + 1;
      const teacher = document.createElement('th');
      teacher.scope = 'row';
      teacher.textContent = row.name;
      const disclosure = renderDetails(row);
      if (disclosure) teacher.append(disclosure);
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
      const withoutLessons = row.days.every(day => day.holiday || day.empty || day.scheduleMissing);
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
          cell.textContent = 'بلا حصص';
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
      if (withoutLessons) emptyTeachers += 1;
      missingDays += unavailable;
      lessons += rowLessons;
      prepared += rowPrepared;
      const ratio = unavailable || !rowLessons ? '—' : `${Math.round(rowPrepared * 100 / rowLessons)}٪`;
      const totals = unavailable === teachingDayCount ? ['—', '—', '—', '—'] : [rowLessons, rowPrepared, rowLessons - rowPrepared, ratio];
      for (const value of totals) line.insertCell().textContent = value;
    }
    counts.replaceChildren();
    const read = rows.length * teachingDayCount - missingDays;
    const totals = [`المعلمون: ${rows.length}`];
    if (read) totals.push(`الحصص المقروءة: ${lessons}`, `محضّرة: ${prepared}`, `غير محضّرة: ${lessons - prepared}`);
    for (const total of totals) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = total;
      counts.append(badge);
    }
    const emptyBadge = document.createElement('span');
    emptyBadge.className = 'badge no-schedule';
    emptyBadge.textContent = `معلمون بلا جدول: ${emptyTeachers}`;
    counts.append(emptyBadge);
    if (read) {
      for (const kind of ['sync', 'async']) {
        const badge = document.createElement('span');
        badge.className = `badge ${kind}`;
        badge.textContent = `${statuses[kind]}: ${preparation[kind]}`;
        counts.append(badge);
      }
    }
    counts.hidden = false;
    tableWrap.hidden = false;
    return read;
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
      ? roomList.then(({ records }) => listSubjectClasses(AbortSignal.any([signal, AbortSignal.timeout(45000)]), records))
      : listSubjectClasses(AbortSignal.any([signal, AbortSignal.timeout(25000)]))).catch(() => []) : null;
    try {
      const roster = await school.loadTeachers(AbortSignal.any([signal, AbortSignal.timeout(15000)]), { refresh: refreshRoster });
      const rosterStatus = roster.cached ? 'قائمة المعلمين من الجلب السابق'
        : `جلب قائمة المعلمين في ${((performance.now() - started) / 1000).toFixed(2)} ثانية`;
      const processed = new Set();
      const expected = roster.teachers.length * teachingDates.length;
      let retries = 0;
      let retryDone = 0;
      setStage(1, 10);
      status.textContent = `${rosterStatus} · جاري قراءة جداول ${roster.teachers.length} معلّم…`;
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
        directCalendar: true, requirePreparation: !plan,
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

      const readComponents = () => {
        setStage(2, 70);
        return comprehensive.read(rows, signal, (done, total) => {
          const span = plan ? 15 : 25;
          setStage(2, 70 + (total ? span * done / total : span));
          status.textContent = `${plan ? 'قراءة عناوين الدروس والأهداف والمهام' : 'قراءة عناصر الدروس المحضّرة'} · ${done} من ${total}…`;
        });
      };
      const [courseClasses, comprehensiveDetails] = await Promise.all([
        courseList, comprehensive && !plan ? readComponents() : null,
      ]);
      signal.throwIfAborted();
      school.applySubjectNames(rows, dates, courseClasses ?? []);

      if (comprehensive) {
        const { details, sources, subjectDetails } = comprehensiveDetails ?? await readComponents();
        signal.throwIfAborted();
        if (plan) school.applySubjectNames(rows, dates, courseClasses ?? [], details);
        else if (subjectDetails) school.applySubjectNames(rows, dates, courseClasses ?? [], subjectDetails, { inferFromWeek: true });
        const classrooms = plan ? await roomList : null;
        signal.throwIfAborted();
        const planData = { rows, details, dates, holidays, classrooms, courseClasses, school };
        const prepared = plan ? await comprehensive.verify(planData, roster.teachers, signal, (phase, done, total) => {
          const schedules = phase === 'جداول المعلمين';
          setStage(2, (schedules ? 85 : 92) + (total ? (schedules ? 7 : 4) * done / total : 0));
          status.textContent = `إعادة التحقق من الحصص · ${phase} · ${done} من ${total}…`;
        }) : null;
        setStage(3, 97);
        const calendarNames = new Set(rows.flatMap(row => row.days.map(day => day.schoolName).filter(Boolean)));
        const schoolName = calendarNames.size === 1 ? calendarNames.values().next().value : roster.schoolName;
        const rendered = comprehensive.render({ rows: plan ? rows : withPreparedActivities(rows), details, sources, dates, dayNames, holidays, week: weekName(index), term: calendar.term,
          classrooms, prepared, schoolName, target: tableWrap, counts });
        const summary = roster.incomplete ? 'تغطية قائمة المعلمين غير مكتملة.' : '';
        status.textContent = plan ? [rendered?.status, summary].filter(Boolean).join(' · ') : summary || 'اكتمل إعداد التقرير.';
        result = { date: sunday, summary };
        counts.hidden = false;
        tableWrap.hidden = false;
        get('weekly-pdf').disabled = plan && !rendered?.hasPlans;
        setStage(4, 100);
        return;
      }

      signal.throwIfAborted();
      setStage(3, 97);
      const read = render(withPreparedActivities(rows), dates, teachingDates.length);
      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      const summary = `${week} · تمت قراءة ${read} من ${expected} جدول يومي في ${seconds} ثانية${roster.incomplete ? ' · قائمة المعلمين قد تكون ناقصة' : ''}`;
      status.textContent = read ? `${summary} · ${rosterStatus}` : `${summary} · تعذّر تأكيد تواريخ الجداول. · ${rosterStatus}`;
      result = { date: sunday, summary };
      get('weekly-pdf').disabled = !read;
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
  get('weekly-pdf').addEventListener('click', () => {
    if (result && !globalThis.TaqareeriPrint(comprehensive ? tableWrap : table, counts, result.date, result.summary, title,
      comprehensive?.printStyles, comprehensive?.preparePreview)) {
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
