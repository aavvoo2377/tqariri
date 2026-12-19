globalThis.TaqareeriTeacherAssignments = (() => {
  function scopedTeacherId(teacher, schoolId) {
    const source = new URL(teacher.href);
    const teacherId = [...source.searchParams].find(([name]) => /^(?:teacherid|techearid)$/i.test(name))?.[1]
      ?? source.pathname.split('/').filter(Boolean).at(-1);
    if (!/^[a-f\d]{32}$/i.test(teacherId ?? '') || !/^[a-f\d]{32}$/i.test(schoolId)
      || teacher.schoolId?.toLowerCase() !== schoolId.toLowerCase()) return null;
    return teacherId;
  }

  function parse(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const courses = [];
    for (const card of doc.querySelectorAll('.card')) {
      const named = card.querySelector('.card-title');
      const choices = [...card.querySelectorAll('input[onclick*="updateTeacherClassRooms" i]')].filter(input => input.checked);
      if (!named || !choices.length) continue;
      const title = named.textContent.replace(/\s+/g, ' ').trim();
      const subject = /(?:^|\s[-–—]\s)مقررات العام الدراسي\s+[-–—]\s+(.+)$/u.exec(title)?.[1]
        ?? title.split(/\s+[-–—]\s+/).at(-1);
      if (!subject || !/\p{L}/u.test(subject) || /^(?:المرحلة|الصف|السنة|المسار|مقررات العام)(?:\s|$)/.test(subject)) continue;
      const classrooms = choices.map(input => {
        const call = /updateTeacherClassRooms\(\s*this\s*,\s*['"]?(\d+)['"]?\s*,\s*['"]?(\d+)['"]?/i.exec(input.getAttribute('onclick'));
        const label = input.labels?.[0] ?? input.parentElement.querySelector('label');
        return { classroomId: call?.[1], subjectId: call?.[2], name: label?.textContent.trim() };
      });
      courses.push({ subject, classrooms });
    }
    return courses;
  }

  async function read(teacherId, schoolId, signal) {
    const token = document.getElementById('csrfid')?.value || document.querySelector('input[name="__RequestVerificationToken"]')?.value;
    const headers = { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' };
    if (token) headers.RequestVerificationToken = token;
    const url = new URL('/SchoolManagment/Teachers/GetTeacherCourses', location.origin);
    url.search = new URLSearchParams({ schoolId, teacherId });
    const courses = [];
    const visited = new Set();
    let last = 1;
    for (let page = 1; page <= last; page++) {
      url.searchParams.set('page', page);
      const response = await fetch(url, {
        method: 'POST', credentials: 'same-origin', redirect: 'error', headers, body: '',
        signal: AbortSignal.any([signal, AbortSignal.timeout(8500)]),
      });
      if (!response.ok) throw Error('تعذّرت قراءة صفحة الإسناد.');
      const payload = await response.json();
      const total = Number(payload?.totalPages ?? payload?.TotalPages ?? last);
      if (typeof payload?.html !== 'string' || visited.has(payload.html) || !Number.isInteger(total)
        || total < 0 || total > 30 || (page > 1 && total !== last)) {
        throw Error('تعذّر التحقق من صفحات الإسناد.');
      }
      visited.add(payload.html);
      last = total;
      courses.push(...parse(payload.html));
    }
    return courses;
  }

  const comparable = value => String(value ?? '').normalize('NFKC').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/[\u064b-\u065f\u0670ـ]/g, '');
  const className = value => comparable(String(value ?? '').split(/\s+[-–—]\s+/).at(-1)).replace(/[^\p{L}\p{N}]/gu, '');
  const subjectKey = value => comparable(value).replace(/\s+/g, ' ').trim();

  function fill(lessons, courses, currentWeek, allowUniqueClassAssignment = false, validateCandidate) {
    for (const lesson of lessons) {
      const classroomId = String(lesson.classroomId ?? '');
      const name = className(lesson.classroom);
      const subjectId = String(lesson.subjectId ?? '');
      if (!currentWeek && !allowUniqueClassAssignment && !subjectId) continue;
      const matching = courses.flatMap(course => course.classrooms.filter(room => {
        if (subjectId && room.subjectId && subjectId !== room.subjectId &&
            (!allowUniqueClassAssignment || (/^\d+$/.test(subjectId) && /^\d+$/.test(room.subjectId)))) return false;
        if (!currentWeek && !allowUniqueClassAssignment && subjectId !== room.subjectId) return false;
        if (classroomId && room.classroomId) return classroomId === room.classroomId;
        return name && name === className(room.name);
      }).map(room => ({ ...room, subject: course.subject })));
      const exactSubject = matching.filter(room => subjectId && subjectId === room.subjectId);
      const exactRoom = matching.filter(room => classroomId && classroomId === room.classroomId);
      const candidates = exactSubject.length ? exactSubject : exactRoom.length ? exactRoom : matching;
      const courseNames = new Map(candidates.map(room => [subjectKey(room.subject), room.subject]));
      const roomIds = new Set(candidates.map(room => room.classroomId).filter(Boolean));
      if (courseNames.size === 1 && roomIds.size <= 1) {
        const subject = courseNames.values().next().value;
        if (!validateCandidate || validateCandidate(lesson, subject, exactSubject.length > 0)) lesson.subject = subject;
      }
    }
  }

  async function completeSchedules(rows, teachers, schoolId, currentWeek, signal, progress,
    { allowUniqueClassAssignment = false, validateCandidate } = {}) {
    const tasks = rows.flatMap((row, index) => {
      const lessons = row.days.flatMap(day => day.error ? [] : day.periods
        .filter(lesson => lesson && !lesson.subject && (lesson.classroom || lesson.classroomId) && (currentWeek || allowUniqueClassAssignment || lesson.subjectId)));
      const teacherId = lessons.length ? scopedTeacherId(teachers[index], schoolId) : null;
      return teacherId ? [{ teacherId, lessons }] : [];
    });
    let next = 0;
    let done = 0;
    await Promise.all(Array.from({ length: Math.min(3, tasks.length) }, async () => {
      while (next < tasks.length) {
        signal.throwIfAborted();
        const { teacherId, lessons } = tasks[next++];
        try { fill(lessons, await read(teacherId, schoolId, signal), currentWeek, allowUniqueClassAssignment, validateCandidate); }
        catch { signal.throwIfAborted(); }
        progress(++done, tasks.length);
      }
    }));
  }

  return { scopedTeacherId, read, completeSchedules };
})();
