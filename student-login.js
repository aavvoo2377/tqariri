globalThis.TaqareeriStudentLogin = (shadow, school, listStudents, readerRole) => {
  const teachersOnly = readerRole === 'teachers';
  const title = 'التحقق من دخول الطلاب للمنصة';
  const clean = value => String(value ?? '').normalize('NFKC').replace(/[\p{M}ـ\u200e\u200f\u061c]/gu, '')
    .replace(/[أإآ]/g, 'ا').replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/\s+/g, ' ').trim();
  const label = value => clean(value).replace(/\s*[:：*]+$/, '');
  const logLabel = /^(?:(?:تقرير )?سجل (?:دخول )?المستخدمين|تقرير تسجيل دخول المستخدمين)$/;
  const columnLabels = {
    name: /^(?:الاسم(?: الكامل)?|اسم (?:الطالب(?:ة)?|المستخدم|المعلم(?:ة)?)(?: الكامل)?|الطالب(?:ة)?|المعلم(?:ة)?)$/,
    student: teachersOnly ? /^(?:اسم )?المعلم(?:ة)?(?: الكامل)?$/ : /^(?:اسم )?الطالب(?:ة)?(?: الكامل)?$/,
    role: /^(?:الدور|نوع المستخدم|دور المستخدم|نوع الحساب|الصفة)$/,
    classroom: /^(?:(?:اسم )?الفصل(?: المدرسي)?|الشعبة)$/,
    identity: /^(?:رقم المستخدم|اسم المستخدم للدخول)$/,
    national: /^(?:رقم (?:الهوية(?: الوطنية)?|هوية الطالب|الاقامة)(?:\s*\/\s*الاقامة)?|(?:رقم )?السجل المدني)$/,
    latest: /^(?:(?:تاريخ|وقت|تاريخ ووقت) )?اخر (?:تسجيل )?دخول(?: الى (?:المنصة|النظام)| للمنصة)?$/,
    event: /^(?:تاريخ|وقت|تاريخ ووقت) (?:تسجيل )?الدخول(?: الى (?:المنصة|النظام)| للمنصة)?$/,
  };
  const empty = /^(?:لم يسجل الدخول(?: سابقا)?|لم يتم تسجيل الدخول(?: سابقا)?|لا يوجد (?:سجل |تسجيل )?دخول)$/;
  const riyadh = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' });
  const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'Asia/Riyadh', year: 'numeric', month: 'numeric', day: 'numeric' });
  const dayMs = 86400000;
  const gregorianMonths = ['يناير', 'فبراير', 'مارس', 'ابريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس', 'سبتمبر', 'اكتوبر', 'نوفمبر', 'ديسمبر'];
  const hijriMonths = ['محرم', 'صفر', 'ربيع الاول', 'ربيع الاخر', 'جمادى الاولى', 'جمادى الاخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  const gregorianDay = date => {
    const fields = Object.fromEntries(riyadh.formatToParts(date).map(part => [part.type, part.value]));
    return `${fields.year}-${fields.month}-${fields.day}`;
  };
  function fromHijri(year, month, day) {
    if (month < 1 || month > 12 || day < 1 || day > 30) return '';
    let min = Math.floor(Date.UTC(Math.floor((year - 1) * .970224 + 621.57), 0, 1) / dayMs);
    let max = min + 820;
    const wanted = year * 10000 + month * 100 + day;
    while (min <= max) {
      const middle = Math.floor((min + max) / 2);
      const date = new Date(middle * dayMs + 12 * 3600000);
      const parts = Object.fromEntries(hijri.formatToParts(date).map(part => [part.type, part.value]));
      const key = Number(parts.year) * 10000 + Number(parts.month) * 100 + Number(parts.day);
      if (key === wanted) return gregorianDay(date);
      if (key < wanted) min = middle + 1;
      else max = middle - 1;
    }
    return '';
  }
  function readDate(value, preferMonthFirst = false) {
    const text = clean(value);
    const iso = text.match(/(?:^|\s)((?:20|14)\d{2})[-/](\d{1,2})[-/](\d{1,2})(?=$|[ T،,هم])/);
    const local = text.match(/(?:^|\s)(\d{1,2})[/.-](\d{1,2})[/.-]((?:20|14)\d{2})(?=$|[\s،,هم])/);
    const named = [...text.matchAll(/(?:^|[\s–—-])(\d{1,2})\s*\/\s*([\p{L}]+(?:\s+[\p{L}]+){0,2})\s*\/\s*((?:20|14)\d{2})(?=$|[\s،,هم])/gu)];
    const namedGregorian = named.find(([, , month, year]) => year.startsWith('20') && gregorianMonths.includes(month));
    const namedHijri = named.find(([, , month, year]) => year.startsWith('14') && hijriMonths.includes(month));
    const monthFirst = local && (Number(local[2]) > 12 || (Number(local[1]) <= 12 && preferMonthFirst));
    const parts = namedGregorian ? [namedGregorian[3], String(gregorianMonths.indexOf(namedGregorian[2]) + 1), namedGregorian[1]]
      : iso ? iso.slice(1)
      : local ? [local[3], monthFirst ? local[1] : local[2], monthFirst ? local[2] : local[1]]
      : namedHijri ? [namedHijri[3], String(hijriMonths.indexOf(namedHijri[2]) + 1), namedHijri[1]] : null;
    if (!parts) return '';
    if (parts[0].startsWith('14')) return fromHijri(...parts.map(Number));
    const date = parts.map(part => part.padStart(2, '0')).join('-');
    const midnight = new Date(date + 'T00:00:00Z');
    if (!Number.isFinite(+midnight) || midnight.toISOString().slice(0, 10) !== date) return '';
    if (!namedGregorian && iso && /T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
      const timestamp = new Date(text);
      if (!Number.isFinite(+timestamp)) return '';
      return gregorianDay(timestamp);
    }
    return date;
  }
  const children = node => [...(node.cells ?? node.querySelectorAll('[role="columnheader"], [role="cell"], [role="gridcell"], [role="rowheader"]'))];
  const studentRole = teachersOnly ? /^(?:(?:ال)?معلم(?:ة|ون|ين|ات)?)(?:$|[\s/،])/
    : /^(?:(?:ال)?طالب(?:ة)?|(?:ال)?طلاب|(?:ال)?طالبات)(?:$|[\s/،])/;
  const roleField = /^(?:(?:selected|user)?role(?:code|id|type)?|usertype)$/i;
  function readNative(doc, roleConfirmed = false) {
    for (const table of doc.querySelectorAll('table, [role="table"], [role="grid"]')) {
      const rows = [...(table.rows ?? table.querySelectorAll('[role="row"]'))];
      const header = rows.find(row => (row.parentElement?.tagName === 'THEAD'
        || children(row).some(cell => cell.tagName === 'TH' || cell.getAttribute('role') === 'columnheader'))
        && children(row).some(cell => columnLabels.name.test(label(cell.textContent)))
        && children(row).some(cell => columnLabels.latest.test(label(cell.textContent)) || columnLabels.event.test(label(cell.textContent))));
      if (!header) continue;
      const headers = children(header).map(cell => label(cell.textContent));
      const column = key => headers.findIndex(value => columnLabels[key].test(value));
      const name = column('name');
      const role = column('role');
      if (role < 0 && !roleConfirmed && !columnLabels.student.test(headers[name])) {
        const roleControl = [...doc.querySelectorAll('select[name], select[id]')].find(select =>
          roleField.test((select.name || select.id).replace(/[-_]/g, ''))
          && studentRole.test(label(select.selectedOptions[0]?.textContent)));
        if (!roleControl) continue;
      }
      const latest = column('latest');
      const stamp = latest >= 0 ? latest : column('event');
      const national = column('national');
      const identity = national >= 0 ? national : column('identity');
      const classroomColumn = column('classroom');
      const body = table.tBodies ? [...table.tBodies].flatMap(body => [...body.rows]) : rows;
      const orders = new Set(body.flatMap(row => {
        const sample = clean(children(row)[stamp]?.textContent);
        const match = sample.match(/(?:^|\s)(\d{1,2})[/.-](\d{1,2})[/.-](?:20|14)\d{2}\b/);
        if (!match || (Number(match[1]) > 12) === (Number(match[2]) > 12)) return [];
        return [Number(match[2]) > 12 ? 'mdy' : 'dmy'];
      }));
      const monthFirst = orders.size === 1 && orders.has('mdy');
      const values = body.flatMap(row => {
        const cells = children(row);
        if (row === header || cells.length !== headers.length || cells.some(cell => (cell.colSpan ?? Number(cell.getAttribute('aria-colspan') || 1)) !== 1)) return [];
        if (role >= 0 && !studentRole.test(label(cells[role].textContent))) return [];
        const student = cells[name].textContent.trim();
        if (!student) return [];
        const classroom = cells[classroomColumn]?.textContent.trim() ?? '';
        const key = clean(cells[identity]?.textContent);
        const display = cells[stamp].textContent.trim();
        const rawDate = [cells[stamp].querySelector('time[datetime]')?.getAttribute('datetime'),
          cells[stamp].getAttribute('data-order'), cells[stamp].getAttribute('data-date'), display, cells[stamp].getAttribute('title')];
        const stampDate = rawDate.map(value => ({ value, date: readDate(value, monthFirst) })).find(entry => entry.date);
        return [{ student, classroom, key, nationalKey: national >= 0 ? key : '', display: display || stampDate?.value || '', date: stampDate?.date ?? '',
          latest: latest >= 0, never: latest >= 0 && empty.test(clean(display)) }];
      });
      return values;
    }
    return null;
  }

  function sameOrigin(href, base) {
    const url = href && URL.parse(href, base);
    return url && url.origin === location.origin && !url.username && !url.password ? url : null;
  }
  const linkFields = ['href', 'data-href', 'data-url', 'data-link', 'data-action-url', 'action', 'formaction'];
  function urlsOn(control, base) {
    const values = linkFields.map(field => control.getAttribute(field));
    for (const [, value] of (control.getAttribute('onclick') ?? '').matchAll(/['"]([^'"]+)['"]/g)) values.push(value);
    return values.filter(value => value && /^(?:https:\/\/|\/[^/]|\.\.?\/)/i.test(value)).map(value => sameOrigin(value, base)).filter(Boolean);
  }
  const nativePagePath = /\/UserLog(?:\/|$)/i;
  const schoolId = value => [...value.searchParams].find(([name]) => name.toLowerCase() === 'schoolid')?.[1];
  const nativeAction = /^\/(?:[^/]+\/)?UserLog\/GetUserLogs\/([^/]+)\/?$/i;
  const nativeReport = /^(\/(?:[^/]+\/)?UserLog)\/(?:Index\/)?([^/]+)\/?$/i;
  const validScope = /^(?:\d+|[\w%+=.~-]{8,180})$/;
  function nativeLink() {
    const base = new URL(location.href);
    const selected = schoolId(base);
    const options = new Map();
    for (const control of document.querySelectorAll('a[href], [data-href], [data-url], [data-link], [data-action-url], [onclick]')) {
      for (const url of urlsOn(control, base)) {
        if (!nativePagePath.test(url.pathname) || nativeAction.test(url.pathname) || (selected && schoolId(url) && selected !== schoolId(url))) continue;
        if (selected && !schoolId(url)) url.searchParams.set('SchoolId', selected);
        if (url.href !== base.href) options.set(url.href, url);
      }
    }
    return options.size === 1 ? options.values().next().value : null;
  }
  const onNativePage = () => (nativePagePath.test(location.pathname) && !nativeAction.test(location.pathname))
    || logLabel.test(label(document.title.split(/[|–]/).at(-1)))
    || [...document.querySelectorAll('h1,h2,h3,h4')].some(node => logLabel.test(label(node.textContent)));

  async function readDocument(url, signal) {
    const response = await fetch(url, { credentials: 'same-origin', redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
    if (!response.ok) throw new Error('تعذّر فتح سجل المستخدمين من مدرستي.');
    return new DOMParser().parseFromString(await response.text(), 'text/html');
  }

  function roleOptions(doc) {
    return [...doc.querySelectorAll('select[name], select[id]')].filter(select =>
      roleField.test((select.name || select.id).replace(/[-_]/g, ''))).flatMap(select =>
      [...select.options].filter(option => studentRole.test(label(option.textContent)) && !option.disabled && /^[\w-]{1,40}$/.test(option.value.trim()))
        .map(option => ({ select, option })));
  }

  function loginSource(doc, page, parentRole) {
    const roleCodes = new Set(roleOptions(doc).map(({ option }) => option.value.trim()));
    if (!roleCodes.size && parentRole) roleCodes.add(parentRole);
    if (roleCodes.size !== 1) return null;
    const route = page.pathname.match(nativeReport);
    const scope = route && validScope.test(route[2]) ? route[2] : null;
    const allowed = url => nativeAction.test(url.pathname) && !url.search
      && (!scope || nativeAction.exec(url.pathname)[1] === scope);
    const urls = [...doc.querySelectorAll('[data-url], [data-action-url], form[action], a[href*="GetUserLogs" i], [onclick*="GetUserLogs" i]')]
      .flatMap(node => urlsOn(node, page)).filter(allowed);
    for (const script of doc.querySelectorAll('script:not([src])')) {
      const text = script.textContent.replace(/\\\//g, '/');
      for (const [, value] of text.matchAll(/['"]((?:https:\/\/[^/\s'"]+)?\/(?:[^/'"\s]+\/)?UserLog\/GetUserLogs\/[^/'"\s?#]+\/?)['"]/gi)) {
        const url = sameOrigin(value, page);
        if (url && allowed(url)) urls.push(url);
      }
    }
    for (const entry of doc.defaultView?.performance?.getEntriesByType('resource') ?? []) {
      if (entry.initiatorType !== 'fetch' && entry.initiatorType !== 'xmlhttprequest') continue;
      const url = sameOrigin(entry.name, page);
      if (url && allowed(url)) urls.push(url);
    }
    const paths = new Map(urls.map(url => [url.pathname.replace(/\/$/, ''), url]));
    if (paths.size > 1) return null;
    const url = paths.values().next().value ?? (scope && sameOrigin(`${route[1]}/GetUserLogs/${scope}`, page));
    return url ? { url, roleCode: roleCodes.values().next().value } : null;
  }

  async function readLoginBatch(source, page, signal) {
    const body = new FormData();
    body.set('roleCode', source.roleCode);
    body.set('page', String(page));
    const response = await fetch(source.url, { method: 'POST', body, credentials: 'same-origin', redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
    if (!response.ok) throw new Error('تعذّر جلب صفحة من سجل المستخدمين.');
    const payload = await response.json();
    if (typeof payload?.html !== 'string' || payload.html.length > 2000000) throw new Error('لم ترجع مدرستي جدول سجل الدخول.');
    const doc = new DOMParser().parseFromString(payload.html, 'text/html');
    const message = clean(doc.body?.textContent);
    const totalPages = Number(payload.totalPages);
    const rows = !message || /^(?:لا توجد (?:بيانات|نتائج|سجلات)(?: مطابقة)?|لم يتم العثور على (?:نتائج|سجلات|بيانات))\.?$/.test(message)
      ? [] : readNative(doc, Boolean(readerRole));
    return { rows, totalPages };
  }

  async function readLoginBatches(source, signal) {
    const rows = [];
    const seen = new Set();
    let incomplete = false;
    let advertised = 0;
    for (let page = 0; page <= 200; page += 1) {
      signal.throwIfAborted();
      let batch;
      try {
        const result = await readLoginBatch(source, page, signal);
        batch = result.rows;
        if (readerRole && Number.isSafeInteger(result.totalPages) && result.totalPages > 0) advertised = result.totalPages;
      } catch (error) {
        signal.throwIfAborted();
        if (page === 0) continue;
        if (!seen.size) throw error;
        incomplete = true;
        break;
      }
      if (!batch?.length) {
        if (page === 0) continue;
        if (!batch && !seen.size) throw new Error('لم تظهر أعمدة سجل الدخول في نتائج مدرستي.');
        if (!batch || (advertised && seen.size < advertised)) incomplete = true;
        break;
      }
      const key = JSON.stringify(batch.map(row => [row.key, row.student, row.display]));
      if (seen.has(key)) {
        if (page === 1) continue;
        incomplete = true;
        break;
      }
      seen.add(key);
      rows.push(...batch);
      if (advertised && seen.size >= advertised) break;
      if (page === 200) incomplete = true;
    }
    return { rows, incomplete };
  }

  async function findResults(doc, page, signal, readFrames = true) {
    const source = loginSource(doc, page);
    if (source) return { source };
    const roles = new Set(roleOptions(doc).map(({ option }) => option.value.trim()));
    const parentRole = roles.size === 1 ? roles.values().next().value : null;
    const rows = readNative(doc);
    let visible = rows === null ? null : { doc, page, rows };
    for (const frame of [...doc.querySelectorAll('iframe[src]')].slice(0, 6)) {
      const target = sameOrigin(frame.getAttribute('src'), page);
      if (!target || target.href === page.href) continue;
      const live = frame.contentDocument;
      const actual = sameOrigin(live?.URL, target);
      if (actual) {
        const source = loginSource(live, actual, parentRole);
        if (source) return { source };
        const rows = readNative(live);
        if (rows !== null && (!visible || rows.length > visible.rows.length)) visible = { doc: live, page: actual, rows };
      }
      const labelled = [frame.title, frame.getAttribute('aria-label')].some(value => logLabel.test(label(value)));
      if (!readFrames || (live && actual) || (!labelled && !/(?:report|userlog|loginhistory)/i.test(target.pathname))) continue;
      try {
        const nested = await readDocument(target, signal);
        const source = loginSource(nested, target, parentRole);
        if (source) return { source };
        const rows = readNative(nested);
        if (rows !== null && (!visible || rows.length > visible.rows.length)) visible = { doc: nested, page: target, rows };
      } catch {
        signal.throwIfAborted();
      }
    }
    return visible;
  }

  function nextPageControl(doc) {
    const pagers = '[class*="pagination" i], [id*="pagination" i], .pager, .rgPager, [aria-label*="صفح"]';
    const controls = [...new Set([...doc.querySelectorAll('a[rel="next"]'),
      ...[...doc.querySelectorAll(pagers)].flatMap(pager => [...pager.querySelectorAll('a,button,[role="button"]')])])];
    const enabled = node => !node.closest('[disabled], [aria-disabled="true"], .disabled, [hidden]');
    const next = controls.find(node => enabled(node) && (node.rel === 'next' || node.matches('.next a, .next button, .rgPageNext') ||
      [node.textContent, node.title, node.getAttribute('aria-label')].some(value => /^(?:التالي(?:ة)?|الصفحة التالية|next)$/i.test(label(value)))));
    if (next) return next;
    for (const pager of doc.querySelectorAll(pagers)) {
      const active = pager.querySelector('[aria-current="page"], .active, .rgCurrentPage');
      const page = Number(clean(active?.textContent));
      if (!page) continue;
      const numericNext = [...pager.querySelectorAll('a,button,[role="button"]')]
        .find(node => enabled(node) && clean(node.textContent) === String(page + 1));
      if (numericNext) return numericNext;
    }
    return null;
  }

  async function readLiveReport(url, signal) {
    if (!nativePagePath.test(url.pathname) || nativeAction.test(url.pathname)) return null;
    const frame = document.createElement('iframe');
    frame.className = 'taqareeri-schedule-frame';
    frame.title = 'سجل المستخدمين في مدرستي';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.src = url.href;
    document.body.append(frame);
    const acted = new WeakSet();
    let stopAt = performance.now() + 10000;
    const limit = performance.now() + 90000;
    const rows = [];
    const visited = new Set();
    let previous = '';
    let reportPage;
    try {
      while (performance.now() < Math.min(stopAt, limit)) {
        signal.throwIfAborted();
        const doc = frame.contentDocument;
        const current = sameOrigin(doc?.URL, url);
        if (current && nativePagePath.test(current.pathname) && (!schoolId(url) || !schoolId(current) || schoolId(url) === schoolId(current))
            && doc.readyState !== 'loading') {
          const result = await findResults(doc, current, signal, false);
          if (result?.source) return result;
          const options = roleOptions(doc);
          const [choice] = options;
          if (options.length === 1 && !acted.has(choice.select)) {
            acted.add(choice.select);
            if (!choice.option.selected) {
              choice.select.value = choice.option.value;
              choice.select.dispatchEvent(new Event('change', { bubbles: true }));
            }
            const action = [...doc.querySelectorAll('button[type="button"], input[type="button"]')].find(button =>
              !button.disabled && /^(?:بحث|عرض(?: السجل| النتائج| التقرير)?)$/.test(label(button.value || button.textContent)));
            action?.click();
          } else if (result?.rows.length) {
            const key = JSON.stringify(result.rows.map(row => [row.key, row.student, row.display]));
            if (key !== previous && !visited.has(key)) {
              visited.add(key);
              previous = key;
              reportPage = result.page;
              rows.push(...result.rows);
              const next = nextPageControl(result.doc);
              if (!next) return { page: result.page, batches: { rows, incomplete: false } };
              const href = next.getAttribute('href');
              const link = sameOrigin(href, result.page);
              if (href && !link && !/^javascript:\s*(?:void\(0\);?|;?)$/i.test(href)) break;
              if (link && (link.pathname !== result.page.pathname || (schoolId(link) && schoolId(link) !== schoolId(result.page)))) {
                break;
              }
              if (next.closest('form') && next.matches('button:not([type]), button[type="submit"], input[type="submit"]')) {
                break;
              }
              if (visited.size >= 200) break;
              next.click();
              stopAt = performance.now() + 10000;
            }
          }
        }
        await new Promise(resolve => setTimeout(resolve, 220));
      }
      return rows.length ? { page: reportPage, batches: { rows, incomplete: true } } : null;
    } finally {
      frame.remove();
    }
  }

  async function readPages(signal) {
    const anchor = nativeLink();
    const schoolKey = readerRole && !anchor && !onNativePage() ? school.selectedSchoolId() : '';
    const url = onNativePage() ? new URL(location.href) : anchor || (validScope.test(schoolKey)
      ? new URL('/SchoolManagmentReports/UserLog/Index/' + schoolKey, location.origin) : null);
    if (!url) throw new Error('افتح «سجل المستخدمين» من تقارير المدرسة، واعرض النتائج، ثم افتح خدمات تقاريري من الصفحة نفسها.');
    let page = url;
    const seen = new Set();
    const rows = [];
    let incomplete = false;
    let reportPage;
    let scope;
    while (page && !seen.has(page.href) && seen.size < 200) {
      let result;
      try {
        const doc = page.href === location.href ? document : await readDocument(page, signal);
        result = await findResults(doc, page, signal);
      } catch {
        signal.throwIfAborted();
      }
      if (!seen.size && !result?.source) {
        const next = result && nextPageControl(result.doc);
        const href = next?.getAttribute('href');
        if (!result || (next && (!href || /^#|^javascript:/i.test(href))) || result.rows.every(row => !row.date && !row.never)) {
          result = await readLiveReport(nativePagePath.test(page.pathname) ? page : result?.page ?? page, signal) ?? result;
        }
      }
      if (!result) {
        if (!seen.size) throw new Error(teachersOnly
          ? 'لم يظهر سجل المعلمين. افتح «سجل المستخدمين» في مدرستي واختر دور المعلمين ثم اعرض النتائج.'
          : 'لم تُرجع صفحة السجل جدول آخر دخول. افتح سجل المستخدمين في مدرستي واختر دور الطلاب واضغط عرض النتائج، ثم اقرأ السجل من نفس الصفحة.');
        incomplete = true;
        break;
      }
      if (result.source || result.batches) {
        const batches = result.batches ?? await readLoginBatches(result.source, signal);
        scope = result.source?.url.pathname.match(nativeAction)?.[1] ?? result.page?.pathname.match(nativeReport)?.[2];
        rows.push(...batches.rows);
        incomplete ||= batches.incomplete;
        seen.add(page.href);
        page = null;
        break;
      }
      const { doc, page: resultsPage } = result;
      reportPage ??= resultsPage;
      seen.add(page.href);
      seen.add(resultsPage.href);
      rows.push(...result.rows);
      const next = nextPageControl(doc);
      const href = next?.getAttribute('href');
      const link = href && !/^#|^javascript:/i.test(href) ? sameOrigin(href, resultsPage) : null;
      if (link && schoolId(reportPage) && !schoolId(link)) link.searchParams.set('SchoolId', schoolId(reportPage));
      const valid = link?.pathname === reportPage.pathname && schoolId(link) === schoolId(reportPage) && !seen.has(link.href);
      if (next && !valid) incomplete = true;
      page = valid ? link : null;
    }
    if (!seen.size && incomplete) throw new Error('تعذّر فتح سجل المستخدمين من مدرستي.');
    const unique = new Map();
    const withoutIdentity = [];
    const uncertainEvents = new Map();
    for (const row of rows) {
      if (!row.key || /^[-–—]+$/.test(row.key)) {
        if (row.latest) withoutIdentity.push(row);
        else {
          // A repeated name in an event list does not uniquely identify a distinct student.
          const nameKey = `${clean(row.student)}\u0000${clean(row.classroom)}`;
          uncertainEvents.set(nameKey, uncertainEvents.has(nameKey) ? null : row);
        }
        continue;
      }
      const prior = unique.get(row.key);
      if (!prior || row.date > prior.date || (!prior.date && row.never && !prior.never)) unique.set(row.key, row);
    }
    const eventRows = [...uncertainEvents.values()].filter(Boolean);
    scope ??= reportPage?.pathname.match(nativeReport)?.[2];
    return { rows: [...unique.values(), ...withoutIdentity, ...eventRows],
      incomplete: incomplete || Boolean(page) || eventRows.length !== uncertainEvents.size,
      scope: validScope.test(scope) ? scope : null };
  }

  function states(row, today, term) {
    const usable = row.date && row.date <= today;
    const todayState = usable && row.date === today ? 'yes' : row.never || usable && row.latest ? 'no' : 'unknown';
    const termState = !term ? 'unknown' : usable && row.date >= term.start && row.date <= term.end ? 'yes'
      : row.never || usable && row.latest && row.date < term.start ? 'no' : 'unknown';
    return { today: todayState, term: termState };
  }

  function matchRoster(result, roster, today, term) {
    // The same full name may be spaced differently in the roster and the login log.
    const name = value => clean(value).replace(/ى/g, 'ي').replace(/\s/g, '');
    const identity = value => /^\d{10}$/.test(clean(value)) ? clean(value) : '';
    const count = values => {
      const counts = new Map();
      for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
      return counts;
    };
    if (!roster.records.length) {
      return { rows: result.rows.map(row => ({ ...row, ...states(row, today, term) })), unmatched: 0 };
    }
    const loginRows = result.rows.map(row => ({ row, name: name(row.student), id: identity(row.nationalKey) }));
    const students = roster.records.map(record => ({ record, name: name(record.name), id: identity(record.key) }));
    const studentNames = count(students.map(student => student.name));
    const studentIds = count(students.map(student => student.id));
    const loginNames = count(loginRows.map(login => login.name));
    const loginIds = count(loginRows.map(login => login.id));
    const byId = new Map(loginRows.filter(login => login.id).map(login => [login.id, login]));
    const byName = new Map(loginRows.map(login => [login.name, login]));
    const matched = new Set();
    const resolved = students.map(student => {
      let login = student.id && studentIds.get(student.id) === 1 && loginIds.get(student.id) === 1 ? byId.get(student.id) : null;
      if (!login && studentNames.get(student.name) === 1 && loginNames.get(student.name) === 1) {
        const candidate = byName.get(student.name);
        if (!candidate.id || (!student.id && !studentIds.has(candidate.id))) login = candidate;
      }
      if (login) matched.add(login);
      return { record: student.record, login };
    });
    const unmatched = loginRows.length - matched.size;
    const rows = resolved.map(({ record, login }) => {
      const row = login?.row;
      const state = row ? states(row, today, term) : { today: 'no', term: 'unknown' };
      return { student: record.name, classroom: record.classroom || row?.classroom || '', display: row?.display || '', ...state };
    });
    return { rows, unmatched };
  }
  function orderByDailyLogin(rows) {
    const rank = { yes: 0, no: 1, unknown: 2 };
    return rows.toSorted((left, right) => rank[left.today] - rank[right.today]);
  }
  const stateLabel = { yes: 'دخل', no: 'لم يُسجّل دخول', unknown: 'غير متحقق' };
  const filters = [
    ['', 'الكل'], ['today:yes', 'دخلوا اليوم'], ['today:no', 'بلا دخول اليوم'],
    ['term:yes', 'دخلوا خلال الفصل'], ['term:no', 'بلا دخول خلال الفصل'],
    ['today:unknown', 'دخول اليوم غير متحقق'], ['term:unknown', 'دخول الفصل غير متحقق'],
  ];
  const metrics = [
    ['total', 'الطلاب المقروءون'], ['today', 'دخلوا اليوم'], ['term', 'دخلوا خلال الفصل'], ['rate', 'الدخول اليوم من الحالات المتحققة'],
  ];
  function printSummary(rows, rosterIncomplete) {
    const entered = rows.filter(row => row.today === 'yes').length;
    const absent = rows.filter(row => row.today === 'no').length;
    const known = entered + absent;
    return [
      ['عدد الطلاب الذين سجّلوا الدخول', entered],
      ['عدد الطلاب الذين لم يسجّلوا الدخول', rosterIncomplete ? '—' : absent],
      ['إجمالي عدد الطلاب', rosterIncomplete ? '—' : rows.length],
      ['الدخول اليوم من الحالات المتحققة', !rosterIncomplete && known ? `${Math.round(entered * 100 / known)}%` : '—'],
    ];
  }
  const columnWidths = `
    .student-login-table { table-layout: fixed; }
    .student-login-table th:first-child { width: 3em; padding-inline: 3px; }
    .student-login-table th:nth-child(3) { width: 15%; }
    .student-login-table th:nth-child(4) { width: 19%; }
    .student-login-table th:nth-child(5) { width: 27%; }
  `;
  if (readerRole) return readPages;

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    #student-login { width: min(1180px, calc(100vw - 24px)); background: #f4f8f6; }
    #student-login .login-top { display: flex; align-items: center; justify-content: space-between; gap: 16px;
      padding: 20px 26px; background: #fff; color: #143c40; border-bottom: 1px solid #dae8e3; }
    #student-login .login-top h1 { font-size: clamp(17px, 3.5vw, 25px); }
    #student-login .login-top button { background: #eef6f3; color: #174c46; border-color: #c9e0d8; }
    #student-login .login-content { display: grid; gap: 14px; padding: 18px clamp(12px, 3vw, 26px) 24px; }
    #student-login .login-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin: 0; }
    #student-login .login-metric { border: 1px solid #d5e6df; border-block-start: 3px solid #5a9f91; border-radius: 11px;
      padding: 13px 15px; background: #fff; display: grid; gap: 5px; min-width: 0; }
    #student-login .login-metric dt { color: #3f6360; font-weight: 600; }
    #student-login .login-metric dd { margin: 0; text-align: right; font-size: 27px; font-weight: 750; color: #135c51; font-variant-numeric: tabular-nums; }
    #student-login .login-metric:last-child { background: #143c40; border-color: #143c40; }
    #student-login .login-metric:last-child dt, #student-login .login-metric:last-child dd { color: #fff; }
    #student-login .login-actions { padding: 12px 14px; border: 1px solid #d5e6df; border-radius: 12px; background: #fff; }
    #student-login #student-login-status { margin: 10px 0 1px; color: #39615d; }
    #student-login progress { width: 100%; accent-color: #136b60; margin-top: 6px; }
    #student-login .login-results { display: grid; gap: 10px; }
    #student-login .login-filters { display: flex; flex-wrap: wrap; gap: 6px; }
    #student-login .login-filters button { border-radius: 20px; padding: 7px 11px; background: #fff; color: #244b48; }
    #student-login .login-filters button[aria-pressed="true"] { background: #d9f0e8; color: #104d43; border-color: #459381; font-weight: 700; }
    #student-login .login-filter-count { display: inline-block; margin-inline-start: 5px; padding: 0 6px; border-radius: 12px;
      font-variant-numeric: tabular-nums; background: #e7f4ef; color: #15544a; }
    #student-login .login-search { justify-content: space-between; }
    #student-login .login-search label { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
    #student-login .login-search input { width: min(260px, 58vw); }
    #student-login table { min-width: 690px; }
    #student-login table :is(th, td) { padding: 10px 12px; vertical-align: middle; }
    #student-login table :is(th, td):first-child { padding-inline: 3px; text-align: center; }
    ${columnWidths}
    @media (max-width: 660px) {
      #student-login .login-top { padding: 14px; }
      #student-login .login-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      #student-login .login-metric { padding: 9px 11px; }
      #student-login .login-metric dd { font-size: 22px; }
    }
  `);
  shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet];
  const dialog = document.createElement('dialog');
  dialog.id = 'student-login';
  dialog.dir = 'rtl';
  dialog.setAttribute('aria-labelledby', 'student-login-title');
  dialog.innerHTML = `<header class="login-top"><h1 id="student-login-title">${title}</h1><button id="student-login-close" type="button">إغلاق</button></header>
    <div class="login-content">
      <dl class="login-metrics" aria-label="ملخص الدخول">
        ${metrics.map(([key, label]) => `<div class="login-metric"><dt>${label}</dt><dd id="student-login-metric-${key}" dir="ltr">—</dd></div>`).join('')}
      </dl>
      <div class="login-actions">
        <div class="toolbar">
          <button class="primary" id="student-login-load" type="button">قراءة السجل</button>
          <button id="student-login-stop" type="button" hidden>إيقاف القراءة</button>
          <button id="student-login-print" type="button" disabled>حفظ PDF</button>
        </div>
        <p id="student-login-status" role="status">اعرض نتائج «سجل المستخدمين» من تقارير المدرسة، ثم اقرأ السجل.</p>
        <progress id="student-login-progress" aria-label="قراءة سجل الدخول" hidden></progress>
      </div>
      <div id="student-login-counts" class="counts" hidden></div>
      <div class="login-results" id="student-login-result" hidden>
        <div class="login-filters" id="student-login-filters" role="group" aria-label="عرض الطلاب حسب حالة الدخول">
          ${filters.map(([value, label]) => `<button type="button" data-filter="${value}" aria-pressed="${!value}">${label}<span class="login-filter-count"></span></button>`).join('')}
        </div>
        <div class="toolbar login-search">
          <label>بحث <input id="student-login-search" type="search" placeholder="الاسم أو الفصل"></label>
          <output id="student-login-visible" aria-live="polite"></output>
        </div>
        <div class="table-wrap">
          <table class="student-login-table" aria-label="دخول الطلاب إلى منصة مدرستي">
            <thead><tr><th scope="col">م</th><th scope="col">الطالب</th><th scope="col">الفصل</th><th scope="col">حالة اليوم</th><th scope="col">وقت الدخول الظاهر</th></tr></thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
    </div>`;
  shadow.append(dialog);
  const get = id => dialog.querySelector('#student-login-' + id);
  const status = get('status'), counts = get('counts'), body = dialog.querySelector('tbody');
  const buttons = [...get('filters').querySelectorAll('button[data-filter]')];
  let active, report, filter = '';
  function render() {
    const [field, state] = filter.split(':');
    const query = clean(get('search').value);
    const rows = report.rows.filter(row => (!field || row[field] === state)
      && (!query || clean(row.student + ' ' + row.classroom).includes(query)));
    const fragment = document.createDocumentFragment();
    rows.forEach((row, index) => {
      const line = fragment.appendChild(document.createElement('tr'));
      [index + 1, row.student, row.classroom || '—', stateLabel[row.today], row.display || row.date || '—']
        .forEach((text, index) => {
          const cell = line.insertCell();
          cell.textContent = text;
          if (index === 3) cell.className = ({ yes: 'async', no: 'unprepared', unknown: 'warning' })[row.today];
        });
    });
    body.replaceChildren(fragment);
    get('visible').textContent = rows.length ? `عرض ${rows.length} من ${report.rows.length}` : 'لا توجد نتائج مطابقة';
    get('print').disabled = !rows.length || Boolean(active);
  }
  get('load').addEventListener('click', async () => {
    if (active) return;
    const operation = new AbortController();
    active = operation;
    report = null;
    get('load').disabled = get('print').disabled = true;
    get('result').hidden = true;
    for (const [key] of metrics) get('metric-' + key).textContent = '—';
    get('stop').hidden = get('progress').hidden = false;
    status.textContent = 'جاري قراءة سجل دخول الطلاب…';
    try {
      const today = school.localDate();
      const calendar = chrome.runtime.sendMessage({ type: 'taqareeri:weekly-calendar' }).catch(() => null);
      const result = await readPages(operation.signal);
      status.textContent = 'جاري قراءة أسماء الطلاب وفصولهم…';
      const roster = await listStudents(operation.signal, result.scope).catch(() => ({ records: [], incomplete: true }));
      const { term } = await calendar ?? {};
      operation.signal.throwIfAborted();
      const { rows, unmatched } = matchRoster(result, roster, today, term);
      const knownToday = rows.filter(row => row.today !== 'unknown').length;
      const enteredToday = rows.filter(row => row.today === 'yes').length;
      get('metric-total').textContent = rows.length;
      get('metric-today').textContent = enteredToday;
      get('metric-term').textContent = term ? rows.filter(row => row.term === 'yes').length : '—';
      get('metric-rate').textContent = !roster.incomplete && knownToday ? `${Math.round(enteredToday * 100 / knownToday)}%` : '—';
      get('metric-rate').closest('.login-metric').title = 'النسبة من الطلاب الذين أمكن التحقق من حالة دخولهم اليوم';
      for (const button of buttons) {
        const [field, state] = button.dataset.filter.split(':');
        button.querySelector('span').textContent = field ? rows.filter(row => row[field] === state).length : rows.length;
      }
      const badges = [`الطلاب المقروءون · ${rows.length}`,
        ...[['today', 'اليوم'], ...(term ? [['term', 'الفصل الدراسي']] : [])].flatMap(([field, caption]) =>
          Object.entries(stateLabel).map(([state, value]) => `${caption} · ${value} · ${rows.filter(row => row[field] === state).length}`))];
      counts.replaceChildren(...badges.map(text => {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = text;
        return badge;
      }));
      report = { rows: orderByDailyLogin(rows), today, rosterIncomplete: roster.incomplete };
      get('result').hidden = false;
      status.textContent = [`تاريخ التقرير ${today}`, result.incomplete ? 'قُرئ جزء من صفحات السجل.' : '',
        roster.incomplete ? 'قراءة قائمة طلاب المدرسة وفصولهم غير مكتملة.' : '',
        unmatched ? `سجلات دخول تعذّرت مطابقتها · ${unmatched}` : '',
        rows.length && !knownToday ? 'لم تتأكد حالة الدخول لأي طالب في الصفحات المقروءة.' : '',
        term ? term.name : 'تعذّر تحديد الفصل الدراسي من التقويم الحالي.'].filter(Boolean).join(' · ');
    } catch (error) {
      status.textContent = operation.signal.aborted ? 'أُوقفت القراءة.' : error.message;
    } finally {
      active = null;
      get('load').disabled = false;
      get('stop').hidden = get('progress').hidden = true;
      if (report) render();
    }
  });
  for (const button of buttons) button.addEventListener('click', () => {
    filter = button.dataset.filter;
    for (const tab of buttons) tab.setAttribute('aria-pressed', String(tab === button));
    if (report) render();
  });
  get('search').addEventListener('input', () => { if (report) render(); });
  globalThis.TaqareeriReportWorkbook.bind(get('print'), () => globalThis.TaqareeriReportWorkbook.downloadTables(
    title, get('result'), [['تاريخ التقرير', report.today], ['تغطية القائمة', report.rosterIncomplete ? 'جزئية' : 'مكتملة']]), status);
  get('print').addEventListener('click', () => {
    if (!report) return;
    const printCounts = document.createElement('div');
    printCounts.className = 'counts';
    for (const [label, value] of printSummary(report.rows, report.rosterIncomplete)) {
      const badge = document.createElement('span');
      badge.textContent = `${label} · ${value}`;
      printCounts.append(badge);
    }
    const printStyles = `
      table :is(th, td) { text-align: center; vertical-align: middle; }
      h1, p, .counts { text-align: center; }
      ${columnWidths}
    `;
    const summary = `تاريخ التقرير ${report.today}${report.rosterIncomplete ? ' · قراءة قائمة طلاب المدرسة وفصولهم غير مكتملة' : ''}`;
    if (!globalThis.TaqareeriPrint(get('result').querySelector('table'), printCounts, report.today, summary, title, printStyles)) {
      status.textContent = 'اسمح بفتح نافذة التقرير في Chrome.';
    }
  });
  get('stop').addEventListener('click', () => active?.abort());
  get('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => active?.abort());
  return () => dialog.showModal();
};
