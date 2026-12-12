globalThis.TaqareeriTimetablePlatform = (school, dataCheck) => {
  const key = globalThis.TaqareeriTimetableEngine.key;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  function cells(doc) {
    const output = new Map();
    for (const table of doc.querySelectorAll('.table-responsive table')) {
      const rows = [...table.rows];
      const header = rows.map(row => [...row.cells].map(cell => {
        const text = key(cell.textContent).replace(/^الحصه\s*|^الحصة\s*/, '');
        const ordinal = school.ordinals.findIndex(value => key(value) === text);
        return ordinal >= 0 ? ordinal : /^\d$/.test(text) && Number(text) >= 1 && Number(text) <= 8 ? Number(text) - 1 : -1;
      })).find(columns => columns.filter(index => index >= 0).length >= 2);
      if (!header) continue;
      for (const row of rows) {
        const day = school.weekdays.findIndex(name => [...row.cells].some(cell => key(cell.textContent) === key(name)));
        if (day < 0 || row.cells.length !== header.length) continue;
        header.forEach((slot, index) => {
          const select = row.cells[index].querySelector('select');
          if (slot >= 0 && select) output.set(`${day}:${slot}`, select);
        });
      }
    }
    return output;
  }
  function choice(select, course) {
    const options = [...select.options];
    if (!course) {
      const empty = options.filter(option => !option.value || /^(?:اختر.*|0|-1)$/.test(key(option.textContent)));
      return empty.length === 1 ? empty[0] : null;
    }
    const exact = options.filter(option => course.subjectId && String(option.value) === String(course.subjectId));
    if (exact.length === 1) return exact[0];
    const matching = options.filter(option => key(option.textContent) === key(course.subject));
    return matching.length === 1 ? matching[0] : null;
  }
  function plan(doc, state, room) {
    const grid = cells(doc), changes = [];
    for (const [position, select] of grid) {
      const [day, slot] = position.split(':').map(Number);
      if (day >= state.days.length || slot >= state.periods) {
        const empty = choice(select, null);
        if (!empty || empty.value !== select.value) throw Error(`جدول ${room.name} يحتوي حصصًا خارج عدد حصص المسودة. اضبط عدد الحصص ثم أعد الفحص.`);
      }
    }
    for (let day = 0; day < state.days.length; day++) for (let slot = 0; slot < state.periods; slot++) {
      const lesson = state.lessons.find(item => item.roomId === room.id && item.day === day && item.slot === slot && item.kind !== 'duty');
      const course = lesson && state.courses.find(item => item.id === lesson.courseId);
      const select = grid.get(`${day}:${slot}`);
      if (!select) throw Error(`${room.name}، ${state.days[day]}، الحصة ${slot + 1} لا تحتوي خانة قابلة للتحديث.`);
      const option = choice(select, course);
      if (!option) throw Error(`لم تتأكد مطابقة المقرر في ${room.name}، ${state.days[day]}، الحصة ${slot + 1}.`);
      if (course && key(course.subject) === 'نشاط') throw Error(`الفصل ${room.name} يتطلب اختيار معلم النشاط من نافذة مدرستي. لم يبدأ النقل.`);
      changes.push({ day, slot, value: option.value, previous: select.value });
    }
    return changes;
  }
  function verifiedUrl(room) {
    const url = new URL(room.url, location.origin);
    if (url.origin !== location.origin || !/^\/TimeStructure\/TimeTable\/Index\/[^/]+\/?$/i.test(url.pathname)) throw Error(`رابط جدول الفصل ${room.name} غير صالح.`);
    return url;
  }
  async function read(url, signal) {
    const response = await fetch(url, { credentials: 'same-origin', redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) });
    if (!response.ok) throw Error('تعذّرت قراءة الجدول الأصلي في مدرستي.');
    return new DOMParser().parseFromString(await response.text(), 'text/html');
  }
  async function preflight(state, signal, update) {
    if (school.selectedSchoolId() !== state.schoolId) throw Error('تغيّرت المدرسة.');
    globalThis.TaqareeriTimetableEngine.validate(state, state.schoolId);
    if (!state.lessons.length || state.courses.some(course => course.enabled && (!course.count || state.lessons.filter(lesson => lesson.courseId === course.id && lesson.kind === 'lesson').length !== course.count))) throw Error('توزيع حصص الإسنادات غير مكتمل.');
    const ownership = new Map();
    for (const course of state.courses) {
      const id = JSON.stringify([course.roomId, key(course.subject)]);
      if (ownership.has(id) && ownership.get(id) !== course.teacherId) throw Error(`المادة ${course.subject} مسندة لأكثر من معلم في الفصل نفسه. تعذّر تأكيد المعلم الذي سيحفظه نموذج مدرستي.`);
      ownership.set(id, course.teacherId);
    }
    const registry = await dataCheck.listPlanClasses(signal);
    const allowed = new Set(registry.records.filter(record => record.url).map(record => new URL(record.url, location.origin).href));
    const rooms = state.rooms.filter(room => state.courses.some(course => course.enabled && course.roomId === room.id));
    const snapshots = [];
    for (const [index, room] of rooms.entries()) {
      update(`فحص جدول ${room.name} قبل النقل`, index, rooms.length);
      const url = verifiedUrl(room);
      if (!allowed.has(url.href)) throw Error(`رابط الفصل ${room.name} لم يتأكد ضمن فصول المدرسة الحالية. أعد الجلب.`);
      const doc = await read(url, signal);
      const declaredSchool = doc.querySelector('#hSchoolId')?.value;
      if (declaredSchool && declaredSchool.toLowerCase() !== state.schoolId.toLowerCase()) throw Error(`جدول ${room.name} يعود لمدرسة مختلفة.`);
      const changes = plan(doc, state, room);
      snapshots.push({ room, url: url.href, changes });
    }
    if (!snapshots.length) throw Error('لا توجد فصول لنقلها.');
    // Confirm that the destination still assigns every course to the same teacher.
    const assignments = new Map();
    for (const course of state.courses.filter(item => item.enabled)) {
      if (!assignments.has(course.teacherId)) {
        const teacher = state.teachers.find(item => item.id === course.teacherId);
        if (!teacher.platformId) throw Error(`تعذّر تأكيد معرف ${teacher.name} في مدرستي.`);
        assignments.set(course.teacherId, await globalThis.TaqareeriTeacherAssignments.read(teacher.platformId, state.schoolId, signal));
      }
      const confirmed = assignments.get(course.teacherId).some(item => key(item.subject) === key(course.subject) && item.classrooms.some(room => String(room.classroomId) === String(state.rooms.find(item => item.id === course.roomId)?.platformId)));
      if (!confirmed) throw Error(`الإسناد الحالي في مدرستي لا يطابق ${course.subject} للمعلم ${state.teachers.find(item => item.id === course.teacherId).name}.`);
    }
    return snapshots;
  }
  async function apply(state, snapshots, signal, update, checkpoint) {
    for (const [index, snapshot] of snapshots.entries()) {
      signal.throwIfAborted();
      if (school.selectedSchoolId() !== state.schoolId) throw Error('تغيّرت المدرسة.');
      update(`نقل جدول ${snapshot.room.name}`, index, snapshots.length);
      const current = await read(snapshot.url, signal);
      const grid = cells(current);
      if (snapshot.changes.some(item => grid.get(`${item.day}:${item.slot}`)?.value !== item.previous)) throw Error(`تغيّر جدول ${snapshot.room.name} منذ الفحص. أعد الفحص قبل النقل.`);
      const frame = document.createElement('iframe');
      frame.className = 'taqareeri-schedule-frame';
      frame.title = `حفظ جدول ${snapshot.room.name}`;
      frame.src = snapshot.url;
      document.body.append(frame);
      try {
        let doc, controls;
        const deadline = Date.now() + 18000;
        while (Date.now() < deadline) {
          signal.throwIfAborted();
          doc = frame.contentDocument;
          if (doc?.readyState === 'complete' && doc.URL === snapshot.url && cells(doc).size >= snapshot.changes.length) { controls = cells(doc); break; }
          await pause(150);
        }
        if (!controls) throw Error('تعذّر تحميل نموذج جدول الفصل.');
        if (snapshot.changes.some(item => controls.get(`${item.day}:${item.slot}`)?.value !== item.previous)) throw Error('تغيرت بيانات الفصل في نموذج الحفظ.');
        for (const item of snapshot.changes) {
          const select = controls.get(`${item.day}:${item.slot}`);
          select.value = item.value;
          select.dispatchEvent(new frame.contentWindow.Event('change', { bubbles: true }));
        }
        await pause(400);
        const save = [...doc.querySelectorAll('#mainView button, #mainView input[type="submit"]')].filter(button => /^حفظ$/.test((button.textContent || button.value).trim()));
        if (save.length !== 1 || [...doc.querySelectorAll('button')].some(button => /اختيار معلم/.test(button.textContent) && button.getClientRects().length)) throw Error('نموذج الفصل يتطلب مراجعة إضافية، تعذّر الحفظ الآلي.');
        signal.throwIfAborted();
        save[0].click();
        let verified = false;
        for (let attempt = 0; attempt < 8; attempt++) {
          await pause(700);
          const refreshed = cells(await read(snapshot.url, signal));
          if (snapshot.changes.every(item => refreshed.get(`${item.day}:${item.slot}`)?.value === item.value)) { verified = true; break; }
        }
        if (!verified) throw Error(`لم يتأكد حفظ جدول ${snapshot.room.name}. راجع سجل النقل قبل إعادة المحاولة.`);
        await checkpoint(snapshot.room.id);
      } finally { frame.remove(); }
    }
    update('تم التحقق من حفظ الفصول المنقولة', snapshots.length, snapshots.length);
  }
  return { preflight, apply, cells, plan };
};
