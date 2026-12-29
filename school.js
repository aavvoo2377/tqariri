globalThis.TaqareeriSchool = (() => {
  const schoolAccessMessage = 'قد يكون لاتملك صلاحية لنفيذ المهام هذه أو لم تسجل الدخول من حساب المدير أو من يملك صلاحية';
  const rosterPath = '/SchoolManagment/Teachers';
  const timetablePath = /^\/(?:schoolmanagment\/lessons\/timetable|timestructure\/timetable\/index)(?:\/|$)/i;
  const rosterRoute = /^\/schoolmanagment\/teachers\/?$/i;
  const rosterBatchSize = 4;
  const rosterCacheMs = 60000;
  const lessonRoute = /^\/teacher\/lessons\/.+/i;
  const weekdays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];
  const ordinals = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة'];
  const noSchedule = 'لايوجد جدول';
  const scheduleQueueSize = 5;
  const calendarControls = 'button, a, [role="button"], input[type="button"], [onclick]';
  const typeAttributes = ['data-lesson-type', 'data-lecture-type', 'data-preparation-type', 'data-delivery-mode',
    'title', 'aria-label', 'data-original-title', 'data-bs-original-title', 'data-content', 'data-bs-content'];
  const classroomAttributes = ['data-classroom', 'data-classroom-name', 'data-section-name'];
  const classroomIdAttributes = ['data-classroom-id', 'data-section-id'];
  const meetingActions = 'a[href], button, [role="button"]';
  const meetingLabelAttributes = [...typeAttributes, 'alt'];
  const factSelector = [
    ...[...typeAttributes, ...classroomAttributes, ...classroomIdAttributes].map(attribute => `[${attribute}]`),
    meetingActions, 'img[alt]', 'img[src*="teams" i]', 'svg use[href*="teams" i]',
    'svg use[xlink\\:href*="teams" i]', '[class*="teams" i]', '[data-icon*="teams" i]',
  ].join(',');
  const periodSelector = '[data-period], [data-period-number], [data-lesson-period]';
  const weekBars = new WeakMap();
  const weekBarScans = new WeakMap();
  const calendarStates = new WeakMap();
  const confirmedCalendarDates = new WeakMap();
  let rosterCache = null;

  function normalize(text) {
    return (text ?? '').normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي')
      .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
      .replace(/\s+/g, ' ').trim();
  }

  function localDate() {
    const fields = new Intl.DateTimeFormat('en', {
      timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());
    const values = Object.fromEntries(fields.map(field => [field.type, field.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }

  function weekday(date) {
    return new Date(date + 'T00:00:00Z').getUTCDay();
  }

  function shiftDate(date, days) {
    const value = new Date(date + 'T00:00:00Z');
    value.setUTCDate(value.getUTCDate() + days);
    return value.toISOString().slice(0, 10);
  }

  function sameOriginUrl(raw, base, route) {
    if (!raw) return null;
    try {
      const url = new URL(raw, base);
      if (url.origin === location.origin && !url.username && !url.password && route.test(url.pathname)) {
        url.hash = '';
        return url;
      }
    } catch {
      return null;
    }
    return null;
  }

  function linkUrl(element, base, route) {
    for (const attribute of ['href', 'data-href', 'data-url']) {
      const url = sameOriginUrl(element.getAttribute(attribute), base, route);
      if (url) return url;
    }
    const handler = element.getAttribute('onclick') ?? '';
    for (const [, value] of handler.matchAll(/['"]([^'"]+)['"]/g)) {
      const url = sameOriginUrl(value, base, route);
      if (url) return url;
    }
    return null;
  }

  function schoolId(url) {
    return [...url.searchParams].find(([name]) => name.toLowerCase() === 'schoolid')?.[1] ?? '';
  }

  function selectedSchoolId() {
    const page = new URL(location.href);
    const id = schoolId(page) || page.pathname.match(/^\/SchoolManagment\/Actions\/Index\/([\w%-]+)\/?$/i)?.[1]
      || schoolId(rosterStart());
    return /^[\w%+/=.-]{1,256}$/.test(id) ? id : '';
  }

  function schoolName(doc, selectedId) {
    const clean = value => {
      const name = String(value ?? '').replace(/^(?:اسم\s+)?المدرس[ةه]\s*[:：]\s*/, '').replace(/\s+/g, ' ').trim();
      return name.length >= 4 && name.length <= 150 && /\p{Script=Arabic}/u.test(name)
        && !/^(?:المدرس[ةه]|مدرستي|منص[ةه] مدرستي|كل المدارس|جميع المدارس|اختر.*|حدد.*|غير متاح)$/i.test(normalize(name)) ? name : '';
    };
    const chosen = [...doc.querySelectorAll('select[name="SchoolId" i], select[id="SchoolId" i]')]
      .flatMap(select => [...select.options].filter(option => selectedId ? option.value === selectedId : option.selected && option.value));
    const options = new Set(chosen.map(option => clean(option.textContent)).filter(Boolean));
    if (options.size === 1) return [...options][0];

    const explicit = new Set([...doc.querySelectorAll('[data-school-name], [data-schoolname], #SchoolName, [name="SchoolName" i], .school-name, .schoolName')]
      .filter(node => {
        const owner = node.closest('[data-school-id], [data-schoolid]');
        return !owner || !selectedId || (owner.getAttribute('data-school-id') ?? owner.getAttribute('data-schoolid')) === selectedId;
      })
      .map(node => clean(node.getAttribute('data-school-name') ?? node.getAttribute('data-schoolname') ?? node.value ?? node.textContent)).filter(Boolean));
    if (explicit.size) return explicit.size === 1 ? [...explicit][0] : '';

    const headings = [...doc.querySelectorAll('header h1, header h2, header h3, main h1, main h2, .page-title, .navbar-brand, dl dt, label')];
    const names = new Set(headings.flatMap(node => {
      const text = node.textContent.trim();
      if (/^(?:اسم\s+)?المدرس[ةه]\s*[:：]?\s*$/.test(text)) return [clean(node.control?.value ?? node.nextElementSibling?.textContent)];
      if (/^(?:اسم\s+)?المدرس[ةه]\s*[:：]/.test(text)) return [clean(text)];
      const normalized = normalize(text);
      if (node.matches('header :is(h1,h2,h3), .navbar-brand, .page-title')
          && !/^(?:ادارة|قائمة|بيانات|اعدادات)\s/.test(normalized)
          && (/^(?:مدرسة|متوسطة|ابتدائية|ثانوية)\s+.{4,}$/.test(normalized)
            || /^.{4,}\s(?:المتوسطة|الابتدائية|الثانوية)(?:\s+ب\S.*)?$/.test(normalized))) return [clean(text)];
      return [];
    }).filter(Boolean));
    return names.size === 1 ? [...names][0] : '';
  }

  function rosterStart() {
    const page = new URL(location.href);
    const selectedSchool = schoolId(page);
    if (rosterRoute.test(page.pathname)) {
      for (const key of page.searchParams.keys()) {
        if (key.toLowerCase() === 'page') {
          page.searchParams.set(key, '1');
          break;
        }
      }
      return page;
    }
    const candidates = [...document.querySelectorAll('a[href]')]
      .map(link => linkUrl(link, page, rosterRoute)).filter(Boolean);
    const explicit = new Set(candidates.map(schoolId).filter(Boolean));
    if (!selectedSchool && explicit.size > 1) {
      throw new Error('افتح إدارة المعلمين للمدرسة المطلوبة، ثم أعد جلب التقرير.');
    }
    const match = candidates.find(url => selectedSchool && schoolId(url) === selectedSchool)
      ?? candidates.find(url => !selectedSchool && schoolId(url))
      ?? candidates.find(url => !schoolId(url))
      ?? new URL(rosterPath, page);
    if (selectedSchool && !schoolId(match)) match.searchParams.set('SchoolId', selectedSchool);
    return match;
  }

  function teacherName(control) {
    const row = control.closest('tr, .card, .box, [data-teacher-name]');
    if (!row) return '';
    const header = row.closest('table')?.tHead?.rows[0];
    const nameIndex = header ? [...header.cells].findIndex(cell => /^(اسم المعلم|اسم الموظف|الاسم)$/.test(normalize(cell.textContent))) : -1;
    const candidates = [
      row.getAttribute('data-teacher-name'),
      row.querySelector('[data-teacher-name]')?.getAttribute('data-teacher-name'),
      nameIndex >= 0 ? row.cells?.[nameIndex]?.textContent : null,
      ...[...row.querySelectorAll('td, .card-title, h3, h4, h5, strong')].map(cell => cell.textContent),
    ];
    return candidates.map(name => name?.trim().replace(/\s+/g, ' ') ?? '').find(name => {
      const text = normalize(name);
      return /^[\p{Script=Arabic}\p{L} ]+$/u.test(text) && text.split(' ').length >= 2
        && !/جدول|حصص|ادارة|تقرير|بيانات|اضافة|تعديل|مشاهدة|عرض|التخصص|المرحلة|المدرسة|المادة/.test(text);
    }) ?? '';
  }

  function parseRoster(doc, url) {
    const teachers = new Map();
    let missingNames = 0;
    for (const control of doc.querySelectorAll('a[href], [data-url], [data-href], [onclick]')) {
      const link = linkUrl(control, url, timetablePath);
      if (!link || !(link.search || link.pathname.replace(timetablePath, '').trim()) || teachers.has(link.href)) continue;
      const name = teacherName(control);
      if (name) teachers.set(link.href, { name, href: link.href, schoolId: schoolId(url) });
      else missingNames += 1;
    }
    const pager = doc.querySelectorAll('.pagination, .pager, [aria-label*="صفحات"]');
    const pages = new Map();
    let unresolvedPages = false;
    for (const nav of pager) {
      for (const link of nav.querySelectorAll('a, button')) {
        const label = normalize(link.textContent);
        if (link.matches('.active *, .disabled *, [aria-current="page"], [disabled], [aria-disabled="true"]')) continue;
        const next = linkUrl(link, url, rosterRoute);
        if (!next && /^\d+$|التالي/.test(label)) unresolvedPages = true;
        if (!next) continue;
        const currentSchool = schoolId(url);
        if (currentSchool && !schoolId(next)) next.searchParams.set('SchoolId', currentSchool);
        if (schoolId(next) !== currentSchool) continue;
        pages.set(next.href, next);
      }
    }
    return { teachers, pages, incomplete: unresolvedPages || missingNames > 0 };
  }

  async function fetchRosterPage(url, signal, temporary) {
    const response = await fetch(url.href, { signal, credentials: 'same-origin', cache: temporary ? 'no-store' : 'default' });
    const actual = sameOriginUrl(response.url, url, rosterRoute);
    if (!response.ok || !actual || (schoolId(url) && schoolId(actual) !== schoolId(url))) {
      throw new Error(schoolAccessMessage);
    }
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    return { ...parseRoster(doc, actual), schoolName: schoolName(doc, schoolId(actual)) };
  }

  async function loadTeachers(signal, { refresh = false, temporary = false } = {}) {
    signal.throwIfAborted();
    const start = rosterStart();
    const key = schoolId(start) ? start.href : '';
    if (!temporary && key && !refresh && rosterCache?.key === key && performance.now() < rosterCache.expires) {
      return { ...rosterCache.roster, cached: true };
    }
    if (!temporary && (refresh || rosterCache?.key !== key)) rosterCache = null;

    const remaining = new Map([[start.href, start]]);
    const visited = new Set();
    const teachers = new Map();
    let incomplete = false;
    let name = schoolName(document, schoolId(start));
    while (remaining.size && visited.size < 100) {
      const batch = [...remaining.values()].slice(0, Math.min(rosterBatchSize, 100 - visited.size));
      for (const page of batch) {
        remaining.delete(page.href);
        visited.add(page.href);
      }
      const pages = await Promise.allSettled(batch.map(page => fetchRosterPage(page, signal, temporary)));
      signal.throwIfAborted();
      for (const page of pages) {
        if (page.status === 'rejected') {
          if (!teachers.size && visited.size === 1) throw page.reason;
          incomplete = true;
          continue;
        }
        const result = page.value;
        name ||= result.schoolName;
        result.teachers.forEach((teacher, key) => teachers.set(key, teacher));
        result.pages.forEach((page, key) => { if (!visited.has(key)) remaining.set(key, page); });
        incomplete ||= result.incomplete;
      }
    }
    if (!teachers.size) {
      throw new Error('تعذّرت قراءة أسماء المعلمين وروابط جداولهم. افتح «إدارة المعلمين» في مدرستي ثم أعد المحاولة.');
    }
    const roster = { teachers: [...teachers.values()], incomplete: incomplete || remaining.size > 0, schoolName: name };
    if (!temporary && key && !roster.incomplete) rosterCache = { key, roster, expires: performance.now() + rosterCacheMs };
    return roster;
  }

  function calendarDate(text, observedDate = '') {
    const source = normalize(text).replace(/[\u200e\u200f\u061c]/g, '');
    const iso = source.match(/\b(20\d\d)[/-](\d{1,2})[/-](\d{1,2})(?=T\d|\b)/);
    if (iso) return validCalendarDate(iso[1], iso[2], iso[3]);
    const numeric = source.match(/\b(\d{1,2})([/.-])(\d{1,2})\2(20\d\d)\b(\s*,?\s*\d{1,2}:\d{2})?/);
    if (numeric) {
      const [, first, separator, second, year, time] = numeric;
      const monthFirst = Number(second) > 12 || (Number(first) <= 12 && separator === '/'
        && (Boolean(time) || (observedDate && observedDate === validCalendarDate(year, first, second))));
      return validCalendarDate(year, monthFirst ? first : second, monthFirst ? second : first);
    }
    const months = ['يناير', 'فبراير', 'مارس', 'ابريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس', 'سبتمبر', 'اكتوبر', 'نوفمبر', 'ديسمبر'];
    const written = normalize(text).match(new RegExp(`(?:^| )(\\d{1,2}) (${months.join('|')}) (20\\d\\d)\\b`));
    if (written) return `${written[3]}-${String(months.indexOf(written[2]) + 1).padStart(2, '0')}-${written[1].padStart(2, '0')}`;
    return '';
  }

  function validCalendarDate(year, month, day) {
    const value = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    const parsed = new Date(value + 'T00:00:00Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : '';
  }

  function nodeCalendarDate(node, observedDate = '') {
    for (const attribute of ['data-selected-date', 'data-date', 'data-day-date', 'datetime', 'aria-label', 'title']) {
      const value = calendarDate(node.getAttribute(attribute), observedDate);
      if (value) return value;
    }
    return calendarDate(node.innerText ?? node.textContent, observedDate);
  }

  function visibleCalendarControl(node) {
    return node.getClientRects().length > 0 && !node.matches(':disabled, [aria-disabled="true"]');
  }

  function nativeWeekBar(doc) {
    const cached = weekBars.get(doc);
    if (cached?.dateNode.isConnected && [...cached.controls].every(control => control.isConnected)
        && nodeCalendarDate(cached.dateNode)) {
      return cached;
    }
    const now = performance.now();
    if (now - (weekBarScans.get(doc) ?? -Infinity) < 750) return null;
    weekBarScans.set(doc, now);
    const nodes = doc.querySelectorAll('time, label, span, strong, b, h2, h3, h4, h5, h6, p, div');
    for (const dateNode of nodes) {
      if (dateNode.childElementCount > 4) continue;
      const text = dateNode.textContent.trim();
      if (!/20\d\d|٢٠[٠-٩]{2}/.test(text) || text.length > 105 || !nodeCalendarDate(dateNode)) continue;
      const dateBounds = dateNode.getBoundingClientRect();
      if (!dateBounds.width || !dateBounds.height) continue;
      for (let box = dateNode.parentElement, level = 0; box && level < 3; box = box.parentElement, level += 1) {
        const candidates = [...box.querySelectorAll(calendarControls)];
        if (candidates.length < 2 || candidates.length > 10) continue;
        const arrows = candidates.filter(node => {
          if (node.contains(dateNode) || !node.getClientRects().length) return false;
          const label = normalize(node.innerText || node.value);
          const icon = node.matches('svg, i, [class*="arrow"], [class*="chevron"]') || node.querySelector('svg, i, [class*="arrow"], [class*="chevron"]');
          return Boolean(icon || /^[‹›»«←→❮❯<>]$/.test(label)) && (!label || /^[‹›»«←→❮❯<>]$/.test(label));
        }).map(node => ({ node, bounds: node.getBoundingClientRect() }));
        const center = dateBounds.top + dateBounds.height / 2;
        const aligned = arrows.filter(({ bounds }) => Math.abs(bounds.top + bounds.height / 2 - center) < 24);
        const left = aligned.filter(({ bounds }) => bounds.right <= dateBounds.left + 4)
          .sort((a, b) => b.bounds.right - a.bounds.right)[0];
        const right = aligned.filter(({ bounds }) => bounds.left >= dateBounds.right - 4)
          .sort((a, b) => a.bounds.left - b.bounds.left)[0];
        if (left && right && left.node !== right.node) {
          const bar = { dateNode, previous: left.node, next: right.node, controls: [left.node, right.node] };
          weekBars.set(doc, bar);
          return bar;
        }
      }
    }
    return null;
  }

  function periodNumber(text) {
    const match = normalize(text).match(/^(?:الحصه|حصه|الحصة|حصة)\s*[:：-]?\s*(?:رقم\s*)?([1-8](?!\d)|[\p{L}]+)/u);
    if (!match) return 0;
    return Number(match[1]) || ordinals.map(normalize).indexOf(match[1]) + 1;
  }

  function breakLabel(text) {
    return /^(?:ال)?(?:فسحة|فسحه|استراحة|استراحه|راحة|راحه)(?:\s+(?:مدرسية|مدرسيه))?$/.test(normalize(text).replace(/^حصة\s+/, ''));
  }

  function breakPeriod(day, index, period = day.periods?.[index]) {
    return Boolean(day.breakSlots?.includes(index + 1) || breakLabel(period?.subject)
      || breakLabel(period?.calendarSubject) || breakLabel(period?.classroom));
  }

  function unavailableOn(text, date) {
    if (!text || !text.includes('متوفر')) return false;
    const value = normalize(text).replace(/[\u200e\u200f\u061c]/g, '');
    const range = /تم تحديد المعلم غير متوفر من (\d{1,4})\s*[/-]\s*(\d{1,2})\s*[/-]\s*(\d{1,4})\s*(?:هـ?\s*)?الي (\d{1,4})\s*[/-]\s*(\d{1,2})\s*[/-]\s*(\d{1,4})(?!\d)/g;
    function number(a, m, b) {
      const [year, day] = a.length === 4 ? [+a, +b] : [+b, +a];
      return +m >= 1 && +m <= 12 && day >= 1 && day <= 31 ? year * 10000 + Number(m) * 100 + day : 0;
    }
    for (const [,a,b,c,x,y,z] of value.matchAll(range)) {
      const first = number(a,b,c), last = number(x,y,z);
      if (!first || !last || last < first || Math.floor(first/1000000) !== Math.floor(last/1000000)) continue;
      let target = Number(date.replaceAll('-', ''));
      if (first >= 14000000 && first < 15000000) {
        const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
          year:'numeric', month:'numeric', day:'numeric', timeZone:'UTC'
        }).formatToParts(new Date(date+'T12:00Z'));
        target = number(...['year','month','day'].map(k => parts.find(p => p.type === k).value));
      }
      if (first <= target && target <= last) return true;
    }
    return false;
  }

  function explicitEmptyDay(line) {
    const text = normalize(line);
    return /^لا\s*(?:يوجد|توجد)\s+(?:اي\s+)?(?:حصص(?: دراسية)?|دروس|جدول(?: حصص| دراسي)?)(?:\s+(?:مسندة|مجدولة|للمعلم|لهذا اليوم|في هذا اليوم|لهذا التاريخ|في هذا التاريخ|اليوم))*\s*[.!؟]?$/.test(text)
      || /^(?:لم (?:يتم اسناد|تسند)|لا يوجد اسناد) (?:اي )?حصص(?: دراسية)?(?: للمعلم)?(?: (?:لهذا اليوم|في هذا اليوم|لهذا التاريخ|في هذا التاريخ))?\s*[.!؟]?$/.test(text)
      || /^لا توجد لدى المعلم حصص مسندة(?: (?:لهذا اليوم|في هذا اليوم))?\s*[.!؟]?$/.test(text)
      || /^لا يوجد درس معد او مسند للمعلم في هذا اليوم(?:\s*[:：]\s*تواصل مع مدير المدرسة)?\s*[.!؟]?$/.test(text);
  }

  function explicitEmptyWeek(lines) {
    const clean = lines.map(normalize);
    return clean.some((line, index) => /^(?:لا توجد حصص(?: دراسية)?(?: مسندة)?|لم يتم اسناد حصص(?: دراسية)?)(?: للمعلم)? (?:لهذا الاسبوع|في هذا الاسبوع)\s*[.!؟]?$/.test(line)
      || /^مجموع عدد حصص المعلم في الاسبوع\s*[:：]?\s*0$/.test(line)
      || (/^مجموع عدد حصص المعلم في الاسبوع\s*[:：]?$/.test(line) && clean[index + 1] === '0'));
  }

  function declaredPeriod(element) {
    const { period, periodNumber: number, lessonPeriod } = element.dataset ?? {};
    const slot = Number(period ?? number ?? lessonPeriod);
    return Number.isInteger(slot) && slot >= 1 && slot <= ordinals.length ? slot : 0;
  }

  function preparationType(text) {
    const label = normalize((text ?? '').replace(/<[^>]*>|&nbsp;|&#160;|&#xa0;|[\u2010-\u2015-]/gi, ' ')
      .replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')).toLowerCase();
    const asynchronous = /(?:^|[^\p{L}])(?:(?:ال)?غير\s+(?:ال)?(?:متزامن|تزامني)(?:ة)?|لا\s*(?:متزامن|تزامني)(?:ة)?|(?:non|not)\s+synchronous|asynchronous)(?=$|[^\p{L}])/gu;
    const withoutAsync = label.replace(asynchronous, ' ');
    const sync = /(?:^|[^\p{L}])(?:(?:ال)?(?:متزامن|تزامني)(?:ة)?|synchronous)(?=$|[^\p{L}])/u.test(withoutAsync);
    const async = withoutAsync !== label;
    if (sync && async) return '';
    return sync ? 'sync' : async ? 'async' : '';
  }

  function meetingLabel(text) {
    return !!text && /(?:^|[^\p{L}])(?:تيمز|teams|رابط (?:جديد|الاجتماع|الحصة|الدرس المباشر)|(?:الانضمام|الدخول) (?:الي |ل)?(?:الاجتماع|الحصة المباشرة))(?=$|[^\p{L}])/iu.test(normalize(text));
  }

  function meetingControl(element) {
    if (meetingLabelAttributes.some(attribute => meetingLabel(element.getAttribute(attribute)))) return true;
    if (element.matches(meetingActions) && meetingLabel(element.innerText ?? element.textContent)) return true;
    const iconAttributes = ['class', 'data-icon'];
    if (element.matches('img')) iconAttributes.push('src');
    if (element.matches('use')) iconAttributes.push('href', 'xlink:href');
    if (iconAttributes.some(attribute => /(?:^|[\s#/_-])teams(?=$|[.\s/_-])/i.test(element.getAttribute(attribute) ?? ''))) return true;
    return element.matches('a[href]') && /^(?:https:)?\/\/teams\.(?:microsoft\.com|live\.com)\/(?:l\/meetup-join|meet)(?:[/?#]|$)/i.test(element.getAttribute('href').trim());
  }

  function classroomValue(value) {
    const text = (value ?? '').trim();
    const label = normalize(text);
    if (!label || /^(?:[—–_:-]+|0|غير محدد|غير متاح|غير مسند(?:ة)?|لم يتم.*|بدون فصل|لا يوجد.*|لا توجد.*|اختر.*|فراغ|null|undefined)$/i.test(label)
        || /^(?:من\s+)?\d{1,2}:\d{2}/.test(label)) return '';
    return text.slice(0, 70);
  }

  function classroomFromLines(lines) {
    for (const line of lines) {
      const explicit = line.match(/^(?:الصف|الفصل|الشعبة)(?:\s+المسندة?)?\s*[:：]\s*(.*)$/);
      const classroom = explicit ? classroomValue(explicit[1]) : '';
      if (classroom) return classroom;
      if (/^(?:الصف\s+)?(?:ال)?(?:اول|ثاني|ثالث|رابع|خامس|سادس)\s+(?:(?:[م ث ب]\s*[/(-]?\s*\d)|(?:متوسط|ابتدائي|ثانوي)\s*[/(-]?\s*\d)/.test(normalize(line))) {
        return classroomValue(line);
      }
      const shortClassroom = line.replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
      if (/^(?:ال)?(?:اولي?|ثاني|ثالث)\s*\/\s*(?:(?:ال)?(?:اول|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع|عاشر)|\d{1,2})$/.test(normalize(shortClassroom))) {
        return classroomValue(shortClassroom);
      }
    }
    return '';
  }

  function periodFacts(doc) {
    const facts = Array.from({ length: ordinals.length }, () => ({ types: new Set(), classrooms: new Set(), assigned: false, meeting: false }));
    for (const element of doc.querySelectorAll(factSelector)) {
      const detected = typeAttributes.flatMap(attribute => {
        const value = element.getAttribute(attribute);
        if (!value) return [];
        const key = value.trim().toLowerCase();
        const type = attribute.startsWith('data-') && (key === 'async' || key === 'sync') ? key : preparationType(value);
        return type ? [type] : [];
      });
      const classrooms = classroomAttributes.map(attribute => classroomValue(element.getAttribute(attribute))).filter(Boolean);
      const assigned = classroomIdAttributes.some(attribute => {
        const id = element.getAttribute(attribute)?.trim() ?? '';
        return /^(?:[1-9]\d*|[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i.test(id) && !/^0{8}(?:-0{4}){3}-0{12}$/.test(id);
      });
      const meeting = meetingControl(element);
      if ((!detected.length && !classrooms.length && !assigned && !meeting) || element.closest('[hidden], .d-none')
          || (doc.defaultView && !element.getClientRects().length)) continue;
      for (let box = element; box && box !== doc.body; box = box.parentElement) {
        if (!box.matches(`article, tr, td, li, div, section, .card, .box, [class*="lesson"], [class*="lecture"], ${periodSelector}`)) continue;
        const explicit = declaredPeriod(box);
        const lines = ((doc.defaultView ? box.innerText : null) ?? box.textContent ?? '').split(/\r?\n|\t/);
        const slots = [...new Set(lines.map(periodNumber).filter(Boolean))];
        if (slots.length > 1) break;
        const period = slots[0] ?? explicit;
        if (period >= 1 && period <= facts.length) {
          const fact = facts[period - 1];
          detected.forEach(type => fact.types.add(type));
          classrooms.forEach(classroom => fact.classrooms.add(classroom));
          fact.assigned ||= assigned;
          fact.meeting ||= meeting;
          break;
        }
      }
    }
    return facts.map(({ types, classrooms, assigned, meeting }) => ({
      type: types.size === 1 ? [...types][0] : '',
      classroom: classrooms.size === 1 ? [...classrooms][0] : '',
      assigned: assigned || classrooms.size > 0,
      meeting,
    }));
  }

  function readPeriod(lines, fact) {
    const text = normalize(lines.join(' '));
    const explicitUnprepared = /غير محضر|لم (?:يتم |يجر )?التحضير|قم (?:باعداد|بتحضير)/.test(text);
    const prepared = /تم التحضير|مشاهدة تفاصيل|عرض تفاصيل|تعديل (?:التحضير|اعداد الدرس)|درس محضر/.test(text)
      || lines.some(line => /^(?:حالة (?:التحضير|الدرس)\s*[:：]\s*)?محضر(?:ة)?$/.test(normalize(line)));
    const preparationAction = lines.some(line => /^(?:(?:اعداد|تحضير) الدرس|اختر نوع (?:الدرس|التحضير))$/.test(normalize(line)));
    const type = fact.type || preparationType(text);
    const classroom = classroomFromLines(lines) || fact.classroom;
    if (!classroom && !fact.assigned && (!prepared || explicitUnprepared)) return null;
    let state = 'unprepared';
    if (!explicitUnprepared && (prepared || (!preparationAction && type))) {
      state = (fact.meeting || meetingLabel(text)) ? 'sync' : (type || 'async');
    }
    const attendance = /لم يتم رصد الحضور|لم يرصد الحضور/.test(text) ? false
      : /تم رصد الحضور|تم تسجيل الحضور/.test(text) ? true : null;
    const finish = text.match(/(?:إلى|الى)\s*[:：]?\s*(\d{1,2}:\d{2}(?:\s*[صم])?)/)?.[1];
    const endMinutes = startMinutes(finish);
    return { state, classroom, ...(attendance !== null ? { attendance, endMinutes } : {}) };
  }

  function readStructuredPeriods(doc, periods, facts, starts) {
    let periodCount = 0;
    for (const element of doc.querySelectorAll(periodSelector)) {
      if (element.closest('[hidden], [aria-hidden="true"]') || (doc.defaultView && !element.getClientRects().length)) continue;
      const number = declaredPeriod(element);
      periodCount = Math.max(periodCount, number);
      if (!number || periods[number - 1] || starts.has(number)) continue;
      const lines = ((doc.defaultView ? element.innerText : null) ?? element.textContent ?? '')
        .split(/\r?\n|\t/).map(line => line.trim()).filter(Boolean);
      periods[number - 1] = readPeriod(lines, facts[number - 1]);
    }
    return periodCount;
  }

  function startMinutes(value) {
    const match = normalize(typeof value === 'string' ? value : '').match(/^(?:من\s*[:：]?\s*)?(\d{1,2}):(\d{2})(?::\d{2})?\s*(ص|م|am|pm)?(?=\s|$)/i);
    if (!match) return null;
    const [, hours, minutes, marker] = match;
    const hour = Number(hours);
    const minute = Number(minutes);
    if (hour > 23 || minute > 59 || (marker && (hour < 1 || hour > 12))) return null;
    return (marker ? hour % 12 + (/^(?:م|pm)$/i.test(marker) ? 12 : 0) : hour) * 60 + minute;
  }

  function visibleScheduleCards(lines) {
    const starts = new Map();
    const groups = new Map();
    const sections = [];
    let current = { period: 0, lines: [] };
    for (const line of lines) {
      const period = periodNumber(line);
      if (period) {
        sections.push(current);
        current = { period, lines: [] };
        if (!groups.has(period)) groups.set(period, []);
        groups.get(period).push(current);
      }
      current.lines.push(line);
    }
    sections.push(current);
    for (const [period, group] of groups) {
      const cards = [];
      for (const section of group) {
        const timings = section.lines.flatMap((line, index) => {
          if (!/^من\s*[:：]?\s*\d/i.test(normalize(line))) return [];
          const start = startMinutes(line);
          return start === null ? [] : [{ start, from: Math.max(1, index - 1) }];
        });
        for (const [index, timing] of timings.entries()) {
          cards.push({ section, start: timing.start, from: timing.from, to: timings[index + 1]?.from });
        }
      }
      if (new Set(cards.map(card => card.start)).size < 2) continue;
      const newest = cards.reduce((latest, card) => card.start > latest.start ? card : latest);
      starts.set(period, newest.start);
      newest.section.lines = [newest.section.lines[0], ...newest.section.lines.slice(newest.from, newest.to)];
      for (const section of group) if (section !== newest.section) section.lines = [];
    }
    return { lines: sections.flatMap(section => section.lines), starts };
  }

  function scheduleSnapshot(doc, date, observedDate = '', includeSubjects = false) {
    const shown = doc.defaultView ? doc.body?.innerText ?? '' : doc.body?.textContent ?? '';
    const explicit = [...doc.querySelectorAll('[data-selected-date], [aria-current="date"], [aria-selected="true"][data-date], .active[data-date], .fc-day-selected[data-date]')];
    const announcements = shown.split(/\r?\n/).filter(line => /اليوم المحدد|تاريخ الجدول/.test(normalize(line)));
    const headings = [...doc.querySelectorAll('h1,h2,h3,h4,time')];
    const readDate = node => nodeCalendarDate(node, observedDate);
    const selected = [...new Set([...explicit.map(readDate), ...announcements.map(line => calendarDate(line, observedDate))].filter(Boolean))];
    const bar = selected.length ? null : nativeWeekBar(doc);
    const barDate = bar ? readDate(bar.dateNode) : '';
    const dateSignals = [...new Set(selected.length ? selected : barDate ? [barDate] : headings.map(readDate).filter(Boolean))];
    const shownDate = dateSignals.length === 1 ? dateSignals[0] : '';
    const exactDate = shownDate === date;
    const activeDay = [...doc.querySelectorAll('[aria-selected="true"],[aria-current="date"],.nav .active,.nav-tabs .active,.active')].some(node => normalize(node.innerText) === normalize(weekdays[weekday(date)]));
    const weekDates = [...new Set([...doc.querySelectorAll('button[data-date], a[data-date], [role="tab"][data-date], .fc-col-header-cell[data-date], .fc-day-header[data-date]')]
      .filter(node => node.getClientRects().length).map(readDate).filter(Boolean))];
    const displayedWeek = weekDates.length > 1 && new Set(weekDates.map(weekNumber)).size === 1 ? weekDates[0] : '';
    const targetWeek = weekNumber(date) === weekNumber(displayedWeek || observedDate || localDate());
    const { lines, starts } = visibleScheduleCards(shown.split(/\r?\n|\t/).map(line => line.trim()).filter(Boolean));
    const facts = periodFacts(doc);
    let periods = Array(8).fill(null);
    let current = 0;
    let section = [];
    let recognized = 0;
    let periodCount = 0;
    const breakSlots = new Set();
    const explicitlyUnassigned = new Set();
    const visibleLessons = new Set();
    function finishPeriod() {
      if (!current) return;
      const inlineLabel = section[0].match(/[:：–-]\s*([^:：–-]+)$/u)?.[1];
      if ((breakLabel(inlineLabel) || section.slice(1).some(breakLabel)) && !readPeriod(section, {})) {
        breakSlots.add(current);
        return;
      }
      if (section.some(line => /^لا يوجد درس (?:معد او مسند|مسند) للمعلم في هذا الوقت[.!]?$/.test(normalize(line)))) {
        explicitlyUnassigned.add(current);
        return;
      }
      if (readPeriod(section, {})) visibleLessons.add(current);
      periods[current - 1] ??= readPeriod(section, starts.has(current) ? {} : facts[current - 1]);
    }
    for (const line of lines) {
      const period = periodNumber(line);
      if (period) {
        finishPeriod();
        current = period;
        periodCount = Math.max(periodCount, period);
        section = [line];
        recognized += 1;
      } else if (current) {
        section.push(line);
      }
    }
    finishPeriod();
    periodCount = Math.max(periodCount, readStructuredPeriods(doc, periods, facts, starts));
    if (includeSubjects || /نشاط/.test(shown)
        || doc.querySelector('[data-period-type="activity" i], [data-lesson-type="activity" i], [data-lecture-type="activity" i]')) {
      periods = periodsWithSubjects(doc, periods, lines, includeSubjects, starts);
    }
    for (const period of explicitlyUnassigned) {
      if (!visibleLessons.has(period) && periods[period - 1]?.subject !== 'نشاط') periods[period - 1] = null;
    }
    for (const slot of breakSlots) if (periods[slot - 1]) breakSlots.delete(slot);
    const hasPeriods = periods.some(Boolean);
    const weekWithoutAssignments = !hasPeriods && explicitEmptyWeek(lines)
      && weekNumber(displayedWeek || shownDate || observedDate) === weekNumber(date);
    const dated = exactDate || (targetWeek && activeDay && !dateSignals.length) || weekWithoutAssignments;
    const coveredAbsence = !hasPeriods && unavailableOn(shown, date);
    const empty = !hasPeriods && (coveredAbsence || weekWithoutAssignments || lines.some(explicitEmptyDay)
      || (recognized > 1 && new Set([...explicitlyUnassigned, ...breakSlots]).size === recognized))
      && !(doc.defaultView && [...doc.querySelectorAll('[aria-busy="true"], [role="progressbar"], .spinner-border, .spinner-grow')]
        .some(node => node.getClientRects().length && doc.defaultView.getComputedStyle(node).visibility === 'visible'));
    const selectedDate = selected.length === 1 ? selected[0] : '';
    return { coveredAbsence, dated, exactDate, shownDate, selectedDate, displayedWeek, activeDay, periods, starts, recognized, empty, weekWithoutAssignments,
      periodCount, nativePeriodCount: periodCount, breakSlots: [...breakSlots], signature: JSON.stringify(periods) };
  }

  function scheduleDateInput(doc) {
    const inputs = [...doc.querySelectorAll('input[type="date"]')].filter(visibleCalendarControl);
    return inputs.find(input => /date|day|cal/i.test(input.id + input.name)) ?? (inputs.length === 1 ? inputs[0] : null);
  }

  function chooseScheduleDate(input, date) {
    if (!input || input.value === date) return false;
    return calendarAction(input, () => {
      input.value = date;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  function calendarAction(control, trigger) {
    const id = crypto.randomUUID();
    control.setAttribute('data-taqareeri-calendar-action', id);
    try { trigger(); } finally { control.removeAttribute('data-taqareeri-calendar-action'); }
    return id;
  }

  function showDate(doc, date, exactOnly = false) {
    const dayName = normalize(weekdays[weekday(date)]);
    const controls = [...doc.querySelectorAll(`${calendarControls}, [role="tab"], [data-day-date]`)]
      .filter(visibleCalendarControl);
    const control = controls.find(node => nodeCalendarDate(node) === date
      && (node.matches('[data-date], [data-day-date], [role="tab"]') || normalize(node.innerText).includes(dayName)))
      ?? (exactOnly ? null : controls.find(node => {
        const label = normalize(node.getAttribute('aria-label') || node.innerText).replace(/^يوم /, '');
        return label === dayName || (label.startsWith(dayName + ' ')
          && (calendarDate(label) === date || /^\d{1,2}$/.test(label.slice(dayName.length + 1))));
      }));
    if (!control || !visibleCalendarControl(control)) return false;
    return calendarAction(control, () => control.click());
  }

  function weekNumber(date) {
    return Math.floor((Date.parse(date) / 86400000 + 4) / 7);
  }

  function moveWeek(doc, date, shownDate) {
    const delta = weekNumber(date) - weekNumber(shownDate || localDate());
    if (!delta || Math.abs(delta) > 40) return false;
    const previous = delta < 0;
    const specific = previous ? '.fc-prev-button, #prevWeek, #previousWeek, [data-action="prevWeek"]'
      : '.fc-next-button, #nextWeek, [data-action="nextWeek"]';
    const label = previous ? /^(?:الاسبوع (?:السابق|الماضي)|(?:previous|prev) week)$/i : /^(?:الاسبوع (?:التالي|القادم)|next week)$/i;
    const shortLabel = previous ? /^(?:السابق|previous|prev)$/i : /^(?:التالي|next)$/i;
    const structural = [...doc.querySelectorAll(specific)].find(visibleCalendarControl);
    const named = structural ?? [...doc.querySelectorAll(calendarControls)].find(node => {
      const labels = [node.getAttribute('aria-label'), node.getAttribute('title'), node.getAttribute('data-bs-original-title'), node.value, node.innerText];
      const calendar = node.closest('.fc-toolbar, .fc-header-toolbar, .calendar-toolbar, .week-navigation, [data-calendar]');
      const direction = previous ? /\b(?:prev(?:ious)?Week|goToPreviousWeek|loadPreviousWeek)\b/i : /\b(?:nextWeek|goToNextWeek|loadNextWeek)\b/i;
      return visibleCalendarControl(node) && (direction.test(node.getAttribute('onclick') ?? '')
        || labels.some(text => label.test(normalize(text)) || (calendar && shortLabel.test(normalize(text)))));
    });
    const bar = named ? null : nativeWeekBar(doc);
    const control = named ?? (previous ? bar?.previous : bar?.next);
    if (!control || !visibleCalendarControl(control)) return false;
    return calendarAction(control, () => control.click());
  }

  function waitFor(check, signal, timeout = 10000) {
    return new Promise((resolve, reject) => {
      const expires = performance.now() + timeout;
      let timer;
      function finish(result, error) {
        clearTimeout(timer);
        signal.removeEventListener('abort', abort);
        if (error) reject(error); else resolve(result);
      }
      function abort() { finish(null, signal.reason); }
      function tick() {
        try {
          const result = check();
          if (result) finish(result);
          else if (performance.now() >= expires) finish(null);
          else timer = setTimeout(tick, 240);
        } catch (error) {
          finish(null, error);
        }
      }
      if (signal.aborted) { abort(); return; }
      signal.addEventListener('abort', abort, { once: true });
      tick();
    });
  }

  async function withSchedule(teacher, signal, retry, read, openTimeout = retry ? 18000 : 10000) {
    signal.throwIfAborted();
    const iframe = document.createElement('iframe');
    iframe.className = 'taqareeri-schedule-frame';
    iframe.name = 'taqareeri-schedule-' + crypto.randomUUID();
    iframe.title = 'قراءة جدول المعلم';
    iframe.tabIndex = -1;
    iframe.setAttribute('aria-hidden', 'true');
    function observe(event) {
      const state = event.data;
      if (event.origin !== location.origin || event.source !== iframe.contentWindow || state?.type !== 'taqareeri:native-calendar'
          || !Number.isSafeInteger(state.id)
          || !['pending', 'loaded', 'failed'].includes(state.phase)) return;
      const date = typeof state.date === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(state.date) ? state.date : '';
      const action = typeof state.action === 'string' && /^[\da-f-]{36}$/.test(state.action) ? state.action : '';
      const html = typeof state.html === 'string' && state.html.length <= 1000000 ? state.html : null;
      const selected = typeof state.selected === 'string' && state.selected.length <= 150 ? calendarDate(state.selected, date) : '';
      const table = selected && Array.isArray(state.table) && state.table.length <= 24 ? state.table : null;
      let retained = calendarStates.get(iframe);
      if (!retained) {
        retained = { latest: null, actions: new Map(), dates: new Map() };
        calendarStates.set(iframe, retained);
      }
      const observation = { id: state.id, phase: state.phase, date, action, html, selected, table, selectedDay: state.selectedDay };
      if (state.id >= (retained.latest?.id ?? 0)) retained.latest = observation;
      if (state.phase === 'loaded' && table && state.id >= (retained.dates.get(selected)?.id ?? 0)) {
        retained.dates.set(selected, { id: state.id, selected, table, selectedDay: state.selectedDay });
        if (retained.dates.size > weekdays.length) retained.dates.delete(retained.dates.keys().next().value);
      }
      if (action && state.id >= (retained.actions.get(action)?.id ?? 0)) {
        retained.actions.set(action, observation);
        if (retained.actions.size > 4) retained.actions.delete(retained.actions.keys().next().value);
      }
    }
    window.addEventListener('message', observe);
    iframe.src = teacher.href;
    document.body.append(iframe);
    try {
      const doc = await waitFor(() => {
        const frameDoc = iframe.contentDocument;
        return frameDoc?.body && frameDoc.readyState !== 'loading'
          && sameOriginUrl(frameDoc.URL, teacher.href, timetablePath) ? frameDoc : null;
      }, signal, openTimeout);
      if (!doc) throw new Error('انتهت مهلة فتح الجدول');
      return await read(iframe);
    } finally {
      window.removeEventListener('message', observe);
      iframe.remove();
    }
  }

  function findLessonLinks(doc, base = doc.URL, identifyComponents, starts) {
    const periods = Array.from({ length: 8 }, () => new Set());
    const componentIds = Array.from({ length: 8 }, () => new Map());
    for (const anchor of doc.querySelectorAll(identifyComponents ? 'a[href], [data-href], [data-url], [onclick*="viewlecturedetails" i]' : 'a[href]')) {
      if (doc.defaultView && !anchor.getClientRects().length) continue;
      const action = identifyComponents && anchor.getAttribute('onclick')?.match(/["']([^"']*\/Teacher\/Lessons\/ViewLectureDetails[?][^"']+)["']/i)?.[1];
      const url = linkUrl(anchor, base, lessonRoute) || (action ? sameOriginUrl(action, base, lessonRoute) : null);
      if (!url) continue;
      const label = normalize(anchor.innerText || anchor.getAttribute('aria-label') || anchor.title || anchor.textContent);
      if (!/مشاهدة تفاصيل|عرض تفاصيل/.test(label) && !/viewlecturedetails/i.test(url.pathname)) continue;
      let anchorStart;
      for (let parent = anchor.parentElement; parent && parent !== doc.body; parent = parent.parentElement) {
        const lines = (doc.defaultView ? parent.innerText : parent.textContent).split(/\r?\n|\t/);
        if (starts?.size && anchorStart === undefined) {
          const times = new Set(lines.filter(line => /^من\s*[:：]?\s*\d/.test(normalize(line))).map(startMinutes).filter(time => time !== null));
          if (times.size === 1) anchorStart = times.values().next().value;
        }
        if (!parent.matches(`article, tr, .card, .box, [class*="lesson"], [class*="lecture"], ${periodSelector}`)) continue;
        const declared = declaredPeriod(parent);
        const slots = [...new Set(lines.map(periodNumber).filter(Boolean))];
        const period = slots.length === 1 ? slots[0] : declared;
        if (period >= 1 && period <= periods.length) {
          if (starts?.has(period) && starts.get(period) !== anchorStart) break;
          periods[period - 1].add(url.href);
          if (identifyComponents) {
            const found = identifyComponents(parent, url.href);
            if (Object.keys(found).length) componentIds[period - 1].set(url.href, found);
          }
          break;
        }
      }
    }
    const links = periods.map(links => links.size === 1 ? [...links][0] : null);
    return { links, componentIds: identifyComponents ? links.map((url, index) => componentIds[index].get(url)) : undefined };
  }

  function applyCalendarMetadata(snapshot, table, matchAcrossSlots = false) {
    if (!table?.length) return;
    const links = snapshot.links;
    const ids = snapshot.componentIds;
    const label = (value, maxLength = 160) => typeof value === 'string' && value.length <= maxLength && /\p{L}/u.test(value) ? value.trim() : '';
    const schools = new Map(table.map(row => label(row?.school)).filter(Boolean).map(name => [normalize(name), name]));
    if (schools.size === 1) snapshot.schoolName = schools.values().next().value;
    for (const [index, lesson] of snapshot.periods.entries()) {
      if (!lesson) continue;
      const latestStart = snapshot.starts?.get(index + 1);
      const sameSlot = table.filter(row => Number(row?.slot) === index + 1
        && (latestStart === undefined || startMinutes(row.start) === latestStart));
      const nativeData = links?.[index] && [...new URL(links[index]).searchParams].find(([key]) => key.toLowerCase() === 'data')?.[1];
      const byData = matchAcrossSlots && nativeData ? table.filter(row => row?.data === nativeData) : [];
      const matches = byData.length ? byData
        : nativeData ? sameSlot.filter(row => row.data === nativeData || sameSlot.length === 1 && !row.data) : sameSlot;
      if (matches.length !== 1) continue;
      const row = matches[0];
      const reportedSlot = Number(row.slot);
      if (matchAcrossSlots && byData.length === 1 && Number.isInteger(reportedSlot)
          && reportedSlot >= 1 && reportedSlot <= ordinals.length) lesson.nativeSlot = reportedSlot - 1;
      if (!lesson.classroom) lesson.classroom = classroomValue(label(row.classroom));
      if (/^[1-9]\d{0,18}$/.test(String(row.classroomId ?? ''))) lesson.classroomId = String(row.classroomId);
      const subject = [row.subject, row.subjectTitle].map(value => label(value, 1000))
        .find(name => name && subjectTextKey(name) !== subjectTextKey(lesson.title)) || '';
      if (lesson.subject !== 'نشاط') {
        if (row.subjectId && /^[\w+\/=.~-]{1,160}$/.test(row.subjectId)) lesson.subjectId = row.subjectId;
        if (subject) {
          if (lesson.state === 'unprepared') lesson.subject = subject;
          else lesson.calendarSubject = subject;
        }
      }
      if (!links || !ids || lesson.state === 'unprepared') continue;
      const data = typeof row.data === 'string' && row.data.length <= 2048 ? row.data : '';
      if (!links[index] && data) {
        const url = new URL('/Teacher/Lessons/ViewLectureDetails', location.origin);
        url.searchParams.set('Data', data);
        links[index] = url.href;
      }
      const numeric = value => (typeof value === 'number' || typeof value === 'string') && /^[1-9]\d{0,18}$/.test(value) ? String(value) : '';
      const lecture = numeric(row.lecture);
      const tree = numeric(row.tree);
      if (lecture || tree) ids[index] = { ...(lecture ? { LectureClassId: lecture } : {}), ...(tree ? { TreeId: tree } : {}), ...ids[index] };
    }
  }

  function applyCalendarMeetingTypes(snapshot, table) {
    if (!table?.some(row => row?.meeting === true)) return;
    const classKey = name => normalize(name).split(/\s*[-–—]\s*/).at(-1).replace(/[\p{P}\s]/gu, '').replace(/ة/g, 'ه');
    for (const [index, lesson] of snapshot.periods.entries()) {
      if (lesson?.state !== 'async') continue;
      const classroom = classKey(lesson.classroom);
      const latestStart = snapshot.starts?.get(index + 1);
      const candidates = table.filter(row => Number(row?.slot) === index + 1
        && (latestStart === undefined || startMinutes(row.start) === latestStart));
      const sameClass = classroom ? candidates.filter(row => classKey(row.classroom) === classroom) : [];
      const match = sameClass.length === 1 ? sameClass[0] : candidates.length === 1 && (!classroom || !candidates[0].classroom) ? candidates[0] : null;
      if (match?.meeting === true) lesson.state = 'sync';
    }
  }

  function planCalendarSnapshot(observation, date) {
    if (observation?.selected !== date || observation.selectedDay !== weekday(date) || !observation.table?.length) return null;
    const periods = Array(ordinals.length).fill(null);
    const rows = new Map();
    const breaks = new Set();
    let periodCount = 0;
    const positiveId = value => /^[1-9]\d{0,18}$/.test(String(value ?? ''));
    const displayName = value => typeof value === 'string' && value.length <= 1000 && /\p{L}/u.test(value) ? value.trim() : '';
    for (const row of observation.table) {
      const slot = Number(row?.slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > periods.length || typeof row.date !== 'string'
          || calendarDate(row.date) !== date) return null;
      periodCount = Math.max(periodCount, slot);
      if ([row.subject, row.subjectTitle, row.classroom, row.title].some(value => breakLabel(displayName(value)))) {
        breaks.add(slot);
        continue;
      }
      if (!classroomValue(displayName(row.classroom)) || !positiveId(row.classroomId)) return null;
      if (!rows.has(slot)) rows.set(slot, []);
      rows.get(slot).push(row);
    }
    const starts = new Map();
    const selected = [];
    for (const [slot, entries] of rows) {
      let row = entries[0];
      if (entries.length > 1) {
        const times = entries.map(entry => startMinutes(entry.start));
        if (times.includes(null)) return null;
        const latest = Math.max(...times);
        if (times.filter(time => time === latest).length !== 1) return null;
        starts.set(slot, latest);
        row = entries[times.indexOf(latest)];
      }
      selected.push(row);
      let state = 'scheduled';
      if (positiveId(row.lessonId) && positiveId(row.lessonContentId)) state = row.meeting ? 'sync' : 'async';
      else if (row.lessonId === null && row.lessonContentId === null) state = 'unprepared';
      const title = displayName(row.title);
      const prepared = state === 'sync' || state === 'async';
      // GetCal can repeat the lesson title in SubjectName while SubjectTitle still carries the course.
      const subject = [row.subject, row.subjectTitle].map(displayName).find(name => name
        && (!prepared || name === 'نشاط' || subjectTextKey(name) !== subjectTextKey(title))) ?? '';
      periods[slot - 1] = {
        classroom: displayName(row.classroom),
        state: subject === 'نشاط' ? 'prepared' : state,
        subject,
        title: prepared && subject !== 'نشاط' ? title : '',
        confirmedSlot: true,
        attendance: row.attendance,
        calendarMode: row.meeting ? 'sync' : row.mode,
        endMinutes: row.endMinutes,
        ended: row.ended,
      };
    }
    const snapshot = { periods, starts, periodCount, breakSlots: [...breaks].filter(slot => !rows.has(slot)),
      empty: !rows.size, links: Array(periods.length).fill(null), componentIds: Array(periods.length).fill(null) };
    applyCalendarMetadata(snapshot, selected);
    for (const [index, lesson] of periods.entries()) if (lesson?.state === 'scheduled' || lesson?.subject === 'نشاط') snapshot.links[index] = null;
    return snapshot;
  }

  function calendarScope(teacher) {
    const url = sameOriginUrl(teacher.href, location.origin, /^\/schoolmanagment\/lessons\/timetable(?:\/|$)/i);
    if (!url) return null;
    const linkSchool = schoolId(url);
    if (linkSchool && teacher.schoolId && linkSchool !== teacher.schoolId) return null;
    const school = linkSchool || teacher.schoolId;
    const teacherId = [...url.searchParams].find(([key]) => /^(?:teacherid|techearid)$/i.test(key))?.[1]
      ?? url.pathname.match(/^\/schoolmanagment\/lessons\/timetable\/([^/]+)\/?$/i)?.[1];
    if (!school || !teacherId) return null;
    try {
      const id = decodeURIComponent(teacherId);
      if ([id, school].every(value => /^[\w+/=.-]{1,256}$/.test(value))) return { id, school };
    } catch { /* Keep the original timetable link as the fallback. */ }
    return null;
  }

  function calendarAttendance(row) {
    const status = typeof row?.AttendanceStatus === 'string' ? normalize(row.AttendanceStatus) : '';
    if (/^(?:لم يتم رصد الحضور|لم يرصد الحضور|لم يتم الرصد)$/.test(status)) return false;
    if (/^(?:تم رصد الحضور|تم تسجيل الحضور|تم الرصد)$/.test(status)) return true;
    if (row?.HasAttendance === true || Number(row?.AttendStudentCount) > 0
        || (typeof row?.AttendLastUpdateDate === 'string' && calendarDate(row.AttendLastUpdateDate))) return true;
    return row?.HasAttendance === false ? false : null;
  }

  async function readCalendarDay(teacher, scope, date, signal, withRoll = false) {
    const day = weekday(date);
    const [year, month, monthDay] = shiftDate(date, -day).split('-');
    const route = '/SchoolManagment/Lessons/GetCal';
    try {
      const response = await fetch(new URL(route, location.origin), {
        method: 'POST',
        credentials: 'same-origin',
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
        body: new URLSearchParams({ Date: `${month}/${monthDay}/${year} 10:00:00`, index: String(day),
          SchoolId: scope.school, TechearId: scope.id }),
      });
      if (!response.ok || !sameOriginUrl(response.url, location.origin, /^\/schoolmanagment\/lessons\/getcal\/?$/i)
          || !/\bjson\b/i.test(response.headers.get('content-type') ?? '')) return undefined;
      // Keep long tick values exact when requesting a specific attendance sheet.
      const data = withRoll ? JSON.parse((await response.text()).replace(/("(?:DateTicks|Id|ClassRoomId|SubjectId)"\s*:\s*)(\d{16,})(?=\s*[,}])/g,'$1"$2"')) : await response.json();
      const selected = typeof data?.CurrentSelectedDateString === 'string' ? calendarDate(data.CurrentSelectedDateString, date) : '';
      if (selected !== date || data.CurrentDayIndex !== day || !Array.isArray(data.TimeTable) || data.TimeTable.length > 24) return null;
      if (!data.TimeTable.length) {
        const html = data.html ?? data.Html ?? data.data ?? data.Data;
        const coveredAbsence = typeof html === 'string' && html.includes('متوفر')
          && unavailableOn(html.replace(/<[^>]*>/g, ' ').replaceAll('&nbsp;', ' '), date);
        return { name: teacher.name, periods: [], empty: true, coveredAbsence, error: '' };
      }
      const conflicts = (expected, actual) => /^\d+$/.test(expected)
        && /^\d+$/.test(String(actual ?? '')) && expected !== String(actual);
      if (data.TimeTable.some(row => conflicts(scope.school, row?.SchoolId) || conflicts(scope.id, row?.TeacherId))) return null;
      const table = data.TimeTable.map(row => ({
        slot: row?.SlotNumber, start: startMinutes(row?.StartTime) === null ? row?.stime : row.StartTime,
        classroom: row?.ClassRoomName, classroomId: row?.ClassRoomId, date: row?.Date,
        school: row?.SchoolName, subject: row?.SubjectName, subjectTitle: row?.SubjectTitle,
        subjectId: row?.SubjectId == null ? '' : String(row.SubjectId), title: row?.Title, data: row?.Data,
        lecture: row?.LectureClassId, tree: row?.TreeId, lessonId: row?.LectureId, lessonContentId: row?.LessonContentId,
        endMinutes: startMinutes(row?.EndTime),
        ended: row?.SlotEnd === true || row?.SlotEnd === 1,
        attendance: calendarAttendance(row),
        mode: ({ 1: 'sync', 2: 'async', 3: 'other' })[Number(row?.LessonType)],
        meeting: typeof row?.PresenterUrl === 'string' && /^(?:https:\/\/|\/(?!\/))\S+$/i.test(row.PresenterUrl.trim())
          || typeof row?.StudentURL === 'string' && /^https:\/\/teams\.(?:microsoft\.com|live\.com)\/(?:l\/meetup-join|meet)(?:[/?#]|$)/i.test(row.StudentURL.trim()),
      }));
      const result = planCalendarSnapshot({ selected, selectedDay: day, table }, date);
      if(withRoll==='cover'){
        const periods=[],seen=new Set();
        for(const row of table){
          const slot=Number(row.slot);
          if(!Number.isInteger(slot)||slot<1||slot>24||typeof row.date!=='string'||calendarDate(row.date)!==date)continue;
          if(seen.has(slot)){periods[slot-1]=null;continue;}
          seen.add(slot);
          const stamp=String(row.start||data.TimeTable[table.indexOf(row)].StartTime||'').replace(/^.*T(?=\d{1,2}:)/,'').replace(/\.\d+$/,'');
          const raw=data.TimeTable[table.indexOf(row)];
          periods[slot-1]={classRoomId:String(row.classroomId??''),subjectId:row.subjectId,
            assignmentId:raw[Object.keys(raw).find(key=>/^class(?:room|romm)teacherid$/i.test(key))],
            startMinutes:startMinutes(stamp),classroom:classroomValue(String(row.classroom||'')),
            subject:row.subject,subjectTitle:row.subjectTitle};
        }
        return {periods};
      }
      if (withRoll && result) {
        result.periods.forEach((lesson,index)=>{
          if (!lesson) return;
          lesson.startMinutes=result.starts.get(index+1)??startMinutes(table.find(r=>Number(r.slot)===index+1)?.start);
          const matches=data.TimeTable.filter(row=>Number(row.SlotNumber)===index+1);
          const rooms=new Set(matches.map(r=>String(r.ClassRoomId)));
          if(rooms.size===1&&/^[1-9]\d*$/.test(String(matches[0]?.ClassRoomId)))lesson.rollRoomId=String(matches[0].ClassRoomId);
          if(matches.length!==1)return;
          const {Id,ClassRoomId,SubjectId,DateTicks,LectureClassIdEnc}=matches[0];
          if([Id,ClassRoomId,SubjectId,DateTicks].every(v=>v && String(v)!=='0'))
            lesson.roll={IdSchedule:String(Id),classRoomId:String(ClassRoomId),subjectId:String(SubjectId),
              studentAttendDateTicks:String(DateTicks),lectureId:String(index+1),lectureClassId:LectureClassIdEnc||''};
        });
      }
      return result && { ...result, name: teacher.name, error: '' };
    } catch {
      signal.throwIfAborted();
      return undefined;
    }
  }

  function periodsWithSubjects(doc, periods, lines, includeSubjects, starts) {
    const subjectLabel = /^(?:(?:اسم\s+)?(?:المادة(?:\s+الدراسية)?|المقرر(?:\s+الدراسي)?)|(?:subject|course)(?:\s+name)?)(?:(?:\s*[:：–-]\s*|\s+)(.*))?$/i;
    const activityLabel = /^(?:(?:حصة\s+)?(?:ال)?نشاط(?:\s+(?:طلابي|الطلابي|مدرسي|المدرسي))?|activity)$/i;
    const subjectAttributes = ['data-subject-name', 'data-course-name', 'data-subject', 'data-course', 'data-subjectname', 'data-coursename'];
    const kindAttributes = ['data-period-type', 'data-lesson-type', 'data-lecture-type'];
    const subjectElements = '.subject-name, .course-name, .subjectName, .courseName';
    const details = periods.map(() => ({ labelled: new Map(), titles: new Map(), lessonTitles: new Map(), activity: false, classroom: '' }));
    const textOf = node => (doc.defaultView ? node.innerText : null) ?? node.textContent ?? '';
    const linesOf = node => textOf(node).split(/\r?\n|\t/).map(line => line.trim()).filter(Boolean);

    function subjectValue(value) {
      const clean = (value ?? '').replace(/[\u200e\u200f\u061c\u2066-\u2069\uE000-\uF8FF\p{So}]/gu, '').trim();
      const subject = clean.replace(/^\((.+)\)$|^\[(.+)\]$/, '$1$2').trim();
      const label = normalize(subject);
      if (!label || subject.length > 1000 || !/\p{L}/u.test(subject) || !classroomValue(subject) || /^\d+$|^[\da-f-]{36}$/i.test(label) || subjectLabel.test(subject)
          || /^(?:الصف|الفصل|الشعبة|عنوان الدرس|نوع الحصة|نوع الدرس|الوقت)\s*[:：]|^(?:محضر|غير محضر|تم|لم|قم|مشاهدة|عرض|تعديل|غير متاح|عودة|متزامن|غير متزامن)(?:\s|$)/.test(label)
          || classroomFromLines([subject]) || periodNumber(subject)) return '';
      return subject;
    }

    function add(fact, value, labelled) {
      const subject = subjectValue(value);
      if (!subject) return;
      const key = normalize(subject);
      if (activityLabel.test(key)) fact.activity = true;
      else (labelled ? fact.labelled : fact.titles).set(key, subject);
    }

    function readTitles(slot, section) {
      const fact = details[slot - 1];
      if (!fact) return;
      fact.classroom ||= classroomFromLines(section);
      let awaitingSubject = false;
      for (const line of section) {
        const label = subjectLabel.exec(line);
        if (label) add(fact, label[1], true);
        else if (awaitingSubject) add(fact, line, true);
        awaitingSubject = Boolean(label && !label[1]);
      }
      if (includeSubjects) {
        const heading = section.find(line => /^(?:عنوان الدرس|اسم الدرس)\s*[:：]\s*\S/.test(line));
        const title = heading?.replace(/^(?:عنوان الدرس|اسم الدرس)\s*[:：]\s*/, '').trim();
        if (title) fact.lessonTitles.set(normalize(title), title);
      }
      // The timetable displays the course title above the time and classroom.
      const boundary = section.findIndex(line => classroomFromLines([line]) || /^(?:من\s*[:：]?\s*)?\d{1,2}\s*:\s*\d{2}/.test(normalize(line)));
      const titles = (boundary === -1 ? section : section.slice(0, boundary)).map(subjectValue).filter(Boolean);
      const activity = titles.find(title => activityLabel.test(normalize(title)));
      if (activity) add(fact, activity, true);
      else if (titles.length === 1 && boundary !== -1) add(fact, titles[0], false);
    }

    let slot = 0;
    let section = [];
    for (const line of lines) {
      const period = periodNumber(line);
      if (period) {
        readTitles(slot, section);
        slot = period;
        const title = line.replace(/^(?:الحص[ةه]|حص[ةه])\s*[:：-]?\s*(?:رقم\s*)?(?:[\d٠-٩۰-۹]+|\p{L}+)\s*[:：–-]?\s*/u, '');
        section = title && title !== line ? [title] : [];
      } else if (slot) {
        section.push(line);
      }
    }
    readTitles(slot, section);

    for (const node of doc.querySelectorAll(periodSelector)) {
      if (node.closest('[hidden], .d-none') || (doc.defaultView && !node.getClientRects().length)) continue;
      const number = declaredPeriod(node);
      if (number && !starts?.has(number)) readTitles(number, linesOf(node).filter(line => !periodNumber(line)));
    }

    const selector = [...[...subjectAttributes, ...kindAttributes].map(attribute => '[' + attribute + ']'),
      subjectElements, 'label, dt, th, strong, b'].join(',');
    for (const node of doc.querySelectorAll(selector)) {
      if (node.closest('[hidden], .d-none') || (doc.defaultView && !node.getClientRects().length)) continue;
      const values = subjectAttributes.map(attribute => node.getAttribute(attribute)).filter(Boolean);
      const activity = kindAttributes.some(attribute => activityLabel.test(normalize(node.getAttribute(attribute))));
      const text = textOf(node).trim();
      const label = subjectLabel.exec(text);
      if (label?.[1]) values.push(label[1]);
      else if (label && node.nextElementSibling) values.push(textOf(node.nextElementSibling));
      else if (node.matches(subjectElements) && text) values.push(text);
      if (!activity && !values.length) continue;
      for (let box = node; box && box !== doc.body; box = box.parentElement) {
        if (!box.matches('article, tr, td, li, div, section, .card, .box, [class*="lesson"], [class*="lecture"], ' + periodSelector)) continue;
        const slots = [...new Set(linesOf(box).map(periodNumber).filter(Boolean))];
        if (slots.length > 1) break;
        const period = slots[0] ?? declaredPeriod(box);
        if (!period) continue;
        if (starts?.has(period)) break;
        const fact = details[period - 1];
        fact.activity ||= activity;
        values.forEach(value => add(fact, value, true));
        break;
      }
    }
    return periods.map((lesson, index) => {
      const { labelled, titles, lessonTitles, activity, classroom } = details[index];
      if (activity) return { state: 'prepared', subject: 'نشاط', classroom: lesson?.classroom || classroom };
      if (!lesson || !includeSubjects) return lesson;
      const subject = labelled.size === 1 ? labelled.values().next().value : '';
      const inferred = titles.size === 1 ? titles.values().next().value : '';
      const explicit = lessonTitles.size === 1 ? lessonTitles.values().next().value : '';
      if (lesson.state === 'unprepared') return { ...lesson, subject: subject || inferred, classroom: lesson.classroom || classroom };
      const title = explicit || (normalize(inferred) !== normalize(subject) ? inferred : '');
      return { ...lesson, subject, title, classroom: lesson.classroom || classroom };
    });
  }

  function parseCalendarResponse(html, date, teacher, weekly, confirmedAction, observedDate, includeSubjects, identifyComponents) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    for (const node of doc.querySelectorAll('script, style, template, [hidden]')) node.remove();
    const blocks = 'article, br, div, p, li, tr, td, label, h1, h2, h3, h4';
    for (const node of doc.querySelectorAll(includeSubjects || /نشاط|activity/i.test(html) ? blocks + ', th, h5, h6' : blocks)) {
      node.before('\n');
      node.after('\n');
    }
    const snapshot = scheduleSnapshot(doc, date, observedDate, includeSubjects);
    if ((!snapshot.exactDate && !confirmedAction && !snapshot.weekWithoutAssignments)
        || (snapshot.selectedDate && snapshot.selectedDate !== date && !snapshot.weekWithoutAssignments)
        || (snapshot.shownDate && weekNumber(snapshot.shownDate) !== weekNumber(date))
        || (!snapshot.periods.some(Boolean) && !snapshot.empty)) return null;
    if (weekly && (!includeSubjects || identifyComponents)) Object.assign(snapshot, findLessonLinks(doc, teacher.href, identifyComponents, snapshot.starts));
    return snapshot;
  }

  async function readSchedule(iframe, teacher, date, signal, retry, weekly = false, includeSubjects = false, identifyComponents,
    verifySelectedDate = false, matchCalendarSlots = verifySelectedDate, useCalendarSchedule = false) {
    try {
      const initial = scheduleSnapshot(iframe.contentDocument, date, calendarStates.get(iframe)?.latest?.date, includeSubjects);
      let switched = false;
      const weekAttempts = new Map();
      let dateInputTried = false;
      let dayRequestedAt = null;
      let dayAction = '';
      let weekAction = null;
      let weekAnchor = confirmedCalendarDates.get(iframe) ?? '';
      let beforeDayRequest = 0;
      const parsedResponses = new Set();
      let stableSignature = '';
      let stableFrom = 0;
      const result = await waitFor(() => {
        const live = iframe.contentDocument;
        if (!live?.body || !sameOriginUrl(live.URL, teacher.href, timetablePath)) return null;
        const retained = calendarStates.get(iframe);
        const native = retained?.latest;
        const nativeDay = retained?.actions.get(dayAction);
        const nativeWeek = retained?.actions.get(weekAction?.id);
        const confirmedAction = Boolean(nativeDay?.phase === 'loaded' && ((verifySelectedDate && nativeDay.selected === date)
          || (nativeDay.date && weekNumber(nativeDay.date) === weekNumber(date)
            && (!verifySelectedDate || !nativeDay.selected))));
        if (nativeWeek?.phase === 'loaded' && nativeWeek.date) {
          const observed = weekNumber(nativeWeek.date);
          if (observed === weekNumber(weekAction.from) || observed === weekNumber(weekAction.next)) weekAnchor = weekAction.next;
          weekAction = null;
        }
        if (nativeWeek?.phase === 'failed') weekAction = null;
        const pending = nativeDay?.phase === 'pending' || nativeWeek?.phase === 'pending'
          || (!weekAction && !dayAction && native?.phase === 'pending');
        const matchingTable = [nativeDay, native].find(response => response?.phase === 'loaded' && response.selected === date && response.table);
        if (useCalendarSchedule && !pending) {
          const calendarSnapshot = planCalendarSnapshot(matchingTable ?? retained?.dates.get(date), date);
          if (calendarSnapshot) return calendarSnapshot;
        }
        const lastAction = Math.max(dayRequestedAt ?? 0, weekAction?.startedAt ?? 0);
        if (useCalendarSchedule && (pending || (lastAction && !matchingTable && performance.now() - lastAction < 1200))) return null;
        const confirmedEmpty = weekly && !pending && matchingTable?.table.length === 0;
        if (confirmedEmpty && !includeSubjects) return { periods: [], empty: true };
        for (const response of [nativeDay, native]) {
          if (response?.phase !== 'loaded' || !response.html || parsedResponses.has(response.id)) continue;
          if (verifySelectedDate && response.selected && response.selected !== date) continue;
          parsedResponses.add(response.id);
          const parsed = parseCalendarResponse(response.html, date, teacher, weekly,
            response === nativeDay && confirmedAction, response.date, includeSubjects, identifyComponents);
          if (parsed) {
            applyCalendarMetadata(parsed, matchingTable?.table, matchCalendarSlots);
            applyCalendarMeetingTypes(parsed, matchingTable?.table);
            return parsed;
          }
        }
        if (pending) return null;
        const snapshot = scheduleSnapshot(live, date, nativeDay?.date || native?.date, includeSubjects);
        // Keep visible, dated lessons even when the calendar table has no entries.
        if (confirmedEmpty && (!snapshot.exactDate || !snapshot.periods.some(Boolean))) {
          return { periods: [], empty: true, coveredAbsence: snapshot.coveredAbsence };
        }
        const confirmedDay = confirmedAction && snapshot.activeDay && !snapshot.exactDate
          && dayRequestedAt !== null && nativeDay.id > beforeDayRequest
          && (!snapshot.selectedDate || snapshot.selectedDate === date)
          && (!snapshot.shownDate || weekNumber(snapshot.shownDate) === weekNumber(date));
        const matchingVisibleDay = verifySelectedDate && matchingTable && snapshot.activeDay
          && (!snapshot.selectedDate || snapshot.selectedDate === date)
          && (!snapshot.shownDate || weekNumber(snapshot.shownDate) === weekNumber(date));
        const conflictingDate = verifySelectedDate && (nativeDay ?? native)?.selected
          && (nativeDay ?? native).selected !== date && !snapshot.selectedDate;
        const dated = (snapshot.dated || confirmedDay || matchingVisibleDay) && !conflictingDate;
        if (!dated && nativeDay?.phase === 'loaded' && nativeDay.date && !confirmedAction
            && weekNumber(weekAnchor) === weekNumber(date)) {
          weekAnchor = nativeDay.date;
          dayAction = '';
          dayRequestedAt = null;
        }
        if (!dated && !pending && (dayRequestedAt === null || performance.now() - dayRequestedAt > 1600)) {
          const today = localDate();
          const shownDate = weekAnchor || snapshot.displayedWeek || snapshot.shownDate || native?.date || today;
          const shownWeek = weekNumber(shownDate);
          const inWeek = weekNumber(date) === shownWeek;
          let requested = showDate(live, date, true);
          if (!requested && !dateInputTried) {
            requested = chooseScheduleDate(scheduleDateInput(live), date);
            dateInputTried = Boolean(requested);
          }
          if (!requested && inWeek) requested = showDate(live, date);
          if (requested) {
            dayAction = requested;
            dayRequestedAt = performance.now();
            beforeDayRequest = native?.id ?? 0;
            switched = true;
            if (useCalendarSchedule) {
              stableSignature = '';
              return null;
            }
          } else if (!inWeek && (weekAttempts.get(shownWeek) ?? 0) < 2
              && (!weekAction || performance.now() - weekAction.startedAt >= 2200)) {
            const action = moveWeek(live, date, shownDate);
            if (action) {
              const next = shiftDate(shownDate, weekNumber(date) < shownWeek ? -7 : 7);
              weekAction = { id: action, from: shownDate, next, startedAt: performance.now() };
              weekAttempts.set(shownWeek, (weekAttempts.get(shownWeek) ?? 0) + 1);
              switched = true;
              if (useCalendarSchedule) {
                stableSignature = '';
                return null;
              }
            }
          }
        }
        if (!dated || pending || (!snapshot.periods.some(Boolean) && !snapshot.empty)) return null;
        const dayChanged = snapshot.exactDate && initial.shownDate && initial.shownDate !== date;
        if (snapshot.empty && switched && initial.empty && !confirmedAction && !snapshot.selectedDate
            && !dayChanged && !snapshot.weekWithoutAssignments) return null;
        if (switched && !snapshot.exactDate && !confirmedDay && !matchingVisibleDay
            && snapshot.signature === initial.signature && initial.recognized) return null;
        const key = `${snapshot.signature}:${snapshot.recognized}:${snapshot.empty}`;
        if (key !== stableSignature) {
          stableSignature = key;
          stableFrom = performance.now();
          return null;
        }
        if (performance.now() - stableFrom < (useCalendarSchedule ? 900 : 300)) return null;
        if (weekly && (!includeSubjects || identifyComponents)) Object.assign(snapshot, findLessonLinks(live, live.URL, identifyComponents, snapshot.starts));
        applyCalendarMetadata(snapshot, matchingTable?.table, matchCalendarSlots);
        applyCalendarMeetingTypes(snapshot, matchingTable?.table);
        return snapshot;
      }, signal, useCalendarSchedule ? (retry ? 24000 : 20000) : weekly ? (retry ? 8500 : 14500) : (retry ? 10000 : 5500));
      if (!result) {
        const frameDoc = iframe.contentDocument;
        const retained = calendarStates.get(iframe);
        const update = retained?.actions.get(dayAction) ?? retained?.actions.get(weekAction?.id) ?? retained?.latest;
        const snapshot = frameDoc?.body ? scheduleSnapshot(frameDoc, date, update?.date) : null;
        return {
          name: teacher.name,
          periods: [],
          error: snapshot?.dated ? 'لم تكتمل قراءة حصص هذا اليوم' : 'لم يظهر التاريخ المطلوب في الجدول',
          coveredAbsence: Boolean(snapshot?.dated && snapshot.coveredAbsence),
          scheduleMissing: Boolean(snapshot?.dated && !snapshot.periods.some(Boolean)),
          dateUnconfirmed: !snapshot?.dated,
        };
      }
      confirmedCalendarDates.set(iframe, date);
      return { name: teacher.name, periods: result.periods, links: result.links, componentIds: result.componentIds, schoolName: result.schoolName, empty: result.empty, coveredAbsence: result.coveredAbsence,
        periodCount: result.periodCount, nativePeriodCount: result.nativePeriodCount, breakSlots: result.breakSlots,
        weekWithoutAssignments: result.empty && !result.coveredAbsence && result.weekWithoutAssignments, error: '' };
    } catch (error) {
      if (signal.aborted) throw error;
      return { name: teacher.name, periods: [], error: error.message };
    }
  }

  async function readTeacher(teacher, date, signal, retry = false) {
    try {
      return await withSchedule(teacher, signal, retry, iframe => readSchedule(iframe, teacher, date, signal, retry));
    } catch (error) {
      if (signal.aborted) throw error;
      return { name: teacher.name, periods: [], error: error.message };
    }
  }

  async function runQueue(items, limit, run) {
    let index = 0;
    async function worker() {
      while (index < items.length) {
        const item = items[index++];
        await run(item);
      }
    }
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  }

  function scheduleBudget(teacherCount, msPerBatch, concurrency = scheduleQueueSize) {
    return Math.max(42000, Math.ceil(teacherCount / concurrency) * msPerBatch);
  }

  async function retryDay(teachers, date, signal, onRow) {
    await runQueue(teachers.map((_, index) => index), 3, async index => {
      signal.throwIfAborted();
      const row = await readTeacher(teachers[index], date, signal, true);
      signal.throwIfAborted();
      onRow(row, index);
    });
  }

  async function readDay(teachers, date, signal, onRow, onRetry, { allowUnknownPreparation = false, verifyPeriodCount = false, lookupAbsences } = {}) {
    signal.throwIfAborted();
    const rows = [];
    async function collect(index, retry, requestSignal = signal) {
      const row = await readTeacher(teachers[index], date, requestSignal, retry);
      requestSignal.throwIfAborted();
      rows[index] = row;
      onRow(row, index);
    }
    const initial = teachers.map((_, index) => index);
    await runQueue(initial, scheduleQueueSize, async index => {
      signal.throwIfAborted();
      const teacher = teachers[index];
      const scope = calendarScope(teacher);
      if (!scope) return;
      const result = await readCalendarDay(teacher, scope, date, signal);
      if (result?.empty && lookupAbsences) {
        if (result.coveredAbsence || (await lookupAbsences(teacher, [date])).has(date)) {
          rows[index] = { ...result, coveredAbsence: true };
          onRow(rows[index], index);
        }
        return;
      }
      if (!result || result.empty || (!allowUnknownPreparation && result.periods.some(lesson => lesson?.state === 'scheduled'))) return;
      rows[index] = result;
      onRow(result, index);
    });
    const remaining = initial.filter(index => !rows[index]);
    const initialDeadline = AbortSignal.timeout(scheduleBudget(remaining.length, 11000));
    const initialSignal = AbortSignal.any([signal, initialDeadline]);
    await runQueue(remaining, scheduleQueueSize, async index => {
      try {
        await collect(index, false, initialSignal);
      } catch (error) {
        if (signal.aborted || !initialDeadline.aborted) throw error;
        const row = { name: teachers[index].name, periods: [], error: 'انتهت مهلة قراءة الجداول' };
        rows[index] = row;
        onRow(row, index);
      }
    });
    const failed = rows.flatMap((row, index) => row.error ? [index] : []);
    if (failed.length) {
      onRetry(failed.length);
      await retryDay(failed.map(index => teachers[index]), date, signal, (row, index) => {
        rows[failed[index]] = row;
        onRow(row, failed[index]);
      });
    }
    if (verifyPeriodCount && !rows.some(row => row.periodCount >= 8)) {
      const index = rows.findIndex(row => !row.error && !row.nativePeriodCount && row.periods?.some(Boolean));
      if (index !== -1) {
        try {
          const observed = await readTeacher(teachers[index], date, AbortSignal.any([signal, AbortSignal.timeout(4500)]));
          if (!observed.error && (observed.periodCount >= 8 || observed.breakSlots?.length)) {
            const row = rows[index];
            const periods = row.periods.slice();
            periods[7] ??= observed.periods[7];
            rows[index] = { ...row, periods, periodCount: Math.max(row.periodCount ?? 0, observed.periodCount),
              breakSlots: [...new Set([...(row.breakSlots ?? []), ...(observed.breakSlots ?? [])])].filter(slot => !periods[slot - 1]) };
            onRow(rows[index], index);
          }
        } catch { signal.throwIfAborted(); }
      }
    }
    return rows;
  }

  async function readWeek(teachers, dates, signal, onDay, onRetry, {
    includeSubjects = false, identifyComponents, maxOpenSchedules = scheduleQueueSize, verifySelectedDate = false,
    matchCalendarSlots = verifySelectedDate, useCalendarSchedule = false, directCalendar = useCalendarSchedule,
    requirePreparation = false, retryDays, lookupAbsences,
  } = {}) {
    const rows = teachers.map(teacher => ({ name: teacher.name, days: Array(dates.length).fill(null) }));
    let deadline;
    let scheduleSignal;
    function publish(row, index, day, result) {
      signal.throwIfAborted();
      row.days[day] = result;
      onDay(row, index, day);
    }

    if (retryDays) {
      await runQueue([...retryDays], maxOpenSchedules, ([index, days]) => collect(index, true, [...days].sort((a, b) => a - b)));
      signal.throwIfAborted();
      return rows;
    }

    async function collect(index, retry, pendingDays) {
      const teacher = teachers[index];
      const row = rows[index];
      const requestSignal = retry ? signal : scheduleSignal;
      try {
        await withSchedule(teacher, requestSignal, retry, async iframe => {
          for (const [position, day] of pendingDays.entries()) {
            requestSignal.throwIfAborted();
            const result = await readSchedule(iframe, teacher, dates[day], requestSignal, retry, true, includeSubjects,
              identifyComponents, verifySelectedDate, matchCalendarSlots, useCalendarSchedule);
            publish(row, index, day, result);
            if (result.weekWithoutAssignments && !row.days.some(entry => entry?.periods.some(Boolean))) {
              for (const remaining of pendingDays.slice(position + 1)) publish(row, index, remaining, result);
              break;
            }
          }
        }, useCalendarSchedule ? 22000 : undefined);
      } catch (error) {
        if (signal.aborted) throw error;
        for (const day of pendingDays) {
          if (row.days[day] && (!retry || !row.days[day].error)) continue;
          const message = !retry && deadline.aborted ? 'انتهت مهلة إعداد التقرير الأسبوعي' : error.message;
          publish(row, index, day, { periods: [], error: message });
        }
      }
    }

    const days = dates.map((_, index) => index);
    const initial = teachers.map((_, index) => index);
    if (directCalendar) {
      await runQueue(initial, maxOpenSchedules, async index => {
        const teacher = teachers[index];
        const scope = calendarScope(teacher);
        if (!scope) return;
        const emptyDays = new Map();
        let hasLessons = false;
        for (const day of days) {
          signal.throwIfAborted();
          const result = await readCalendarDay(teacher, scope, dates[day], signal);
          if (result === undefined) break;
          if (!result) continue;
          if (lookupAbsences && result.coveredAbsence) publish(rows[index], index, day, result);
          else if (result.empty) emptyDays.set(day, result);
          else {
            if (requirePreparation && result.periods.some((lesson, slot) => lesson && (lesson.state === 'scheduled'
                || lesson.state !== 'unprepared' && lesson.subject !== 'نشاط' && !result.links[slot]))) continue;
            hasLessons = true;
            publish(rows[index], index, day, result);
          }
        }
        const covered = lookupAbsences && emptyDays.size
          ? await lookupAbsences(teacher, [...emptyDays.keys()].map(day => dates[day])) : null;
        for (const [day, result] of emptyDays) {
          if (covered?.has(dates[day])) publish(rows[index], index, day, { ...result, coveredAbsence: true });
          else if (hasLessons) publish(rows[index], index, day, result);
        }
      });
    }
    const remaining = initial.map(index => [index, days.filter(day => !rows[index].days[day])]).filter(([, days]) => days.length);
    deadline = AbortSignal.timeout(scheduleBudget(remaining.length, useCalendarSchedule ? 34000 : 13000, maxOpenSchedules));
    scheduleSignal = AbortSignal.any([signal, deadline]);
    await runQueue(remaining, maxOpenSchedules, ([index, days]) => collect(index, false, days));
    const pending = rows.flatMap((row, index) => {
      const failed = days.filter(day => row.days[day]?.error);
      return failed.length ? [{ index, failed }] : [];
    });
    if (pending.length) onRetry(pending.reduce((total, item) => total + item.failed.length, 0));
    await runQueue(pending, 3, ({ index, failed }) => {
      signal.throwIfAborted();
      return collect(index, true, failed);
    });
    signal.throwIfAborted();
    return rows;
  }

  async function readLessonDetails(rows, signal, onProgress) {
    const links = [...new Set(rows.flatMap(row => row.days.flatMap(day =>
      (day.links ?? []).filter((url, index) => url && day.periods[index] && day.periods[index].state !== 'unprepared'))))];
    const results = new Map();
    const deadline = AbortSignal.timeout(18000);
    let index = 0;
    let done = 0;
    onProgress(done, links.length);
    async function worker() {
      while (index < links.length && !deadline.aborted) {
        signal.throwIfAborted();
        const href = links[index++];
        try {
          const requestSignal = AbortSignal.any([signal, deadline, AbortSignal.timeout(12000)]);
          const response = await fetch(href, { signal: requestSignal, credentials: 'same-origin' });
          const url = sameOriginUrl(response.url, href, lessonRoute);
          if (!response.ok || !url) continue;
          const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
          const labels = [...doc.querySelectorAll('label, dt, h2, h3, h4, h5')].map(node => normalize(node.textContent));
          const sections = ['الأهداف', 'الاستراتيجيات', 'الوسائل', 'الأنشطة', 'الإثراءات', 'الواجبات', 'التقويم']
            .filter(label => labels.some(value => value === normalize(label)));
          if (sections.length) results.set(href, sections);
        } catch (error) {
          if (signal.aborted) throw error;
        } finally {
          if (!signal.aborted) onProgress(++done, links.length);
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, links.length) }, worker));
    signal.throwIfAborted();
    return results;
  }

  const subjectTextKey = value => normalize(value).replace(/[\p{P}\p{S}\s]+/gu, '').replace(/ة/g, 'ه');

  function applySubjectNames(rows, dates, classes = [], details, { inferFromWeek = false } = {}) {
    const textKey = subjectTextKey;
    const evidence = new Map();
    const catalog = new Map();
    const officialNames = new Map();
    const lookup = new Map();
    const classroomsById = new Map();
    function add(id, subject, target = evidence) {
      if (!id || !subject) return;
      if (!target.has(id)) target.set(id, new Map());
      target.get(id).set(textKey(subject), subject);
    }
    const detailOf = (day, slot) => details?.get(day.links?.[slot]);
    function courseFromLabel(label, room) {
      if (!label || !room) return '';
      const parts = new Set([label, ...label.split(/\s*(?:[-–—]|[>›»])\s*/)].map(textKey).filter(Boolean));
      const matches = new Map([...room.options, ...[...room.slots.values()].map(cell => [cell.subjectId, cell.subject])]
        .filter(([, name]) => name && parts.has(textKey(name))).map(([, name]) => [textKey(name), name]));
      return matches.size === 1 ? matches.values().next().value : '';
    }
    const shortName = name => (name ?? '').split(/\s*[-–—]\s*/).at(-1);
    const roomOf = name => {
      const key = textKey(name);
      return lookup.has(key) ? lookup.get(key) : lookup.get(textKey(shortName(name)));
    };
    for (const entry of classes) {
      if (entry.classroomId) {
        const previous = classroomsById.get(entry.classroomId);
        classroomsById.set(entry.classroomId, previous === undefined ? entry : null);
      }
      for (const [id, name] of entry.options) {
        add(id, name);
        add(id, name, catalog);
        officialNames.set(textKey(name), name);
      }
      for (const name of new Set([entry.name, shortName(entry.name)])) {
        const key = textKey(name);
        if (key) lookup.set(key, lookup.has(key) && lookup.get(key) !== entry ? null : entry);
      }
    }
    for (const row of rows) for (const day of row.days) day.periods.forEach((lesson, slot) => {
      if (!lesson || lesson.subject === 'نشاط') return;
      const detail = detailOf(day, slot);
      const matchingRoom = roomOf(lesson.classroom) || classroomsById.get(lesson.classroomId);
      const official = courseFromLabel(lesson.subject || lesson.calendarSubject || detail?.subject, matchingRoom);
      if (official && textKey(official) !== textKey(detail?.title || lesson.title)) lesson.subject = official;
      if (!lesson.subject && detail?.subject && textKey(detail.subject) !== textKey(detail.title || lesson.title)) {
        lesson.subject = detail.subject;
      }
      add(lesson.subjectId, lesson.subject);
      add(detail?.subjectId, lesson.subject);
    });
    const today = localDate();
    const sunday = shiftDate(today, -weekday(today));
    const teacherNameKey = name => normalize(name).replace(/ة/g, 'ه').replace(/(^|\s)عبد\s+(?=ال)/g, '$1عبد')
      .replace(/(?:^|\s)(?:الاستاذ|ا\.)\s+/g, ' ').trim();
    const firstLast = name => {
      const words = teacherNameKey(name).split(' ');
      return words.length > 1 ? words[0] + ' ' + words.at(-1) : '';
    };
    const matches = new Map();
    for (const teacher of rows) {
      const key = firstLast(teacher.name);
      if (key) matches.set(key, (matches.get(key) ?? 0) + 1);
    }
    function sameTeacher(first, second) {
      if (!first || !second) return false;
      if (teacherNameKey(first) === teacherNameKey(second)) return true;
      const abbreviated = firstLast(first);
      return abbreviated && matches.get(abbreviated) === 1 && firstLast(second) === abbreviated;
    }
    // A class grid may expose the selected course without a teacher label.
    const occupancy = new Map();
    const slotKey = (lesson, day, slot) => [lesson.classroomId, day, lesson.nativeSlot ?? slot].join(':');
    if (inferFromWeek) for (const row of rows) row.days.forEach((day, index) => {
      day.periods.forEach((lesson, slot) => {
        if (!lesson?.classroomId) return;
        const key = slotKey(lesson, index, slot);
        occupancy.set(key, (occupancy.get(key) ?? 0) + 1);
      });
    });
    for (const row of rows) row.days.forEach((day, dayIndex) => {
      day.periods.forEach((lesson, slot) => {
        if (!lesson || lesson.subject === 'نشاط') return;
        const listed = lesson.confirmedSlot ? catalog.get(lesson.subjectId) : null;
        if (listed?.size === 1) {
          lesson.subject = listed.values().next().value;
          return;
        }
        const candidates = new Map([
          ...evidence.get(lesson.subjectId) ?? [],
          ...evidence.get(detailOf(day, slot)?.subjectId) ?? [],
        ]);
        if (candidates.size === 1) {
          lesson.subject = candidates.values().next().value;
          return;
        }
        const matchingRoom = roomOf(lesson.classroom) || classroomsById.get(lesson.classroomId);
        const official = courseFromLabel(lesson.subject || lesson.calendarSubject || detailOf(day, slot)?.subject, matchingRoom);
        if (official && textKey(official) !== textKey(lesson.title)) {
          lesson.subject = official;
          return;
        }
        if (lesson.subject) return;
        const nativeKey = textKey(lesson.calendarSubject);
        if (nativeKey !== textKey(lesson.title) && officialNames.has(nativeKey)) {
          lesson.subject = officialNames.get(nativeKey);
          return;
        }
        const roomByName = roomOf(lesson.classroom);
        const room = classroomsById.get(lesson.classroomId)
          || (!lesson.classroomId || !roomByName?.classroomId || roomByName.classroomId === lesson.classroomId ? roomByName : null);
        if (room && lesson.subjectId) {
          const names = new Map(room.options.filter(([id]) => id === lesson.subjectId).map(([, name]) => [textKey(name), name]));
          if (names.size === 1) {
            lesson.subject = names.values().next().value;
            return;
          }
        }
        const date = dates[dayIndex];
        const fromCurrentGrid = date >= sunday && date <= shiftDate(sunday, 4);
        if (!room || !fromCurrentGrid) return;
        const entry = room.slots.get(`${weekday(date)}:${lesson.nativeSlot ?? slot}`);
        if (entry?.subject && !entry.teacher && lesson.confirmedSlot && room.classroomId
            && room.classroomId === lesson.classroomId && occupancy.get(slotKey(lesson, dayIndex, slot)) === 1
            && (!lesson.subjectId || !entry.subjectId || lesson.subjectId === entry.subjectId)) {
          lesson.subject = entry.subject;
          return;
        }
        if (entry?.subject && sameTeacher(row.name, entry.teacher)) {
          lesson.subject = entry.subject;
          return;
        }
        const assigned = new Map([...room.slots.values()].filter(slot => slot.subject && sameTeacher(row.name, slot.teacher))
          .map(slot => [textKey(slot.subject), slot.subject]));
        if (assigned.size === 1) lesson.subject = assigned.values().next().value;
      });
    });
    if (!details) return;
    const confirmedLessons = new Map();
    for (const row of rows) for (const day of row.days) day.periods.forEach((lesson, slot) => {
      if (lesson?.subject && lesson.subject !== 'نشاط') add(detailOf(day, slot)?.lessonId, lesson.subject, confirmedLessons);
    });
    for (const row of rows) for (const day of row.days) day.periods.forEach((lesson, slot) => {
      if (!lesson || lesson.subject) return;
      const known = confirmedLessons.get(detailOf(day, slot)?.lessonId);
      if (known?.size === 1) lesson.subject = known.values().next().value;
    });
    if (!inferFromWeek) return;
    // A dated observation can identify an unlabelled lesson for the same teacher and class.
    const classroomKey = name => roomOf(name) ?? textKey(name);
    for (const { days } of rows) {
      const assigned = new Map();
      for (const day of days) {
        if (day.error || day.holiday) continue;
        for (const lesson of day.periods) {
          if (lesson?.classroom && lesson.subject && lesson.subject !== 'نشاط') add(classroomKey(lesson.classroom), lesson.subject, assigned);
        }
      }
      for (const day of days) {
        if (day.error || day.holiday) continue;
        for (const lesson of day.periods) {
          if (!lesson?.classroom || lesson.subject) continue;
          const names = assigned.get(classroomKey(lesson.classroom));
          if (names?.size === 1) lesson.subject = names.values().next().value;
        }
      }
    }
  }

  function readRollDay(teacher,date,signal,mode){
    const scope=calendarScope(teacher);
    if(!scope || scope.school!==selectedSchoolId())return null;
    return readCalendarDay(teacher,scope,date,signal,mode==='cover'?'cover':true);
  }
  return { startMinutes, readRollDay, loadTeachers, schoolAccessMessage, selectedSchoolId, readDay, retryDay, readWeek, readLessonDetails, applySubjectNames,
    localDate, weekday, shiftDate, weekdays, ordinals, noSchedule, breakPeriod, currentSchoolName: (id, doc = document) => schoolName(doc, id) };
})();
