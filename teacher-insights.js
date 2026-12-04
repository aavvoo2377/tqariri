globalThis.TaqareeriTeacherInsights = (ui, school) => {
  const directory = '/SchoolManagmentReports/TeacherDetailsReport';
  const subjects = '/TeachersReports/Subjects';
  const metrics = [
    ['متزامنة', ['الدروس المتزامنة']], ['غير متزامنة', ['الدروس غير المتزامنة']],
    ['الطلاب', ['عدد الطلاب']], ['الفصول', ['عدد الفصول']], ['الإثراءات', ['عدد الإثراءات']],
    ['إثراءات الدروس', ['إثراءات الدروس الافتراضية']], ['الأسئلة', ['عدد الأسئلة']],
    ['المسارات المنشأة', ['عدد المسارات المنشأة']], ['المسارات المنشورة', ['عدد المسارات المنشورة']],
    ['المسارات المعتمدة', ['المسارات المعتمدة من المشرف', 'عدد المسارات المعتمدة']],
    ['الواجبات', ['عدد الواجبات']], ['الواجبات المنشورة', ['الواجبات المنشورة']],
    ['واجبات الحصص', ['واجبات الحصص']], ['واجبات إضافية', ['واجبات الحصص الإضافية']],
    ['واجبات منشورة مصححة', ['واجبات منشورة مصححة']],
    ['واجبات الحصص المصححة', ['واجبات الحصص المصححة']],
    ['واجبات إضافية مصححة', ['واجبات الحصص الإضافية المصححة', 'واجبات الحصص الإضافية مصححة']],
    ['الاختبارات', ['عدد الاختبارات']], ['الاختبارات المنشورة', ['الاختبارات المنشورة']],
    ['اختبارات الحصص', ['اختبارات الحصص']], ['اختبارات إضافية', ['اختبارات الحصص الإضافية']],
    ['الأنشطة', ['عدد الأنشطة الكلية', 'الأنشطة']], ['الأنشطة المنشورة', ['الأنشطة المنشورة']],
    ['أنشطة الحصص', ['أنشطة الحصص الأساسية', 'أنشطة الحصص']], ['أنشطة إضافية', ['أنشطة الحصص الإضافية']],
  ];
  const clean = text => String(text ?? '').replace(/\s+/g, ' ').trim();
  const key = text => clean(text).replace(/[\u064b-\u065f\u0670ـ]/g, '').replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه').replace(/\s*[:：]$/, '');
  const docOf = text => new DOMParser().parseFromString(text, 'text/html');
  const hexId = /^[a-f\d]{32}$/i;
  const selectorValue = (doc, ids) => ids.map(id => doc.getElementById(id)).find(node => node?.value);
  const scriptValue = (html, name) => new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`).exec(html)?.[1];
  const same = (a, b) => Boolean(a && b && a.toLowerCase() === b.toLowerCase());
  const param = (url, name) => [...url.searchParams].find(([k]) => k.toLowerCase() === name.toLowerCase())?.[1];

  function courseName(path) {
    const afterCurriculum = /(?:^|[-–—]\s*)مقررات العام الدراسي\s*[-–—]\s*(.+)$/u.exec(path)?.[1];
    if (afterCurriculum) return afterCurriculum;
    const parts = path.split(/\s+[-–—]\s+/);
    const firstName = parts.findIndex(part => !/^(?:المرحلة|الثانوية العامة|المسار|السنة|الصف)(?:\s|$)/u.test(part));
    return firstName > 0 ? parts.slice(firstName).join(' - ') : path;
  }

  function educationAdministration(doc) {
    const caption = /^(?:اداره التعليم|الاداره التعليميه|اداره التربيه والتعليم)(?=\s*[:：]|$)/u;
    const explicit = [...doc.querySelectorAll('[data-education-administration], #EducationAdministrationName, [name="EducationAdministrationName" i]')]
      .map(node => node.getAttribute('data-education-administration') ?? node.value ?? node.textContent);
    for (const label of doc.querySelectorAll('label, dt, [data-label]')) {
      if (!caption.test(key(label.getAttribute('data-label') ?? label.textContent))) continue;
      const inline = clean(label.textContent).match(/^[^:：]*[:：]\s*(.+)$/u)?.[1];
      explicit.push(label.control?.value || inline || (label.hasAttribute('data-label') ? label.textContent : label.nextElementSibling?.textContent));
    }
    const values = new Set(explicit.map(clean).filter(value => value.length <= 150 && /\p{L}/u.test(value)
      && !caption.test(key(value)) && !/^(?:اختر|حدد|غير متاح)(?:\s|$)/u.test(key(value))));
    return values.size === 1 ? values.values().next().value : '';
  }

  function route(value, path) {
    const url = new URL(value || '', location.origin);
    if (url.origin !== location.origin || !same(url.pathname.replace(/\/$/, ''), path)) {
      throw Error('تغيّر مسار تقرير المعلمين في مدرستي.');
    }
    return url;
  }

  async function read(url, signal, fields) {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      credentials: 'same-origin',
      redirect: 'error',
      ...(fields && {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
        body: new URLSearchParams(fields),
      }),
    });
    if (!response.ok) throw Error(`تعذّرت قراءة تقرير مدرستي (${response.status}).`);
    return fields ? response.json() : response.text();
  }

  const noResults = doc => /لا يوجد نتائج|لا توجد (?:نتائج|بيانات|مقررات)|لم يتم إسناد/.test(clean(doc.body.textContent));

  function pageCount(response, doc, page, known) {
    const value = response.totalPages ?? response.TotalPages;
    if (value != null) {
      const count = Number(value);
      if (!Number.isInteger(count) || count < 0 || count > 100 || (known != null && count !== known)) {
        throw Error('تغيّر عدد صفحات التقرير أثناء القراءة.');
      }
      return { last: count, known: count };
    }
    const links = [...doc.querySelectorAll('.pagination [data-page], .pagination a[href]')];
    const inferred = links.map(link => Number(link.dataset.page ?? /[?&]page(?:Number)?=(\d+)/i.exec(link.getAttribute('href') || '')?.[1] ?? clean(link.textContent)))
      .filter(n => Number.isInteger(n) && n > 0 && n <= 100);
    if (links.length && !inferred.length && known == null) throw Error('تعذّر تحديد صفحات التقرير.');
    return { last: Math.max(page, known ?? 0, ...inferred), known };
  }

  async function pages(url, values, signal, parse) {
    const records = new Map();
    let known;
    for (let page = 1; page <= 100; page++) {
      const response = await read(url, signal, { ...values, page, pageNumber: page });
      if (typeof response?.html !== 'string') throw Error('لم تصل بيانات التقرير بصيغتها المتوقعة.');
      const doc = docOf(response.html);
      const rows = parse(doc);
      const pagination = pageCount(response, doc, page, known);
      known = pagination.known;
      if (known === 0 && rows.length) throw Error('عدد الصفحات لا يطابق صفوف التقرير.');
      if (!rows.length && (!noResults(doc) && known !== 0 || records.size || pagination.last > page)) {
        throw Error('تعذّرت قراءة صفوف التقرير.');
      }
      for (const [id, row] of rows) {
        if (records.has(id)) throw Error('تكررت صفوف بين صفحات التقرير.');
        records.set(id, row);
      }
      if (page >= pagination.last) return [...records.values()];
    }
    throw Error('تعذّر استكمال جميع صفحات التقرير.');
  }

  async function readDirectory(id, signal, includeReportHeader) {
    const page = new URL(directory + '/EducationalReports', location.origin);
    page.searchParams.set('SchoolId', id);
    const html = await read(page, signal);
    const doc = docOf(html);
    const semester = selectorValue(doc, ['SemesterId', 'Semester_Id']);
    const source = scriptValue(html, 'enumValue');
    const url = route(scriptValue(html, 'TeacherDetailsReportURL'), directory + '/GetTeacherReport');
    if (!same(param(url, 'SchoolId'), id) || !semester || !/^\d+$/.test(source)) {
      throw Error('تعذّر التحقق من المدرسة والفترة في دليل المعلمين.');
    }
    const teachers = await pages(url, { semesterId: semester.value, treeId: '-1', source, searchInput: '' }, signal, result => {
      const rows = [];
      for (const anchor of result.querySelectorAll('a[href*="/TeachersReports/Subjects/Index/" i]')) {
        const report = route(anchor.getAttribute('href'), subjects + '/Index/' + id);
        const idOfTeacher = param(report, 'TeacherId');
        const row = anchor.closest('tr');
        const headers = [...row?.closest('table')?.querySelectorAll('thead tr:first-child > *') ?? []];
        const index = headers.findIndex(cell => /^(?:اسم )?المعلمه?$/.test(key(cell.textContent)));
        const name = clean(row?.cells[index < 0 ? 0 : index]?.textContent);
        if (!hexId.test(idOfTeacher ?? '') || !/\p{L}/u.test(name) || /^(?:عرض|تقرير|تفاصيل|بيانات)/.test(name)) {
          throw Error('تعذّر التحقق من اسم أحد المعلمين ورابط تقريره.');
        }
        rows.push([idOfTeacher.toLowerCase(), { id: idOfTeacher, name, report }]);
      }
      return rows;
    });
    return { teachers, semester: semester.value, period: clean(semester.selectedOptions?.[0]?.textContent),
      ...(includeReportHeader && { schoolName: school.currentSchoolName(id, doc), administration: educationAdministration(doc) }) };
  }

  function count(value) {
    const text = clean(value).replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));
    if (!/^(?:\d+|\d{1,3}(?:[,٬]\d{3})+)$/.test(text)) return null;
    const n = Number(text.replace(/[,٬]/g, ''));
    return Number.isSafeInteger(n) ? n : null;
  }

  const labels = new Set(metrics.flatMap(([, aliases]) => aliases.map(key)));
  function readSubjectRows(doc) {
    const rows = [];
    const visited = new Set();
    for (const head of doc.querySelectorAll('.dga-accordion-head, .d-flex.align-items-center.text-body')) {
      const card = head.closest('.dga-accordion, .card');
      if (!card || visited.has(card)) continue;
      const values = new Map();
      for (const node of card.querySelectorAll('label, a.badge')) {
        const label = key(node.textContent);
        if (!labels.has(label)) continue;
        const value = count((node.closest('li') || node.parentElement).querySelector('b, strong')?.textContent);
        if (values.has(label) && values.get(label) !== value) throw Error('تعارضت قيمة أحد مؤشرات المقرر.');
        values.set(label, value);
      }
      if (!values.size) continue;
      visited.add(card);
      const name = clean(head.textContent);
      if (!name) throw Error('لم يظهر اسم المقرر في الإحصاءات.');
      const data = Object.fromEntries(metrics.map(([title, aliases]) => {
        const candidates = new Set(aliases.map(alias => values.get(key(alias))).filter(value => value != null));
        if (candidates.size > 1) throw Error('تعارضت مسميات أحد مؤشرات المقرر.');
        return [title, candidates.values().next().value ?? null];
      }));
      if (Object.values(data).every(value => value == null)) throw Error('تعذّرت قراءة قيم مؤشرات المقرر.');
      rows.push([name, { name, data }]);
    }
    return rows;
  }

  async function readTeacher(teacher, id, term, signal) {
    const html = await read(teacher.report, signal);
    const doc = docOf(html);
    const semester = selectorValue(doc, ['Semester_Id', 'SemesterId']);
    const source = scriptValue(html, 'sourceVal');
    const url = route(scriptValue(html, 'SearchURL'), subjects + '/GetTeacherSubjectStatistics');
    if (!same(scriptValue(html, 'teacherId'), teacher.id) || !same(scriptValue(html, 'schoolId'), id)
      || !same(param(url, 'teacherId'), teacher.id) || !/^\d+$/.test(source) || !semester
      || ![semester.value, param(teacher.report, 'SemesterId')].some(value => same(value, term))) {
      throw Error('تعذّر التحقق من المعلم والمدرسة والفترة الدراسية.');
    }
    const courses = await pages(url, { teacherId: teacher.id, schoolId: id, semesterId: semester.value, source }, signal, readSubjectRows);
    return { ...teacher, courses };
  }

  async function readAll(id, signal, update, includeReportHeader) {
    update('جاري قراءة دليل المعلمين والفصل الدراسي…');
    const list = await readDirectory(id, signal, includeReportHeader);
    const records = new Array(list.teachers.length);
    let cursor = 0;
    let completed = 0;
    await Promise.all(Array.from({ length: Math.min(3, records.length) }, async () => {
      while (cursor < records.length) {
        signal.throwIfAborted();
        const index = cursor++;
        const teacher = list.teachers[index];
        try { records[index] = await readTeacher(teacher, id, list.semester, signal); }
        catch (error) {
          signal.throwIfAborted();
          records[index] = { ...teacher, error: error.message };
        }
        update('قراءة مؤشرات المعلمين', ++completed, records.length);
      }
    }));
    return { ...list, records };
  }

  function preparation(row) {
    if (!row) return 'غير متاح';
    const lessons = row.days.flatMap(day => day.error ? [] : day.periods.filter(Boolean))
      .filter(lesson => !/^(?:نشاط|انتظار|منتظر|مناوبة|راحة|الراحة|الفسحة|استراحة)(?:\s|$)/.test(lesson.subject ?? ''));
    const known = lessons.filter(lesson => ['prepared', 'sync', 'async', 'unprepared'].includes(lesson.state));
    const ready = known.filter(lesson => lesson.state !== 'unprepared').length;
    const partial = known.length !== lessons.length || row.days.some(day => day.error && !day.empty);
    const result = known.length ? `${Math.round(ready / known.length * 100)}% (${ready} من ${known.length})` : '—';
    return partial ? result + ' · تغطية جزئية' : result;
  }

  const performanceFields = ['واجبات الحصص', 'اختبارات الحصص', 'أنشطة الحصص', 'واجبات الحصص المصححة'];
  async function readPreparation(start, signal, update) {
    const calendar = await chrome.runtime.sendMessage({ type: 'taqareeri:weekly-calendar' }).catch(() => null);
    signal.throwIfAborted();
    const days = school.weekdays.map((_, i) => school.shiftDate(start, i)).filter(date => date <= school.localDate());
    const terms = calendar?.calendar?.terms ?? [calendar?.term].filter(Boolean);
    const term = terms.find(term => days.some(date => date >= term.start && date <= term.end));
    const dates = days.filter(date => !term || (date >= term.start && date <= term.end
      && !term.closedWeeks?.includes(start)
      && !term.holidays?.some(holiday => date >= holiday.start && date <= holiday.end)));
    if (!dates.length) return { days, byId: new Map(), holiday: true, calendarUnverified: false };
    const roster = await school.loadTeachers(signal);
    const processed = new Set();
    const rows = await school.readWeek(roster.teachers, dates, signal, (_, index, day) => {
      processed.add(`${index}:${day}`);
      update('قراءة جداول التحضير للأسبوع المحدد', processed.size, roster.teachers.length * dates.length);
    }, () => {}, { directCalendar: true, verifySelectedDate: true });
    const byId = new Map();
    roster.teachers.forEach((teacher, index) => {
      const link = new URL(teacher.href);
      const id = param(link, 'teacherId') ?? param(link, 'techearId') ?? link.pathname.split('/').filter(Boolean).at(-1);
      if (hexId.test(id)) byId.set(id.toLowerCase(), rows[index]);
    });
    return { days, byId, calendarUnverified: !term };
  }

  const titles = { cumulative: 'مؤشرات المعلمين التراكمية', performance: 'تقرير أداء المعلمين' };
  const groups = [['التحضير والمشاركة', metrics.slice(0, 10)], ['الواجبات والتصحيح', metrics.slice(10, 17)], ['الاختبارات والأنشطة', metrics.slice(17)]];
  const printStyles = `
    .insights-masthead { display:grid; grid-template-columns:minmax(0,1fr) 28mm minmax(0,1fr); align-items:center;
      gap:5mm; margin:0 0 3mm; padding:0 3mm 3mm; border-bottom:1pt solid #12665d; color:#133d40;
      font-size:9pt; text-align:center; overflow-wrap:anywhere; break-inside:avoid; }
    .insights-masthead strong, .insights-masthead span { display:block; }
    .insights-masthead img { display:block; width:auto; max-width:24mm; max-height:15mm; margin:auto; }
    .insights-masthead ~ h1 { text-align:center; margin-bottom:2mm; }
    .insights-masthead ~ p { text-align:center; }
    .insights-print-table :is(th, td) { vertical-align:middle; }
    .insights-print-table :is(th, td):nth-child(n+2) { text-align:center; }
    .insights-print-table th:first-child { width:15%; }
    .insights-print-table th:nth-child(2) { width:15%; }
    .insights-print-table th:last-child { width:10%; }
    .insights-print-table tbody td:first-child { font-weight:600; }
    @media print { .insights-print-table thead th { white-space:normal; } }
  `;
  const performancePrintStyles = `
    .admin-performance-table { table-layout:auto; }
    .admin-performance-table :is(th, td) { vertical-align:middle; }
    .admin-performance-table :is(td, thead th:not(:first-child)) { text-align:center; }
    .admin-performance-table thead th:first-child { width:18%; }
    .admin-performance-table thead th:nth-child(2) { width:25%; }
    .admin-performance-table thead th:nth-child(3) { width:21%; }
    .admin-performance-table tbody:nth-of-type(odd) :is(th, td) { background:#eaf4f0; print-color-adjust:exact; }
    .admin-performance-table tbody:nth-of-type(even) :is(th, td) { background:#f5f7fb; print-color-adjust:exact; }
    .admin-performance-table tbody + tbody tr:first-child > * { border-top:1pt solid #aac5be; }
    @media print { .admin-performance-table thead th { white-space:normal; } }
    .admin-performance-table .performance-single-line { white-space:nowrap; overflow-wrap:normal; }
  `;
  const dialogs = new Map();
  function create(type) {
    const panel = ui.panel(titles[type]);
    const isPerformance = type === 'performance';
    const filters = ui.element('div', null, { class: 'admin-form' });
    const search = ui.field(filters, 'بحث بالمعلم أو المادة', 'input', { type: 'search' });
    let week, metric;
    let settings, administration, schoolName, year, term, date, logo;
    let activeSchool = '';
    if (isPerformance) {
      week = ui.field(filters, 'الأسبوع المراد قياس التحضير فيه', 'input', { type: 'date', required: '' });
      const today = school.localDate();
      week.value = school.shiftDate(today, -school.weekday(today));
      week.max = today;
    } else {
      metric = ui.field(filters, 'مجموعة المؤشرات', 'select');
      for (const [index, [name]] of groups.entries()) metric.append(ui.element('option', name, { value: index }));
      settings = ui.element('fieldset', null, { class: 'admin-insights-settings' });
      const fields = ui.element('div', null, { class: 'admin-form' });
      administration = ui.field(fields, 'إدارة التعليم', 'input', { maxlength: 150 });
      schoolName = ui.field(fields, 'اسم المدرسة', 'input', { maxlength: 150 });
      year = ui.field(fields, 'العام الدراسي', 'input', { maxlength: 40 });
      term = ui.field(fields, 'الفصل الدراسي', 'input', { maxlength: 50 });
      date = ui.field(fields, 'تاريخ التقرير', 'input', { type: 'date', readonly: '' });
      logo = ui.field(fields, 'إضافة شعار وزارة التعليم', 'input', { type: 'checkbox' });
      settings.append(ui.element('legend', 'ترويسة التقرير'), fields);
    }
    panel.controls.before(filters);
    if (settings) panel.controls.before(settings);
    let data;
    let visible = [];
    let teacherGroups = [];
    let columns = [];
    let note = '';

    function setReportContext(id, incoming) {
      if (!settings) return;
      if (activeSchool !== id) {
        activeSchool = id;
        for (const field of [administration, schoolName, year, term]) field.value = '';
        data = undefined;
        visible = [];
        panel.results.replaceChildren();
        panel.status.textContent = '';
      }
      if (id) {
        schoolName.value ||= school.currentSchoolName(id) || incoming?.schoolName || '';
        administration.value ||= educationAdministration(document) || incoming?.administration || '';
      }
      date.value = school.localDate();
    }

    function reportTable() {
      const table = ui.table(columns, visible);
      if (!isPerformance) {
        table.classList.add('admin-insights-table');
        return table;
      }
      table.classList.add('admin-performance-table');
      const headings = table.tHead.rows[0].cells;
      headings[1].classList.add('performance-single-line');
      headings[2].classList.add('performance-single-line');
      const source = table.tBodies[0];
      for (const group of teacherGroups) {
        const body = table.createTBody();
        const count = group.length;
        for (let index = 0; index < count; index++) {
          const row = source.rows[0];
          const name = row.cells[0];
          row.cells[1].classList.add('performance-single-line');
          const prep = row.cells[2];
          if (index === 0) {
            name.replaceWith(ui.element('th', name.textContent, { scope: 'rowgroup', rowspan: count }));
            prep.classList.add('performance-single-line');
            prep.rowSpan = count;
          } else {
            name.remove();
            prep.remove();
          }
          body.append(row);
        }
      }
      source.remove();
      return table;
    }

    function printCumulative() {
      date.value = school.localDate();
      const table = reportTable();
      table.classList.add('insights-print-table');
      const fields = {
        administration: clean(administration.value), school: clean(schoolName.value),
        year: clean(year.value), term: clean(term.value), date: date.value, logo: logo.checked,
      };
      const group = groups[Number(metric.value)][0];
      ui.pdf(titles[type], table, group + ' · ' + note, printStyles, content => {
        const doc = content.ownerDocument;
        const masthead = doc.createElement('section');
        masthead.className = 'insights-masthead';
        const identity = doc.createElement('div');
        const brand = doc.createElement('div');
        const period = doc.createElement('div');
        function line(parent, text, tag = 'span') {
          const node = doc.createElement(tag);
          node.textContent = text;
          parent.append(node);
          return node;
        }
        if (fields.administration) line(identity, fields.administration);
        if (fields.school) line(identity, fields.school, 'strong');
        const dateLine = line(period, 'تاريخ التقرير ');
        line(dateLine, fields.date, 'bdi').dir = 'ltr';
        if (fields.term) line(period, 'الفصل الدراسي ' + fields.term);
        if (fields.year) line(period, 'العام الدراسي ' + fields.year);
        masthead.append(identity, brand, period);
        doc.querySelector('h1').before(masthead);
        if (!fields.logo) return;
        const image = doc.createElement('img');
        image.alt = 'شعار وزارة التعليم';
        image.src = chrome.runtime.getURL('icons/ministry-of-education.png');
        brand.append(image);
        return image.decode().catch(() => {
          image.remove();
          panel.status.textContent = 'تعذّر عرض شعار وزارة التعليم في معاينة الطباعة.';
        });
      });
    }

    function render() {
      if (!data) return;
      const query = key(search.value);
      const matches = row => key(row.slice(0, 2).join(' ')).includes(query);
      if (isPerformance) {
        columns = ['المعلم', 'المقرر', 'التحضير الأسبوعي للمعلم', ...performanceFields, 'حالة الإحصاءات التراكمية'];
        teacherGroups = data.records.map(row => {
          const prep = preparation(data.prep.byId.get(row.id.toLowerCase()));
          const courses = row.courses?.length ? row.courses : [null];
          return courses.map(course => [row.name, course ? courseName(course.name) : '—', prep,
            ...performanceFields.map(label => course?.data[label] ?? null),
            row.error ? 'تعذّرت القراءة' : course ? 'مقروءة' : 'بلا مقررات']).filter(matches);
        }).filter(group => group.length);
        visible = teacherGroups.flat();
      } else {
        const selected = groups[Number(metric.value)][1].map(([title]) => title);
        columns = ['المعلم', 'المقرر', ...selected, 'القراءة'];
        visible = data.records.flatMap(row => row.courses?.length
          ? row.courses.map(course => [row.name, courseName(course.name), ...selected.map(label => course.data[label]), 'مقروء'])
          : [[row.name, '—', ...selected.map(() => null), row.error ? 'تعذّرت القراءة' : 'بلا مقررات']]).filter(matches);
      }
      panel.results.replaceChildren(visible.length ? reportTable() : ui.element('p', 'لا توجد نتائج مطابقة.'));
    }
    search.addEventListener('input', render);
    metric?.addEventListener('change', render);
    const load = ui.button('قراءة التقرير', () => {
      if (week && !week.reportValidity()) return;
      panel.run(async (signal, update) => {
        const id = ui.schoolScope();
        const incoming = await readAll(id, signal, update, !isPerformance);
        let caption = incoming.period || 'الفصل الدراسي الحالي';
        if (week) {
          const start = school.shiftDate(week.value, -school.weekday(week.value));
          incoming.prep = await readPreparation(start, signal, update);
          const { days, holiday, calendarUnverified } = incoming.prep;
          caption += ` · أسبوع التحضير ${days[0]} إلى ${days.at(-1)} · الإسناد والتصحيح للفصل الدراسي`;
          if (holiday) caption += ' · لا أيام دراسية في الأسبوع المحدد';
          if (calendarUnverified) caption += ' · تعذّر مطابقة الأسبوع مع التقويم الدراسي';
        }
        signal.throwIfAborted();
        if (!same(id, ui.schoolScope())) throw Error('تغيّرت المدرسة أثناء القراءة.');
        setReportContext(id, incoming);
        data = incoming;
        const failed = data.records.filter(row => row.error).length;
        note = `${caption} · ${data.records.length} معلّمًا` + (failed ? ` · تعذّرت قراءة ${failed}` : '');
        update(note);
        render();
      });
    }, true);
    const pdf = ui.button('تقرير PDF', () => {
      if (!visible.length) { panel.status.textContent = 'اقرأ التقرير أولًا.'; return; }
      try {
        if (isPerformance) ui.pdf(titles[type], reportTable(), note, performancePrintStyles);
        else printCumulative();
      }
      catch (error) { panel.status.textContent = error.message; }
    });
    const csv = ui.button('تنزيل Excel ‎(CSV)', () => {
      if (visible.length) ui.downloadCsv(titles[type], columns, visible);
      else panel.status.textContent = 'اقرأ التقرير أولًا.';
    });
    panel.controls.prepend(load, pdf, csv);
    return () => {
      if (settings) setReportContext(school.selectedSchoolId());
      panel.open();
    };
  }

  return type => {
    if (!dialogs.has(type)) dialogs.set(type, create(type));
    dialogs.get(type)();
  };

};
