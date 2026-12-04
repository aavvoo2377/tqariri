const remoteCalendar = 'https://drive.google.com/uc?export=download&id=1J2UhIJthpxWDTHMSojwtdVgTfBqH0yMg';
const calendarPage = 'https://sites.google.com/view/cvvvvvcccc';
const cacheKey = 'weeklyCalendar';
let pendingCalendar;

function isDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validCalendar(calendar) {
  return calendar?.version === 1 && Array.isArray(calendar.terms) && calendar.terms.length > 0 && calendar.terms.length <= 40
    && calendar.terms.every((term, index, terms) => isDay(term?.start) && isDay(term.end) && term.end >= term.start
      && Date.parse(term.end) - Date.parse(term.start) <= 366 * 86400000
      && (index === 0 || terms[index - 1].end < term.start)
      && Array.isArray(term.holidays) && term.holidays.every(holiday => isDay(holiday?.start) && isDay(holiday.end)
        && holiday.start <= holiday.end && typeof holiday.name === 'string' && holiday.name.trim()));
}

function currentTerm(calendar, today) {
  if (!validCalendar(calendar)) return null;
  return calendar.terms.find((term, index, terms) => {
    if (today < term.start) return false;
    if (today <= term.end) return true;
    const next = terms[index + 1];
    return next && today < next.start && Date.parse(next.start) - Date.parse(term.end) <= 31 * 86400000;
  }) ?? null;
}

function calendarFromPage(html) {
  const entities = { amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>' };
  const text = html.replace(/<!--[\s\S]*?-->|<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<[^>]*>/g, '').replace(/&(amp|quot|apos|nbsp|lt|gt|#[0-9]+|#x[\da-f]+);/gi, (entity, key) => {
      key = key.toLowerCase();
      if (key[0] !== '#') return entities[key];
      const code = key.startsWith('#x') ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
    }).replace(/\u00a0/g, ' ');
  for (const match of text.matchAll(/\{\s*"version"\s*:/g)) {
    let depth = 0;
    let quoted = false;
    let escaped = false;
    for (let index = match.index; index < text.length; index += 1) {
      const character = text[index];
      if (quoted) {
        if (escaped) escaped = false;
        else if (character === '\\') escaped = true;
        else if (character === '"') quoted = false;
      } else if (character === '"') {
        quoted = true;
      } else if (character === '{') {
        depth += 1;
      } else if (character === '}' && --depth === 0) {
        try {
          const calendar = JSON.parse(text.slice(match.index, index + 1));
          if (validCalendar(calendar)) return calendar;
        } catch { /* Check the next candidate. */ }
        break;
      }
    }
  }
  return null;
}

async function loadCalendar() {
  const dateFields = Object.fromEntries(new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date()).map(part => [part.type, part.value]));
  const today = [dateFields.year, dateFields.month, dateFields.day].join('-');
  for (const url of [calendarPage, remoteCalendar]) {
    try {
      const response = await fetch(url, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(4500) });
      if (!response.ok) continue;
      const calendar = url === calendarPage ? calendarFromPage(await response.text()) : await response.json();
      const term = currentTerm(calendar, today);
      if (!term) continue;
      try { await chrome.storage.local.set({ [cacheKey]: calendar }); } catch { /* Use the downloaded calendar for this session. */ }
      return { calendar, term };
    } catch { /* Try the next source. */ }
  }
  try {
    const cached = (await chrome.storage.local.get(cacheKey))[cacheKey];
    const term = currentTerm(cached, today);
    if (term) return { calendar: cached, term };
  } catch { /* Use the bundled calendar. */ }
  const response = await fetch(chrome.runtime.getURL('calendar.json'));
  const bundled = await response.json();
  const term = currentTerm(bundled, today);
  return term ? { calendar: bundled, term } : { calendar: null, term: null };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'taqareeri:weekly-calendar' || sender.id !== chrome.runtime.id) return;
  pendingCalendar ??= loadCalendar().finally(() => { pendingCalendar = null; });
  pendingCalendar.then(sendResponse).catch(() => {
    try { sendResponse({ calendar: null, term: null }); }
    catch { /* The requesting tab may have closed. */ }
  });
  return true;
});
