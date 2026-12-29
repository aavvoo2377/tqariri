globalThis.TaqareeriStudentPlacement = (shadow, listClasses, currentSchool, currentSchoolName) => {
  const dialog = document.createElement('dialog');
  dialog.dir = 'rtl';
  dialog.setAttribute('aria-labelledby', 'placement-title');
  dialog.innerHTML = `
    <header><h1 id="placement-title">تسكين الطلاب في الفصول</h1><button id="placement-close" type="button">إغلاق</button></header>
    <div class="body placement-body">
      <div class="toolbar">
        <label for="placement-file">ملف الإرشاد من نور</label>
        <input id="placement-file" type="file" accept=".xls,.xlsx">
        <select id="placement-term" aria-label="الفصل الدراسي في نور" hidden></select>
        <button id="placement-pull" type="button">جلب ملف الإرشاد من نور</button>
        <button id="placement-reconnect" type="button" hidden>إعادة تحميل صفحة مدرستي</button>
        <button id="placement-refresh" type="button">تحديث فصول مدرستي</button>
        <button id="placement-excel" type="button" disabled>تنزيل Excel</button>
      </div>
      <p id="placement-status" role="status"></p>
      <div id="placement-counts" class="counts"></div>
      <div class="placement-layout">
        <section><h2>فصول نور</h2><div id="placement-groups" class="placement-groups"></div></section>
        <section><h2>ربط فصول مدرستي</h2><div class="placement-table-wrap"><table class="placement-table">
          <thead><tr><th>فصل مدرستي</th><th>الفصل المرتبط من نور</th><th>النتيجة</th></tr></thead>
          <tbody id="placement-classes"></tbody>
        </table></div></section>
      </div>
      <p>اختر فصلًا من نور، ثم اضغط الفصل المقابل في مدرستي. اضغط الفصل المرتبط مرة أخرى لفك الربط.</p>
      <p id="placement-link" class="placement-link" role="status" hidden></p>
      <details id="placement-review" hidden><summary>طلاب للمراجعة</summary><ul></ul></details>
      <div class="toolbar">
        <button id="placement-start" class="primary" type="button" disabled>بدء توزيع الطلاب على الفصول</button>
        <button id="placement-stop" type="button" hidden>إيقاف بعد الفصل الحالي</button>
      </div>
      <section id="placement-confirmation" class="placement-confirmation" aria-labelledby="placement-confirm-title" hidden>
        <h2 id="placement-confirm-title">تأكيد توزيع الطلاب</h2>
        <p id="placement-confirm-summary"></p>
        <p id="placement-confirm-schools"></p>
        <div class="toolbar">
          <button id="placement-confirm" class="primary" type="button">تأكيد التسكين</button>
          <button id="placement-back" type="button">رجوع للربط</button>
        </div>
      </section>
      <progress id="placement-progress" hidden aria-label="تقدّم التسكين"></progress>
    </div>`;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    .placement-layout { display: grid; grid-template-columns: minmax(220px, 1fr) minmax(370px, 2fr); gap: 16px; }
    .placement-layout h2 { font-size: 15px; margin-block: 0 9px; }
    .placement-groups { display: grid; gap: 6px; max-height: 49vh; overflow: auto; padding: 2px; }
    .placement-groups button { text-align: right; }
    .placement-groups button[aria-pressed="true"] { background: #d9f0e8; border-color: #136b60; }
    .placement-table-wrap { overflow: auto; max-height: 49vh; }
    .placement-table { min-width: 0; }
    .placement-table tr.placement-success > * { background: #d6f2e2; color: #154b34; }
    .placement-table tr.placement-review > * { background: #fff1d9; color: #67480b; }
    .placement-table tr.placement-running > * { background: #e1eff9; }
    .placement-table button { text-align: right; width: 100%; padding: 4px 7px; }
    #placement-review { margin-block: 8px; }
    #placement-review ul { max-height: 200px; overflow: auto; }
    #placement-progress { width: 100%; accent-color: #136b60; margin-top: 10px; }
    .placement-link:not([hidden]) { display:flex; align-items:center; gap:8px; }
    .placement-link::before { content:''; width:10px; height:10px; border-radius:50%; background:#a8b5b4; }
    .placement-link.linked { color:#12613a; }
    .placement-link.linked::before { background:#239653; box-shadow:0 0 0 3px #daf2e2; }
    .placement-confirmation { margin-top: 10px; padding: 12px; border: 1px solid #a6cec2; border-radius: 10px; background: #eaf5f1; }
    .placement-confirmation h2 { font-size: 15px; margin: 0; }
    @media (max-width: 745px) { .placement-layout { grid-template-columns: 1fr; } }
  `);
  shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet];
  shadow.append(dialog);
  const get = id => dialog.querySelector('#placement-' + id);
  const groups = new Map();
  const mappings = new Map();
  const outcomes = new Map();
  let classes = [];
  let classesSchool = '';
  let allStudents = 0;
  let uniqueNames = new Set();
  let invalidRows = [];
  let selected = '';
  let incomplete = false;
  let refreshing = false;
  let running = false;
  let stopping = false;
  let fileGeneration = 0;
  let finished = 0;
  let pending = null;
  let assignmentCheck = null;
  let reading = false;
  let fromNoor = false;
  let sourceSchool = '';
  let guidanceContext = null;
  let publishedLink = '';

  function updateLink() {
    const count = fromNoor && sourceSchool === currentSchool() && !incomplete ? groups.size : 0;
    const linked = count ? mappings.size : 0;
    const node = get('link');
    node.hidden = !fromNoor;
    node.classList.toggle('linked', count > 0 && linked === count);
    node.textContent = count > 0 && linked === count ? 'تم ربط فصول نور بمدرستي' : 'تم ربط ' + linked + ' من ' + count + ' فصلًا';
    const state = linked + '/' + count;
    if ((!fromNoor && !publishedLink) || state === publishedLink) return;
    publishedLink = fromNoor ? state : '';
    void sendPlacementMessage({ type: 'taqareeri:noor:placement-status', linked, total: count }).catch(() => {});
  }

  function badge(text) {
    const span = document.createElement('span');
    span.className = 'badge';
    span.textContent = text;
    return span;
  }

  function validId(value) {
    return value.trim().replace(/[٠-٩۰-۹]/g, char => String(char.charCodeAt(0) & 15));
  }

  function renderReview() {
    const warnings = [...invalidRows];
    for (const group of groups.values()) {
      if (!mappings.has(group.key)) warnings.push(`${group.title} · ${group.students.length} طالبًا بلا ربط`);
    }
    for (const [url, result] of outcomes) {
      const room = classes.find(c => c.url.href === url);
      for (const student of result.review ?? []) {
        const title = room?.name || [student.grade, student.section].join(' – ');
        warnings.push([student.name, title, result.reasons?.get(student.id) ?? result.reason].join(' · '));
      }
    }
    const list = get('review').querySelector('ul');
    list.replaceChildren(...warnings.map(warning => {
      const item = document.createElement('li');
      item.textContent = warning;
      return item;
    }));
    get('review').hidden = !warnings.length;
  }

  function render() {
    const fixed = running || refreshing || reading || pending !== null;
    get('file').disabled = fixed;
    get('pull').disabled = fixed;
    get('refresh').disabled = fixed;
    get('excel').disabled = fixed || (!classes.length && !groups.size);
    get('close').disabled = running;
    get('start').disabled = fixed || !mappings.size || incomplete || (fromNoor && sourceSchool !== currentSchool());
    get('stop').hidden = !running;
    get('stop').disabled = stopping;
    get('confirmation').hidden = pending === null;
    const currentGroups = get('groups');
    currentGroups.replaceChildren(...[...groups.values()].map(group => {
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = fixed;
      button.dataset.group = group.key;
      button.setAttribute('aria-pressed', String(selected === group.key));
      button.textContent = `${group.title} · ${group.students.length} طالبًا${mappings.has(group.key) ? ' · مرتبط' : ''}`;
      return button;
    }));
    const body = get('classes');
    body.replaceChildren();
    for (const room of classes) {
      const id = room.url.href;
      const group = [...mappings.entries()].find(([, href]) => href === id)?.[0];
      const state = outcomes.get(id);
      const row = body.insertRow();
      if (state?.kind) row.className = 'placement-' + state.kind;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.room = id;
      button.disabled = fixed || !groups.size;
      button.textContent = room.name;
      button.title = room.fullName || room.name;
      row.insertCell().append(button);
      row.insertCell().textContent = groups.get(group)?.title ?? '—';
      row.insertCell().textContent = state?.label ?? (group ? 'جاهز للمراجعة' : 'بانتظار الربط');
    }
    const mappedCount = [...mappings.keys()].reduce((sum, id) => sum + groups.get(id).students.length, 0);
    const added = [...outcomes.values()].reduce((sum, outcome) => sum + (outcome.newlyAdded ?? 0), 0);
    get('counts').replaceChildren(
      badge((fromNoor ? 'طلاب كشف نور ' : 'طلاب الملف ') + allStudents), badge(`الفصول المرتبطة ${mappings.size} من ${groups.size}`),
      badge(`طلاب الفصول المرتبطة ${mappedCount}`), badge(`طلاب تأكّد تسكينهم الآن ${added}`),
    );
    renderReview();
    updateLink();
  }

  async function refresh() {
    const scope = currentSchool();
    const accessMessage = globalThis.TaqareeriSchool.schoolAccessMessage;
    refreshing = true;
    get('status').textContent = 'جاري قراءة جميع صفحات الفصول في مدرستي…';
    render();
    try {
      const result = await listClasses(AbortSignal.timeout(55000));
      if (scope !== currentSchool()) throw Error('تغيّرت المدرسة أثناء قراءة الفصول.');
      classes = result.records;
      const repeated = new Set(classes.filter((room, index) =>
        classes.findIndex(other => other.name === room.name) !== index).map(room => room.name));
      classesSchool = scope;
      incomplete = result.incomplete;
      const available = new Set(classes.map(room => room.url.href));
      for (const [group, href] of mappings) if (!available.has(href)) mappings.delete(group);
      get('status').textContent = incomplete
        ? accessMessage
        : `تم جلب ${classes.length} فصلًا من مدرستي.` + (repeated.size
          ? ` توجد معرّفات مختلفة بنفس الاسم: ${[...repeated].join('، ')}. مرّر المؤشر على الاسم لمراجعة المسار الكامل.` : '');
    } catch (error) {
      incomplete = true;
      get('status').textContent = scope !== currentSchool() ? error.message
        : error.name === 'TimeoutError' ? 'انتهت مهلة قراءة فصول مدرستي. أعد المحاولة.'
        : accessMessage;
    } finally {
      refreshing = false;
      render();
    }
  }

  async function readStudents(load, direct) {
    if (reading || refreshing || running || pending) return;
    const scope = currentSchool();
    if (direct && (!scope || classesSchool !== scope)) {
      get('status').textContent = 'افتح لوحة المدرسة المطلوبة في مدرستي ثم أعد الربط.';
      return;
    }
    const generation = ++fileGeneration;
    reading = true;
    groups.clear();
    mappings.clear();
    outcomes.clear();
    allStudents = 0;
    uniqueNames = new Set();
    invalidRows = [];
    selected = '';
    get('progress').hidden = true;
    fromNoor = direct;
    sourceSchool = scope;
    get('status').textContent = direct ? 'جاري جلب كشف الطلاب من تبويب نور…' : 'جاري قراءة ملف نور…';
    render();
    try {
      const incoming = await load();
      const students = incoming.students;
      if (generation !== fileGeneration) return;
      if (direct && scope !== currentSchool()) throw Error('تغيّرت المدرسة في مدرستي أثناء الجلب. أعد الربط من لوحة المدرسة المطلوبة.');
      guidanceContext = incoming;
      const seen = new Map();
      const names = new Map();
      const gradeNames = new Map([['0730', 'أول متوسط'], ['0830', 'ثاني متوسط'], ['0930', 'ثالث متوسط']]);
      for (const student of students) {
        student.id = validId(student.id);
        seen.set(student.id, (seen.get(student.id) ?? 0) + 1);
        const name = globalThis.TaqareeriPlacementPlatform.normalizeName(student.name);
        if (name) names.set(name, (names.get(name) ?? 0) + 1);
      }
      uniqueNames = new Set([...names].filter(([, count]) => count === 1).map(([name]) => name));
      allStudents = students.length;
      for (const student of students) {
        if (!/^\d{8,14}$/.test(student.id) || !student.name || !student.grade || !student.section || seen.get(student.id) > 1) {
          const reason = seen.get(student.id) > 1 && student.id ? 'رقم الطالب مكرر'
            : !student.grade || !student.section ? 'الصف أو الفصل فارغ' : 'بيانات الطالب غير مكتملة';
          invalidRows.push((direct ? 'سجل نور ' : 'صف Excel ') + student.row + ' · ' + reason);
          continue;
        }
        const key = JSON.stringify([student.grade, student.section]);
        if (!groups.has(key)) {
          const grade = gradeNames.get(student.grade.padStart(4, '0')) ?? student.grade.replaceAll('_', ' ');
          const section = /^\d+$/.test(student.section) ? 'فصل ' + student.section : student.section;
          groups.set(key, { key, title: `${grade} – ${section}`, students: [] });
        }
        groups.get(key).students.push(student);
      }
      get('status').textContent = direct ? 'تم جلب كشف نور. اختر لكل فصل مقابله في مدرستي.' : 'قُرئ ملف نور. اختر فصلًا لبدء الربط.';
    } catch (error) {
      if (generation !== fileGeneration) return;
      get('status').textContent = globalThis.TaqareeriAlertText(error.message) || (direct ? 'تعذّر جلب كشف نور.' : 'تعذّرت قراءة الملف.');
    } finally {
      if (generation === fileGeneration) {
        reading = false;
        render();
      }
    }
  }

  async function sendPlacementMessage(message) {
    try {
      if (!globalThis.chrome?.runtime?.id) throw Error('Extension context invalidated');
      return await chrome.runtime.sendMessage(message);
    } catch (error) {
      if (!/extension context invalidated/i.test(error.message)) throw error;
      get('reconnect').hidden = false;
      throw Error('انقطع اتصال صفحة مدرستي بالإضافة. أعد تحميل الصفحة ثم افتح التسكين واضغط «جلب من نور».');
    }
  }

  function pullFromNoor() {
    if (!globalThis.chrome?.runtime?.id) {
      get('reconnect').hidden = false;
      get('status').textContent = 'انقطع اتصال صفحة مدرستي بالإضافة. أعد تحميل الصفحة ثم افتح التسكين واضغط «جلب من نور».';
      return;
    }
    return readStudents(async () => {
      const term = get('term');
      const result = await sendPlacementMessage({ type: 'taqareeri:noor:pull-roster', term: term.value });
      if (!result?.ok) throw Error(result?.error || 'تعذّر جلب كشف نور.');
      if (result.terms) {
        term.replaceChildren(new Option('اختر الفصل الدراسي', ''), ...result.terms.map(item => new Option(item.label, item.value)));
        term.hidden = false;
        throw Error('اختر الفصل الدراسي ليبدأ جلب ملف الإرشاد من نور.');
      }
      term.hidden = true;
      term.replaceChildren();
      return result;
    }, true);
  }

  get('file').addEventListener('change', event => {
    const file = event.target.files[0];
    if (file) void readStudents(() => globalThis.TaqareeriPlacementWorkbook(file, { context: true }), false);
  });
  get('pull').addEventListener('click', () => { void pullFromNoor(); });
  get('term').addEventListener('change', () => { if (get('term').value) void pullFromNoor(); });
  get('reconnect').addEventListener('click', () => location.reload());

  get('groups').addEventListener('click', event => {
    const key = event.target.closest('button[data-group]')?.dataset.group;
    if (!key) return;
    selected = selected === key ? '' : key;
    render();
    [...get('groups').querySelectorAll('button')].find(button => button.dataset.group === key)?.focus();
  });
  get('classes').addEventListener('click', event => {
    const id = event.target.closest('button[data-room]')?.dataset.room;
    if (!id) return;
    const previous = [...mappings.entries()].find(([, href]) => href === id)?.[0];
    const oldTarget = mappings.get(selected);
    if (previous) mappings.delete(previous);
    if (selected && selected !== previous) mappings.set(selected, id);
    selected = '';
    if (oldTarget) outcomes.delete(oldTarget);
    outcomes.delete(id);
    render();
    [...get('classes').querySelectorAll('button')].find(button => button.dataset.room === id)?.focus();
  });

  get('start').addEventListener('click', () => {
    if (running || reading || refreshing || pending || !mappings.size || incomplete || (fromNoor && sourceSchool !== currentSchool())) return;
    const jobs = classes.flatMap(room => {
      const entry = [...mappings.entries()].find(([, href]) => href === room.url.href);
      return entry ? [{ room, students: groups.get(entry[0]).students }] : [];
    });
    const total = jobs.reduce((sum, job) => sum + job.students.length, 0);
    if (!jobs.length) return;
    pending = jobs;
    const noorName = guidanceContext?.schoolName;
    const madrasatiName = currentSchoolName?.(currentSchool());
    const sameName = noorName && madrasatiName &&
      globalThis.TaqareeriPlacementPlatform.normalizeName(noorName) === globalThis.TaqareeriPlacementPlatform.normalizeName(madrasatiName);
    get('confirm-schools').textContent = [
      `مدرسة ملف نور: ${noorName || 'غير ظاهرة في الملف'}`,
      `المدرسة المستهدفة في مدرستي: ${madrasatiName || 'راجع اسم المدرسة في لوحة مدرستي'}`,
      guidanceContext?.term && `الفصل الدراسي: ${guidanceContext.term}`,
      !sameName && 'لم تتأكد مطابقة اسمي المدرستين تلقائيًا. راجع المدرسة المستهدفة قبل التأكيد.',
    ].filter(Boolean).join(' · ');
    get('confirm-summary').textContent = `سيُطبّق توزيع ${fromNoor ? 'كشف' : 'ملف'} نور على ${total} طالبًا في ${jobs.length} فصلًا مرتبطًا، ويشمل نقل الطلاب المسكّنين في فصول مختلفة.`;
    render();
    get('back').focus();
    get('confirmation').scrollIntoView({ block: 'nearest' });
  });

  function clearConfirmation() {
    pending = null;
    render();
  }

  get('back').addEventListener('click', () => {
    clearConfirmation();
    get('start').focus();
  });

  async function verifyAssignments(jobs) {
    const students = jobs.flatMap(({ room }) => outcomes.get(room.url.href)?.checkAssignment ?? []);
    if (!students.length || stopping) return;
    assignmentCheck = new AbortController();
    get('status').textContent = 'جاري التحقق من الفصول الحالية للطلاب غير الظاهرين ضمن المتاحين…';
    const progress = get('progress');
    progress.removeAttribute('value');
    try {
      const found = await globalThis.TaqareeriPlacementPlatform.findAssignments(classes, students, uniqueNames,
        AbortSignal.any([assignmentCheck.signal, AbortSignal.timeout(55000)]));
      if (stopping) return;
      let transferCount = 0;
      for (const { room, students: group } of jobs) {
        const outcome = outcomes.get(room.url.href);
        if (!outcome?.checkAssignment?.length) continue;
        const confirmed = new Set();
        const reasons = new Map();
        const transfers = new Map();
        let byName = 0;
        for (const student of outcome.checkAssignment) {
          const assignment = found.get(student.id) ?? { rooms: [], byName: false };
          const current = assignment.rooms[0];
          if (assignment.rooms.length === 1 && current.url.href === room.url.href) {
            confirmed.add(student.id);
            byName += Number(assignment.byName);
          } else if (assignment.rooms.length === 1) {
            if (assignment.byName) {
              reasons.set(student.id, `تطابق الاسم الكامل في ${current.name}، وتعذّر التحقق برقم الطالب للنقل إلى ${room.name}`);
            } else {
              const page = current.studentPage?.href ?? current.url.href;
              if (!transfers.has(page)) transfers.set(page, { source: current, students: [] });
              transfers.get(page).students.push(student);
            }
          } else if (assignment.rooms.length > 1) {
            reasons.set(student.id, 'ظهر الطالب في أكثر من قائمة فصل. يلزم مراجعة فصله الحالي.');
          } else {
            const details = outcome.reason && outcome.reason !== 'تعذّر تأكيد التسكين من قائمة الفصل' ? ` · ${outcome.reason}` : '';
            reasons.set(student.id, 'تعذّر التحقق من الفصل الحالي للطالب' + details);
          }
        }
        for (const { source, students: moving } of transfers.values()) {
          if (stopping || (fromNoor && sourceSchool !== currentSchool())) break;
          get('status').textContent = `جاري نقل ${moving.length} من ${source.name} إلى ${room.name} والتحقق…`;
          const signal = AbortSignal.any([assignmentCheck.signal, AbortSignal.timeout(50000)]);
          let moved;
          try {
            moved = await globalThis.TaqareeriPlacementPlatform.move(source, room, moving, signal);
          } catch (error) {
            moved = { ids: new Set(), reason: error.name === 'TimeoutError' ? 'انتهت مهلة التحقق من النقل' : 'تعذّر استكمال النقل والتحقق من الفصلين' };
          }
          for (const student of moving) {
            if (moved.ids.has(student.id)) {
              confirmed.add(student.id);
              outcome.newlyAdded += 1;
              transferCount += 1;
            } else {
              reasons.set(student.id, `${moved.reason} · السابق: ${source.name} · المطلوب: ${room.name}`);
            }
          }
        }
        outcome.verified += confirmed.size;
        outcome.review = outcome.review.filter(student => !confirmed.has(student.id));
        outcome.checkAssignment = outcome.checkAssignment.filter(student => !confirmed.has(student.id));
        outcome.reasons = reasons;
        const complete = outcome.verified === group.length;
        outcome.kind = complete ? 'success' : 'review';
        outcome.label = `${complete ? 'تم التحقق' : 'للمراجعة'} · ${outcome.verified} من ${group.length}${byName ? ` · ${byName} بتطابق الاسم الكامل` : ''}`;
        render();
      }
      return transferCount;
    } catch {
      return 0;
    } finally {
      assignmentCheck = null;
      progress.value = finished;
      render();
    }
  }

  get('confirm').addEventListener('click', async () => {
    if (running || !pending) return;
    if (fromNoor && sourceSchool !== currentSchool()) {
      clearConfirmation();
      get('status').textContent = 'تغيّرت المدرسة في مدرستي. أعد الربط من لوحة المدرسة المطلوبة.';
      return;
    }
    const jobs = pending;
    pending = null;
    running = true;
    stopping = false;
    finished = 0;
    outcomes.clear();
    const progress = get('progress');
    progress.max = jobs.length;
    progress.value = 0;
    progress.hidden = false;
    try {
      for (const { room, students } of jobs) {
        if (stopping || (fromNoor && sourceSchool !== currentSchool())) {
          stopping = true;
          break;
        }
        const id = room.url.href;
        outcomes.set(id, { kind: 'running', label: 'جاري التسكين والتحقق…' });
        get('status').textContent = `جاري معالجة ${room.name} · ${finished + 1} من ${jobs.length}`;
        render();
        let outcome;
        try { outcome = await globalThis.TaqareeriPlacementPlatform.place(room, students, AbortSignal.timeout(50000)); }
        catch (error) {
          outcome = { verified: 0, newlyAdded: 0, review: students, checkAssignment: students, reason: error.message || 'تعذّر التحقق' };
        }
        const complete = outcome.verified === students.length;
        outcomes.set(id, { ...outcome, kind: complete ? 'success' : 'review',
          label: `${complete ? 'تم التحقق' : 'للمراجعة'} · ${outcome.verified} من ${students.length}` });
        progress.value = ++finished;
        render();
      }
      let transferred = (await verifyAssignments(jobs)) ?? 0;
      for (const { room } of jobs) {
        if (stopping || (fromNoor && sourceSchool !== currentSchool())) {
          stopping = true;
          break;
        }
        const outcome = outcomes.get(room.url.href);
        const remaining = outcome?.review?.filter(student =>
          !outcome.reasons?.get(student.id)?.startsWith('ظهر الطالب في أكثر من قائمة فصل'));
        if (!remaining?.length) continue;
        get('status').textContent = `جاري إعادة محاولة تسكين ${remaining.length} طالبًا في ${room.name}…`;
        try {
          const retry = await globalThis.TaqareeriPlacementPlatform.place(room, remaining, AbortSignal.timeout(50000));
          const unresolved = new Set(retry.review.map(student => student.id));
          const attempted = new Set(remaining.map(student => student.id));
          outcome.review = outcome.review.filter(student => !attempted.has(student.id) || unresolved.has(student.id));
          outcome.checkAssignment = retry.checkAssignment;
          outcome.verified += retry.verified;
          outcome.newlyAdded += retry.newlyAdded;
          outcome.reason = retry.reason || outcome.reason;
          outcome.kind = outcome.review.length ? 'review' : 'success';
          outcome.label = `${outcome.kind === 'success' ? 'تم التحقق' : 'للمراجعة'} · ${outcome.verified} من ${outcome.verified + outcome.review.length}`;
          render();
        } catch {
          // Keep the last verified outcome so the final lookup can still resolve it.
        }
      }
      if (!stopping) transferred += (await verifyAssignments(jobs)) ?? 0;
      get('status').textContent = stopping ? `توقف التسكين بعد معالجة ${finished} من ${jobs.length} فصلًا.`
          : `اكتملت معالجة ${finished} فصلًا.${transferred ? ` تأكّد نقل ${transferred} طالبًا إلى فصولهم.` : ''} تظهر بالأخضر الفصول التي تأكّد تسكين جميع طلابها.`;
    } finally {
      running = false;
      stopping = false;
      render();
    }
  });

  get('stop').addEventListener('click', () => {
    stopping = true;
    assignmentCheck?.abort();
    get('stop').disabled = true;
  });
  get('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => {
    if (running || pending) event.preventDefault();
    if (pending) clearConfirmation();
  });
  dialog.addEventListener('close', () => { if (pending) clearConfirmation(); });
  get('refresh').addEventListener('click', refresh);
  get('excel').addEventListener('click', () => {
    if (get('excel').disabled) return;
    const noor = { label: 'فصول نور', headings: ['الفصل', 'عدد الطلاب', 'الربط'], rows: [...groups.values()]
      .map(group => [group.title, group.students.length, mappings.has(group.key) ? 'مرتبط' : 'بانتظار الربط']) };
    const review = { label: 'المراجعة', headings: ['الملاحظة'], rows: [...get('review').querySelectorAll('li')].map(item => [item.textContent]) };
    try {
      globalThis.TaqareeriReportWorkbook.downloadTables('تقرير تسكين الطلاب في الفصول', get('classes').closest('table'),
        [...get('counts').children].map(badge => ['الملخص', badge.textContent]), [noor, review].filter(sheet => sheet.rows.length));
    } catch (error) { get('status').textContent = globalThis.TaqareeriAlertText(error.message); }
  });
  return async (direct = false) => {
    if (!dialog.open) dialog.showModal();
    if ((!classes.length || classesSchool !== currentSchool()) && !refreshing) await refresh();
    if (direct && (!fromNoor || !groups.size) && dialog.open) await pullFromNoor();
  };
};
