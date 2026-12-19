(() => {
  const route = /^\/schoolmanagment\/lessons\/getcal\/?$/i;
  if (window === window.parent || !window.name.startsWith('taqareeri-schedule-')
      || !/^\/(?:schoolmanagment\/lessons\/timetable|timestructure\/timetable\/index)(?:\/|$)/i.test(location.pathname)) return;

  const fetchOriginal = window.fetch;
  const openOriginal = XMLHttpRequest.prototype.open;
  const sendOriginal = XMLHttpRequest.prototype.send;
  const requests = new WeakMap();
  let sequence = 0;
  let recentAction = null;
  let lastMarkedAction = '';

  function rememberAction(event) {
    const node = event.target?.closest?.('[data-taqareeri-calendar-action]');
    const id = node?.getAttribute('data-taqareeri-calendar-action');
    if (/^[\da-f-]{36}$/.test(id ?? '') && id !== lastMarkedAction) {
      recentAction = { id, expires: performance.now() + 1800 };
      lastMarkedAction = id;
    }
  }
  document.addEventListener('click', rememberAction, true);
  document.addEventListener('input', rememberAction, true);
  document.addEventListener('change', rememberAction, true);

  function takeAction() {
    const id = recentAction?.expires >= performance.now() ? recentAction.id : '';
    recentAction = null;
    return id;
  }

  function isCalendar(url, method) {
    try {
      const parsed = new URL(url, location.href);
      return method.toUpperCase() === 'POST' && parsed.origin === location.origin && route.test(parsed.pathname);
    } catch {
      return false;
    }
  }

  function requestDate(body) {
    let fields;
    if (body instanceof FormData || body instanceof URLSearchParams) fields = [...body];
    else if (typeof body === 'string' && body.length < 16384) {
      fields = body.trimStart().startsWith('{') ? Object.entries(JSON.parse(body)) : [...new URLSearchParams(body)];
    }
    const value = fields?.find(([name]) => /^date$/i.test(name))?.[1];
    if (typeof value !== 'string') return '';
    const iso = value.trim().match(/^(20\d\d)-(\d{1,2})-(\d{1,2})(?=$|[ T])/);
    const us = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(20\d\d)(?=$|[ ,])/);
    if (!iso && !us) return '';
    const [, year, month, day] = iso ?? [null, us[3], us[1], us[2]];
    const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    const parsed = new Date(date + 'T00:00:00Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : '';
  }

  function send(id, phase, date, action, payload = {}) {
    if (!action && id !== sequence) return;
    window.parent.postMessage({ type: 'taqareeri:native-calendar', id, phase, date, action, ...payload }, location.origin);
  }

  function isMeetingUrl(value, presenter = false) {
    if (typeof value !== 'string' || !/^(?:https:\/\/|\/(?!\/))/i.test(value.trim())) return false;
    try {
      const url = new URL(value.trim(), location.origin);
      if (url.protocol !== 'https:' || url.username || url.password || url.pathname === '/') return false;
      if (presenter) return true;
      return /^(?:teams\.microsoft\.com|teams\.live\.com)$/i.test(url.hostname)
        && /^\/(?:l\/meetup-join|meet)(?:\/|$)/i.test(url.pathname);
    } catch {
      return false;
    }
  }

  function responsePayload(value) {
    if (typeof value === 'string') {
      if (value.length > 1000000) return {};
      if (!/^\s*[{"\[]/.test(value)) return { html: value };
      try { value = JSON.parse(value); } catch { return {}; }
    }
    let html = typeof value === 'string' ? value : (value?.html ?? value?.Html ?? value?.data ?? value?.Data);
    if (typeof html !== 'string' && value && typeof value === 'object' && !Array.isArray(value)) {
      const fragments = Object.values(value).filter(part => typeof part === 'string' && /^\s*</.test(part));
      if (fragments.length === 1) [html] = fragments;
    }
    const payload = {};
    if (typeof html === 'string' && html.length <= 1000000) payload.html = html;
    if (Array.isArray(value?.TimeTable) && typeof value.CurrentSelectedDateString === 'string') {
      payload.selected = value.CurrentSelectedDateString.slice(0, 150);
      payload.selectedDay = value.CurrentDayIndex;
      const label = (text, maxLength = 160) => typeof text === 'string' && text.length <= maxLength ? text.trim() : '';
      payload.table = value.TimeTable.slice(0, 24).map(row => ({
        slot: row?.SlotNumber,
        start: label(row?.StartTime) || label(row?.stime),
        classroom: label(row?.ClassRoomName),
        classroomId: row?.ClassRoomId,
        date: label(row?.Date),
        meeting: isMeetingUrl(row?.PresenterUrl, true) || isMeetingUrl(row?.StudentURL),
        lecture: row?.LectureClassId,
        tree: row?.TreeId,
        lessonId: row?.LectureId,
        lessonContentId: row?.LessonContentId,
        data: typeof row?.Data === 'string' ? row.Data.slice(0, 2048) : '',
        subject: label(row?.SubjectName, 1000),
        subjectTitle: label(row?.SubjectTitle, 1000),
        title: label(row?.Title, 1000),
        subjectId: typeof row?.SubjectId === 'number' || typeof row?.SubjectId === 'string' ? String(row.SubjectId).slice(0, 160) : '',
        school: label(row?.SchoolName),
      }));
    }
    return payload;
  }

  window.fetch = function (input, options) {
    const native = fetchOriginal.apply(this, arguments);
    try {
      if (isCalendar(input instanceof Request ? input.url : input, options?.method ?? input?.method ?? 'GET')) {
        const id = ++sequence;
        const date = requestDate(options?.body);
        const action = takeAction();
        send(id, 'pending', date, action);
        native.then(async response => {
          if (!response.ok) { send(id, 'failed', date, action); return; }
          send(id, 'loaded', date, action, responsePayload(await response.clone().text()));
        }).catch(() => send(id, 'failed', date, action));
      }
    } catch { /* Leave the platform request intact. */ }
    return native;
  };

  XMLHttpRequest.prototype.open = function (method, url) {
    requests.set(this, isCalendar(url, method));
    return openOriginal.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function (body) {
    try {
      if (requests.get(this)) {
        const id = ++sequence;
        const date = requestDate(body);
        const action = takeAction();
        send(id, 'pending', date, action);
        this.addEventListener('loadend', () => {
          if (this.status < 200 || this.status >= 300) { send(id, 'failed', date, action); return; }
          try {
            send(id, 'loaded', date, action, responsePayload(this.responseType === 'json' ? this.response : this.responseText));
          } catch {
            send(id, 'loaded', date, action);
          }
        }, { once: true });
      }
    } catch { /* Leave the platform request intact. */ }
    return sendOriginal.apply(this, arguments);
  };
})();
