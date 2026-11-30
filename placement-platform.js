globalThis.TaqareeriPlacementPlatform = (() => {
  const rosterPath = /^\/schoolstructure\/classrooms\/students\/[^/]+\/?$/i;
  const classPath = /^\/schoolstructure\/classrooms\/[^/]+\/[^/]+\/?$/i;
  const transferPath = /^\/schoolstructure\/classrooms\/[^/]+\/?$/i;
  const selection = /^UnAllocatedStudentList\[\d+\]\.IsSelected$/i;
  const normalize = text => String(text ?? '').normalize('NFKC')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[\u064b-\u065f\u0670\u0640\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[٠-٩۰-۹]/g, char => String(char.charCodeAt(0) & 15)).replace(/\s+/g, ' ').trim();
  const number = value => normalize(value).replace(/[\s-]/g, '');
  const identityLabel = '(?:رقم\\s*الطالب|(?:رقم\\s*)?(?:الهويه(?:\\s*الوطنيه)?|السجل\\s*المدني|الاقامه))(?:\\s*/\\s*(?:الاقامه|الهويه))?';
  const identity = new RegExp('^' + identityLabel + '$');
  const safeNumber = /^\d{8,14}$/;
  const pendingLabel = 'تعذّر تأكيد التسكين من قائمة الفصل';
  const saveLabel = /(?:اضافه|تسكين) الطلاب المحددين/;
  const recordSelector = 'tr, .card, .box, [data-student-name], [data-student-number], [data-national-id]';
  const identityFields = '[data-student-number], [data-national-id]';
  const forwardId = new RegExp(identityLabel + '\\s*[:：]?\\s*(\\d{8,14})(?!\\d)', 'g');
  const reverseId = new RegExp('(?<!\\d)(\\d{8,14})\\s*[:：]?\\s*' + identityLabel, 'g');
  const pagerLink = '.pagination a[href], .pager a[href], .pagedList a[href], .pagination-container a[href], [rel="next"][href]';
  const transferLabel = 'نقل الطلاب';

  function allowed(raw, base, pattern) {
    if (!raw) return null;
    const url = URL.parse(raw, base);
    if (url?.origin !== location.origin || url.username || url.password || !pattern.test(url.pathname)) return null;
    url.hash = '';
    return url;
  }

  const classId = url => url.pathname.replace(/\/$/, '').split('/').at(-1);
  const sameClass = (first, second) => classId(first).toLowerCase() === classId(second).toLowerCase();

  function labelledIds(record) {
    const ids = new Set([...record.querySelectorAll(identityFields)]
      .map(node => number(node.dataset.studentNumber ?? node.dataset.nationalId)).filter(value => safeNumber.test(value)));
    if (ids.size) return ids;
    const text = normalize(record.textContent);
    for (const match of [...text.matchAll(forwardId), ...text.matchAll(reverseId)]) ids.add(match[1]);
    return ids;
  }

  function checkboxRecord(box) {
    for (let node = box.parentElement; node && !node.matches('main, body, html, form'); node = node.parentElement) {
      if (node.querySelectorAll('input[type="checkbox"]').length !== 1 || node.matches('tr')) break;
      const ids = labelledIds(node);
      if (ids.size === 1) return { node, id: [...ids][0] };
    }
    return null;
  }

  function studentRows(doc, students, eligible = false, names = null) {
    const wanted = new Map(students.map(student => [student.id, student]));
    const found = new Map();
    const ambiguous = new Set();
    const rows = new Set(doc.querySelectorAll(recordSelector));
    const checkboxRecords = new Map();
    for (const box of doc.querySelectorAll('input[type="checkbox"]')) {
      const record = checkboxRecord(box);
      if (!record) continue;
      checkboxRecords.set(record.node, record.id);
      rows.add(record.node);
    }
    for (const row of rows) {
      if (row.closest('thead')) continue;
      const checkboxRecord = [...checkboxRecords.keys()].find(record => row.contains(record) || record.contains(row));
      const enclosingRow = row.closest('tr') ?? checkboxRecord ?? row.closest('.card, .box') ?? row;
      if (!eligible && [...enclosingRow.querySelectorAll('input[name]')].some(node => selection.test(node.name))) continue;
      const table = row.closest('table');
      const headers = table?.tHead?.rows[0]?.cells ?? table?.rows[0]?.cells;
      const index = [...headers ?? []].findIndex(cell => cell.tagName === 'TH' && identity.test(normalize(cell.textContent)));
      const labelled = row.getAttribute('data-student-number') ?? row.getAttribute('data-national-id') ?? checkboxRecords.get(row)
        ?? (index >= 0 && headers.length === row.cells?.length ? row.cells[index]?.textContent : null);
      const cells = [...row.cells ?? []].map(cell => normalize(cell.textContent));
      const card = !cells.length && (row.matches('.card, .box, [data-student-name]') || row.querySelector('input[type="checkbox"]'));
      const cardName = card ? normalize(row.dataset.studentName ?? row.querySelector('[data-name], .card-title, h3, h4, h5, h6')?.textContent) : '';
      const cardIds = card ? [...labelledIds(row)] : [];
      const candidates = labelled !== null ? [number(labelled)] : [...new Set([...cells.map(number).filter(value => safeNumber.test(value)), ...cardIds])];
      if (names?.has(cardName) && (row.hasAttribute('data-student-name') || row.querySelector('input[type="checkbox"]'))) {
        const records = names.get(cardName);
        records.set(enclosingRow, Boolean(records.get(enclosingRow) || candidates.some(value => safeNumber.test(value))));
      }
      const match = [...new Set(candidates)].find(id => wanted.has(id)
        && (labelled !== null || (candidates.length === 1
          && (cells.includes(normalize(wanted.get(id).name)) || cardName === normalize(wanted.get(id).name)))));
      if (!match) continue;
      // A data attribute inside a table row can identify the same record as the row.
      const record = enclosingRow;
      if (found.has(match) && found.get(match) !== record) ambiguous.add(match);
      found.set(match, record);
    }
    for (const id of ambiguous) found.delete(id);
    return found;
  }

  async function roster(url, students, signal, searchNames = null) {
    const ids = new Set();
    const studentPages = new Map();
    const nameMatches = new Map();
    const pages = new Map([[url.href, url]]);
    const seen = new Set();
    let first = null;
    while (pages.size && seen.size < 100) {
      const [href, page] = pages.entries().next().value;
      pages.delete(href);
      seen.add(href);
      const response = await fetch(page, { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]) });
      const actual = allowed(response.url, page, rosterPath);
      if (!response.ok || !actual || !sameClass(actual, url)) throw new Error('تعذّرت قراءة قائمة الطلاب في الفصل.');
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      first ??= doc;
      const names = searchNames && new Map([...searchNames].map(name => [name, new Map()]));
      for (const id of studentRows(doc, students, false, names).keys()) {
        ids.add(id);
        if (!studentPages.has(id)) studentPages.set(id, actual);
      }
      if (names) {
        for (const [name, records] of names) {
          if (!records.size) continue;
          const previous = nameMatches.get(name) ?? { count: 0, withId: false };
          nameMatches.set(name, { count: previous.count + records.size, withId: previous.withId || [...records.values()].some(Boolean) });
        }
      } else if (ids.size === students.length) break;
      for (const link of doc.querySelectorAll('a[href]')) {
        if (link.closest('.disabled, [aria-disabled="true"]')) continue;
        const next = allowed(link.getAttribute('href'), actual, rosterPath);
        if (!next || !sameClass(next, url) || seen.has(next.href)) continue;
        const numberedPage = [...next.searchParams].some(([key, value]) => /^(?:page|pageNumber|pageIndex|currentPage)$/i.test(key) && /^\d{1,4}$/.test(value));
        if (numberedPage || link.matches(pagerLink)) pages.set(next.href, next);
      }
    }
    return { ids, doc: first, nameMatches, studentPages, complete: !pages.size };
  }

  async function verifyChange(destination, students, signal, { source, initial = [] } = {}) {
    const verification = AbortSignal.any([signal, AbortSignal.timeout(25000)]);
    let confirmed = new Set(initial);
    for (const delay of [650, 1050, 1600, 2400, 3500, 4300, 5000]) {
      await new Promise(resolve => setTimeout(resolve, delay));
      if (verification.aborted) break;
      try {
        if (source) {
          const [after, previous] = await Promise.all([
            roster(destination, students, verification), roster(source, students, verification),
          ]);
          if (previous.complete) confirmed = new Set([...after.ids].filter(id => !previous.ids.has(id)));
        } else {
          const after = await roster(destination, students, verification);
          for (const id of after.ids) confirmed.add(id);
        }
        if (confirmed.size === students.length) break;
      } catch {
        if (verification.aborted) break;
        // A later read can confirm the change even if a roster request temporarily fails.
      }
    }
    return confirmed;
  }

  function addPage(doc, current) {
    const candidates = [...doc.querySelectorAll('a[href], [data-url], [data-href], [onclick]')].flatMap(node => {
      const labels = [node.textContent, node.title, node.getAttribute('aria-label')].map(value => normalize(value).replace(/^\+\s*/, ''));
      if (!labels.some(value => /^(?:اضافه (?:طالب|طلاب|الطلاب)|تسكين الطلاب)(?: للصف| للفصل(?: المدرسي)?| على الفصل(?: المدرسي)?)?$/.test(value))) return [];
      const routes = ['href', 'data-url', 'data-href'].map(key => node.getAttribute(key));
      for (const match of (node.getAttribute('onclick') ?? '').matchAll(/['"]([^'"]+)['"]/g)) routes.push(match[1]);
      return routes.flatMap(raw => {
        const url = allowed(raw, current, classPath);
        return url && sameClass(url, current) && !rosterPath.test(url.pathname)
          && !/delete|remove|unassign|cancel|disable|save|submit/i.test(url.pathname) ? [url.href] : [];
      });
    });
    const unique = [...new Set(candidates)];
    return unique.length === 1 ? new URL(unique[0]) : null;
  }

  function nativeForm(doc, classUrl) {
    const buttons = [...doc.querySelectorAll('button, input[type="submit"], input[type="button"], a[onclick], [role="button"]')]
      .filter(node => [node.textContent, node.value, node.title, node.getAttribute('aria-label')].some(value => saveLabel.test(normalize(value))));
    const candidates = [];
    for (const form of doc.forms) {
      const action = allowed(form.getAttribute('action'), doc.URL, classPath);
      if (!action || !sameClass(action, classUrl) || rosterPath.test(action.pathname)
          || /delete|remove|unassign|cancel|disable/i.test(action.pathname) || form.method !== 'post'
          || (form.target && form.target.toLowerCase() !== '_self')) continue;
      const classField = form.elements.namedItem('ClassRoomId');
      const aggregate = form.elements.namedItem('StudentIdsToAllocate');
      const seats = form.elements.namedItem('availableSeats');
      if (classField?.type !== 'hidden' || !classField.value || aggregate?.type !== 'hidden'
          || (seats?.type !== 'hidden' && ![...form.elements].some(control => selection.test(control.name)))) continue;
      const owned = buttons.filter(node => node.form === form && node.type === 'submit'
        && !node.hasAttribute('formaction') && !node.hasAttribute('formmethod') && !node.hasAttribute('formtarget'));
      candidates.push({ form, button: owned.length === 1 ? owned[0] : null, aggregate });
    }
    return candidates.length === 1 ? candidates[0] : null;
  }

  function openFrame(url, title) {
    const frame = document.createElement('iframe');
    frame.className = 'taqareeri-schedule-frame';
    frame.title = title;
    frame.tabIndex = -1;
    frame.src = url.href;
    document.body.append(frame);
    return frame;
  }

  async function prepare(url, students, signal) {
    const frame = openFrame(url, 'نموذج تسكين الطلاب');
    try {
      const deadline = performance.now() + 12500;
      let emptyForm = false;
      while (performance.now() < deadline) {
        signal.throwIfAborted();
        const doc = frame.contentDocument;
        const page = allowed(doc?.URL, url, classPath);
        const native = page && sameClass(page, url) && doc.readyState !== 'loading' ? nativeForm(doc, url) : null;
        if (native && !native.button && doc.readyState === 'complete') {
          // The portal renders the allocation form even when its student list has no submit button.
          emptyForm = true;
          const matches = studentRows(doc, students, true);
          if (!matches.size) {
            frame.remove();
            return { submitted: false, checkAssignment: students, reason: 'لم تظهر أسماء مطابقة ضمن الطلاب المتاحين للإضافة' };
          }
        }
        if (native?.button) {
          const matches = studentRows(doc, students, true);
          const choices = [...matches.entries()].flatMap(([id, row]) => {
            const boxes = [...row.querySelectorAll('input[type="checkbox"]')].filter(node => !node.matches(':disabled')
              && ((node.form === native.form && selection.test(node.name)) || (!node.form && node.value !== 'on' && node.value.trim())));
            return boxes.length === 1 ? [{ id, box: boxes[0] }] : [];
          });
          const matched = new Set(choices.map(choice => choice.id));
          const checkAssignment = students.filter(student => !matched.has(student.id));
          const available = native.form.elements.namedItem('availableSeats')?.value?.trim();
          const capacity = /^\d+$/.test(available ?? '') ? Number(available) : null;
          if (!choices.length || (capacity !== null && choices.length > capacity)) {
            frame.remove();
            return { submitted: false, checkAssignment, reason: choices.length ? 'المقاعد المتاحة أقل من عدد الطلاب المطابقين' : pendingLabel };
          }
          const selected = new Set(choices.map(choice => choice.box));
          const boxes = [...doc.querySelectorAll('input[type="checkbox"]')]
            .filter(node => !node.matches(':disabled') && (node.form === native.form || (!node.form && node.closest(recordSelector))));
          if (boxes.some(box => box.checked && !selected.has(box))) throw new Error('يحتوي النموذج على تحديدات سابقة.');
          if (native.aggregate.value.trim()) throw new Error('يحتوي النموذج على قائمة طلاب محددة مسبقًا.');
          for (const box of selected) if (!box.checked) box.click();
          if (boxes.some(box => box.checked !== selected.has(box)) || [...selected].some(box => !box.checked)) throw new Error('لم يثبت تحديد الطلاب في النموذج.');
          const external = [...selected].filter(node => node.form !== native.form);
          if (external.length) {
            const expected = new Set(external.map(node => node.value.trim()));
            const actual = native.aggregate.value.trim().replace(/^\[|\]$/g, '').split(/[,;\s]+/)
              .map(value => value.replace(/^["']|["']$/g, '')).filter(Boolean);
            if (actual.length !== expected.size || new Set(actual).size !== expected.size || actual.some(value => !expected.has(value))) {
              throw new Error('لم تُربط خانات البطاقات بقائمة الطلاب في نموذج الإضافة.');
            }
          }
          signal.throwIfAborted();
          if (native.button.disabled || native.button.getAttribute('aria-disabled') === 'true') {
            throw new Error('زر إضافة الطلاب بقي معطلًا بعد التحديد.');
          }
          native.button.click();
          return { submitted: true, checkAssignment, dispose: () => frame.remove() };
        }
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      if (emptyForm) throw new Error('ظهر نموذج الإضافة، وتعذّر العثور على زر إضافة الطلاب المحددين.');
      throw new DOMException('تعذّر التعرّف على نموذج مدرستي للتسكين.', 'PlacementFormMismatch');
    } catch (error) {
      frame.remove();
      throw error;
    }
  }

  async function place(room, students, signal) {
    const url = allowed(room.url, location.href, rosterPath);
    if (!url) throw new Error('رابط قائمة الفصل غير صالح.');
    const before = await roster(url, students, signal);
    const toAdd = students.filter(student => !before.ids.has(student.id));
    if (!toAdd.length) return { verified: students.length, newlyAdded: 0, review: [] };
    const target = addPage(before.doc, url);
    if (!target) return { verified: before.ids.size, newlyAdded: 0, review: toAdd, checkAssignment: toAdd,
      reason: 'تعذّر العثور على رابط إضافة الطلاب لهذا الفصل' };
    let operation;
    try {
      operation = await prepare(target, toAdd, signal);
    } catch (error) {
      signal.throwIfAborted();
      return { verified: before.ids.size, newlyAdded: 0, review: toAdd, checkAssignment: toAdd, reason: error.message };
    }
    if (!operation.submitted) return { verified: before.ids.size, newlyAdded: 0, review: toAdd,
      reason: operation.reason, checkAssignment: operation.checkAssignment };
    let confirmed;
    try {
      confirmed = await verifyChange(url, students, signal, { initial: before.ids });
    } finally { operation.dispose(); }
    return { verified: confirmed.size, newlyAdded: toAdd.filter(student => confirmed.has(student.id)).length,
      review: students.filter(student => !confirmed.has(student.id)), reason: pendingLabel,
      checkAssignment: operation.checkAssignment.filter(student => !confirmed.has(student.id)) };
  }

  async function findAssignments(rooms, students, uniqueNames, signal) {
    const names = new Set(students.map(student => normalize(student.name)).filter(name => uniqueNames.has(name)));
    const ids = new Map();
    const cards = new Map();
    let cursor = 0;
    let complete = true;
    await Promise.all(Array.from({ length: Math.min(5, rooms.length) }, async () => {
      while (cursor < rooms.length && !signal.aborted) {
        const room = rooms[cursor++];
        try {
          const url = allowed(room.url, location.href, rosterPath);
          if (!url) { complete = false; continue; }
          const result = await roster(url, students, signal, names);
          complete &&= result.complete;
          for (const id of result.ids) {
            if (!ids.has(id)) ids.set(id, []);
            ids.get(id).push({ ...room, studentPage: result.studentPages.get(id) });
          }
          for (const [name, match] of result.nameMatches) {
            const previous = cards.get(name);
            cards.set(name, { room, count: match.count + (previous?.count ?? 0), withId: match.withId || previous?.withId });
          }
        } catch { complete = false; }
      }
    }));
    return new Map(students.map(student => {
      const matches = ids.get(student.id) ?? [];
      if (matches.length) return [student.id, { rooms: matches, byName: false }];
      const card = cards.get(normalize(student.name));
      const unique = complete && !signal.aborted && card?.count === 1 && !card.withId;
      return [student.id, { rooms: unique ? [card.room] : [], byName: Boolean(unique) }];
    }));
  }

  function transferForm(doc, currentPage) {
    const buttons = [...doc.querySelectorAll('button, input[type="submit"]')]
      .filter(button => button.type === 'submit' && normalize(button.textContent || button.value) === transferLabel);
    const candidates = buttons.flatMap(button => {
      const form = button.form;
      const action = allowed(form?.getAttribute('action'), currentPage, transferPath);
      const room = form?.elements.namedItem('ClassRoomId');
      const selection = form?.elements.namedItem('StudentIds');
      const token = form?.elements.namedItem('__RequestVerificationToken');
      if (!action || form.method !== 'post' || (form.target && form.target.toLowerCase() !== '_self')
          || ['formaction', 'formmethod', 'formtarget'].some(attribute => button.hasAttribute(attribute))
          || !room?.value || room.type !== 'hidden' || selection?.type !== 'hidden' || !token?.value) return [];
      return [{ button, action, room, selection }];
    });
    return candidates.length === 1 ? candidates[0] : null;
  }

  function selectedIds(value) {
    return String(value ?? '').trim().replace(/^\[|\]$/g, '').split(/[,;\s]+/)
      .map(part => part.replace(/^["']|["']$/g, '')).filter(Boolean);
  }

  async function waitForFrame(frame, signal, read) {
    const deadline = performance.now() + 10000;
    while (performance.now() < deadline) {
      signal.throwIfAborted();
      const doc = frame.contentDocument;
      const result = doc && doc.readyState !== 'loading' ? read(doc) : null;
      if (result) return result;
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    return null;
  }

  async function move(source, target, students, signal) {
    const current = allowed(source.studentPage ?? source.url, location.href, rosterPath);
    const destination = allowed(target.url, location.href, rosterPath);
    if (!current || !destination || sameClass(current, destination)) return { ids: new Set(), reason: 'تعذّر تحديد الفصلين للنقل' };
    const frame = openFrame(current, 'نموذج نقل الطلاب');
    try {
      const ready = await waitForFrame(frame, signal, doc => {
        const page = allowed(doc.URL, current, rosterPath);
        const control = page && sameClass(page, current) ? transferForm(doc, page) : null;
        return control ? { doc, control } : null;
      });
      if (!ready) return { ids: new Set(), reason: 'تعذّر العثور على نموذج نقل الطلاب في الفصل الحالي' };
      const { doc, control } = ready;
      const records = studentRows(doc, students);
      const allBoxes = [...doc.querySelectorAll('input[type="checkbox"]')].filter(box => !box.matches(':disabled'));
      const chosen = new Set();
      const exposedIds = [];
      for (const row of records.values()) {
        const boxes = allBoxes.filter(box => row.contains(box));
        if (boxes.length !== 1) continue;
        const [box] = boxes;
        chosen.add(box);
        const explicit = (box.dataset.studentId ?? box.getAttribute('value') ?? '').trim();
        if (explicit && !/^(?:on|true|false)$/i.test(explicit)) exposedIds.push(explicit);
      }
      if (chosen.size !== students.length) {
        return { ids: new Set(), reason: 'تعذّر مطابقة خانات اختيار جميع الطلاب في الفصل الحالي' };
      }
      const previouslyChecked = new Set(allBoxes.filter(box => box.checked));
      const preselectedStudent = [...previouslyChecked].some(box => chosen.has(box) || box.form === control.button.form
        || checkboxRecord(box) || [...box.closest('table')?.tHead?.rows[0]?.cells ?? []]
          .some(cell => identity.test(normalize(cell.textContent))));
      if (selectedIds(control.selection.value).length || preselectedStudent) {
        return { ids: new Set(), reason: 'توجد أسماء محددة مسبقًا في نموذج نقل الطلاب' };
      }
      for (const box of chosen) box.click();
      await Promise.resolve();
      if (allBoxes.some(box => box.checked !== (chosen.has(box) || previouslyChecked.has(box)))
          || control.button.matches(':disabled,[aria-disabled="true"]')) {
        return { ids: new Set(), reason: 'تعذّر تأكيد تحديد الطلاب للنقل' };
      }
      // Some roster cards omit the checkbox value and let Madrasati populate the hidden list.
      const nativeIds = selectedIds(control.selection.value);
      const expected = new Set(nativeIds.length ? nativeIds : exposedIds);
      if (expected.size !== chosen.size || (nativeIds.length && nativeIds.length !== chosen.size)
          || exposedIds.some(id => !expected.has(id))) {
        return { ids: new Set(), reason: 'حددت الإضافة خانات الطلاب، وتعذّر التحقق من معرّفاتهم التي جهّزها نموذج النقل' };
      }
      const exact = value => {
        const ids = selectedIds(value);
        return ids.length === expected.size && new Set(ids).size === expected.size && ids.every(id => expected.has(id));
      };
      signal.throwIfAborted();
      control.button.click();
      const step = await waitForFrame(frame, signal, page => {
        const url = allowed(page.URL, current, transferPath);
        return url && url.pathname.toLowerCase() === control.action.pathname.toLowerCase() ? page : null;
      });
      if (!step) return { ids: new Set(), reason: 'لم تعرض مدرستي قائمة الفصول المتاحة للنقل' };
      const links = [...step.querySelectorAll('a[href]')].flatMap(link => {
        const url = allowed(link.getAttribute('href'), step.URL, classPath);
        if (!url || !sameClass(url, destination) || rosterPath.test(url.pathname) || /delete|remove|unassign|disable/i.test(url.pathname)
            || ![link.textContent, link.title, link.getAttribute('aria-label')].some(label => normalize(label) === transferLabel)) return [];
        const fields = new URLSearchParams([...url.searchParams].map(([key, value]) => [key.toLowerCase(), value]));
        const sourceId = fields.get('pclassroom');
        return fields.getAll('pclassroom').length === 1 && fields.getAll('studentids').length === 1
          && (sourceId === control.room.value || sourceId === classId(current)) && exact(fields.get('studentids')) ? [url] : [];
      });
      if (links.length !== 1) return { ids: new Set(), reason: 'الفصل المطلوب لا يظهر ضمن وجهات النقل المطابقة في مدرستي' };
      signal.throwIfAborted();
      frame.src = links[0].href;
      const ids = await verifyChange(destination, students, signal, { source: source.url });
      return { ids, reason: 'أُرسل طلب النقل وتعذّر تأكيد اكتماله من قائمتي الفصلين' };
    } finally { frame.remove(); }
  }

  return { place, move, findAssignments, normalizeName: normalize };
})();
