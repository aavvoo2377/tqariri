globalThis.TaqareeriDataCheck = (shadow, school) => {
  const groups = [
    { key: 'classes', title: 'جداول الفصول' },
    { key: 'teachers', title: 'بيانات المعلمين' },
    { key: 'students', title: 'بيانات الطلاب' },
  ];
  const routes = {
    classes: /^\/(?:schoolstructure|schoolmanagment|timestructure)\/(?:classrooms?|schoolclass(?:es|rooms)?|schoolrooms|classes|classroommanagement|schoolsections)(?:\/|$)/i,
    teachers: /^\/schoolmanagment\/teachers(?:\/|$)/i,
    students: /^\/schoolmanagment\/students(?:\/|$)/i,
  };
  const timetableRoute = /^\/(?:timestructure\/timetable\/index|schoolmanagment\/lessons\/timetable)\//i;
  const classStudentsRoute = /^\/SchoolStructure\/ClassRooms\/Students\/[^/]+\/?$/i;
  const controls = 'a[href], [data-href], [data-url], [data-link], [data-action-url], [onclick]';
  const classPagination = '#paginationClassroomId';
  const nativeClassList = /^\/schoolstructure\/classrooms\/?$/i;
  const pagination = classPagination + ', .pagination, .pager, .pagedList, .pagination-container, [aria-label*="صفحات"], [aria-label*="pagination" i]';
  const pageParameter = /^(?:page|pageindex|pagenumber)$/i;
  const classroomLabel = /^(?:(?:اسم )?الفصل(?: المدرسي| المسند)?|الشعبة|حالة (?:التسكين|الاسناد))$/;
  const classroomField = /^(?:(?:student|school|assigned)?classroom(?:id|name)?|section(?:id|name)?)$/i;
  const emailField = 'البريد الإلكتروني';
  const emailWarning = emailField + ' ناقص';
  const guardianField = 'جوال ولي الأمر';
  const guardianMobile = /(?:جوال|الهاتف المحمول|هاتف)\s*ل?ول[يى]\s*الامر|ولي\s*الامر.*(?:جوال|هاتف)|^(?:parent|guardian|father)[._-]?(?:mobile|phone)(?:number|no)?$|^(?:mobile|phone)(?:number)?(?:parent|guardian)$/i;
  const fields = [
    [emailField, /^(?:(?:عنوان )?(?:البريد الالكتروني|البريد الالكترونى|الايميل)(?: للطالب| الخاص بالطالب)?|(?:student|user|personal)?e[-_ ]?mail(?:address)?)\s*[:：*]*$/i],
    ['السجل المدني', /رقم (?:الهوية|السجل المدني|الاقامة)|السجل المدني|^(?:national(?:id(?:number)?|number)|identity(?:id|number)|idnumber|civil(?:id|number)|nin)$/i],
    ['رقم الجوال', /الجوال|الهاتف المحمول|^(?:mobile(?:number)?|phonenumber|phone|parentmobile|guardianmobile)$/i],
  ];
  const normalize = value => String(value ?? '').replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/\s+/g, ' ').trim();
  const valueOf = element => element.matches('input, select, textarea') ? element.value : element.textContent;
  const present = value => !!normalize(value) && !/^(?:[-–—]+|0|null|اختر.*|غير (?:متوفر|محدد|مسند)|لا (?:يوجد|توجد).*)$/i.test(normalize(value));
  const validMobile = value => /^(?:(?:\+966|00966|966)5\d{8}|05\d{8})$/.test(normalize(value).replace(/[\s()\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff-]/g, ''));
  const unassignedClass = /^(?:[-–—]+|0+|00000000-0000-0000-0000-000000000000|null|غير (?:مسند|مسكن|متاح|متوفر|محدد)(?: (?:الى (?:فصل|الفصل)|في (?:فصل|الفصل)|ل(?:فصل|لفصل)))?|بدون فصل|بلا فصل|لا (?:يوجد(?: فصل)?|توجد(?: شعبة)?)(?: مسند[ةه]?)?|لم يتم (?:التسكين|تسكين الطالب|تعيينه على فصل))$/i;
  const noAssignedClass = 'الطالب غير مسند إلى فصل';
  const identityField = 'السجل المدني';
  const identityLabel = /^(?:رقم (?:الهوية(?: الوطنية)?|هوية الطالب|الاقامة)(?:\s*\/\s*الاقامة)?|(?:رقم )?السجل المدني)$/;
  const labelledIdentity = value => /^\d{8,}$/.test(value);
  const auditIdentityNumber = value => labelledIdentity(value) && !validMobile(value);
  function identityNoteFor(identity) {
    if (!identity) return '';
    const notes = [];
    if (identity.startsWith('0')) notes.push('خطأ في رقم الهوية أو الإقامة، يبدأ بصفر');
    if (identity.length !== 10) {
      notes.push(`رقم الهوية أو الإقامة يتكوّن من ${identity.length} خانات، المطلوب 10`);
    }
    return notes.join('، ');
  }
  const studentTableStyles = `
    .audit-section .audit-table tbody .audit-ok td,
    .audit-section .audit-table tbody .audit-alert > * {
      font-weight: bold; print-color-adjust: exact; padding: 9px 12px;
    }
    .audit-section .audit-table tbody .audit-ok td {
      color: #086542; background: #e4f7ee; border: 1px solid #b4e3cf; text-align: right;
    }
    .audit-section .audit-table tbody .audit-alert > * {
      color: #a51e24; background: #fff3f2; border-color: #f4d2ce;
    }
    .audit-section.audit-compact + .audit-section { break-before: auto; }
    .audit-section.audit-compact { break-inside: avoid; }
    .audit-toggle { float: left; padding: 3px 12px; font-size: 13px; border: 1px solid #98cbbb; border-radius: 7px; color: #086542; background: white; cursor: pointer; }
    .audit-toggle:hover { background: #effaf5; }
    .audit-toggle::after { content: ' ▾'; }
    .audit-toggle[aria-expanded=true]::after { content: ' ▴'; }
    .audit-records { max-height: 340px; overflow: auto; border: 1px solid #d4e0dd; border-radius: 8px; margin-top: 6px; }
    .audit-records .audit-table tbody td:first-of-type { color: #086542; font-weight: bold; }
    @media print { .audit-toggle, .audit-records { display: none !important; } }
    .audit-students thead th:first-child { width: 41%; }
    .audit-students thead th:nth-child(2) { width: 19%; }
    .audit-students thead th:nth-child(3) { width: 13%; }
    .audit-students:has(.audit-action) thead th:first-child { width: 26%; }
    .audit-students:has(.audit-action) thead th:nth-child(2) { width: 16%; }
    .audit-students:has(.audit-action) thead th:nth-child(3) { width: 11%; }
    .audit-students .audit-action { width: 18%; text-align: center; }
    .audit-action button { padding: 6px 10px; font-size: 13px; color: #08665c; background: white; border: 1px solid #91c5ba; border-radius: 8px; cursor: pointer; }
    .audit-action button:hover { background: #e1f5ef; }
    .student-without-class .audit-action { font-weight: bold; }
    .audit-students .student-identity { direction: ltr; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
    .audit-table .audit-note { display: block; text-align: center; line-height: 1.5; break-inside: avoid; }
    .audit-table .audit-note + .audit-note { margin-top: 5px; }
    .audit-students .identity-length-note { display: inline-block; max-width: 100%; overflow-wrap: anywhere; background: #fff0b3; color: #624600; border-radius: 3px; padding: 1px 4px; print-color-adjust: exact; }
  `;
  const styles = new CSSStyleSheet();
  styles.replaceSync(studentTableStyles + `
    .audit-options { display:flex; align-items:center; flex-wrap:wrap; gap:10px 22px; padding:10px 14px; margin-bottom:12px; background:white; border:1px solid #d4e5e1; border-radius:10px; }
    .audit-options label { display:inline-flex; gap:7px; align-items:center; cursor:pointer; font-weight:normal; }
    .audit-options input { width:16px; height:16px; margin:0; accent-color:#136b60; cursor:pointer; }
  `);
  shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, styles];
  const dialog = document.createElement('dialog');
  dialog.dir = 'rtl';
  dialog.setAttribute('aria-labelledby', 'data-check-title');
  dialog.innerHTML = '<header><h1 id="data-check-title">التحقق من نقص البيانات</h1><button id="data-check-close" type="button">إغلاق</button></header><section class="body"><div class="audit-options" role="group" aria-label="خيارات التحقق من بيانات الطلاب"><strong>بيانات الطلاب</strong><label><input type="checkbox" id="skip-guardian">استثناء جوال ولي الأمر</label><label><input type="checkbox" id="skip-email">استثناء البريد الإلكتروني للطالب</label></div><div class="toolbar"><button class="primary" id="data-check-start" type="button">بدء التحقق</button><button id="data-check-stop" type="button" hidden>إيقاف التحقق</button><label>اتجاه الطباعة <select id="data-check-orientation"><option value="landscape">عرضي</option><option value="portrait">طولي</option></select></label><button id="data-check-pdf" type="button" disabled>تقرير PDF</button></div><p id="data-check-status" role="status"></p><div class="counts" id="data-check-counts"></div><div class="audit-sections" id="data-check-result" hidden></div></section>';
  shadow.append(dialog);
  const progressBar = document.createElement('progress');
  progressBar.hidden = true;
  progressBar.setAttribute('aria-label', 'تقدّم التحقق من بيانات القسم الحالي');
  progressBar.style.cssText = 'width:100%;accent-color:#136b60;margin-bottom:10px';
  const get = id => dialog.querySelector('#' + id);
  const status = get('data-check-status');
  status.after(progressBar);
  const result = get('data-check-result');
  const counts = get('data-check-counts');
  const start = get('data-check-start');
  const stop = get('data-check-stop');
  const pdf = get('data-check-pdf');
  const skipGuardian = get('skip-guardian');
  const skipEmail = get('skip-email');
  function exclusions() {
    return { guardian: skipGuardian.checked, email: skipEmail.checked };
  }
  let active = null;

  function reportSection(group, rows) {
    const section = document.createElement('section');
    section.className = 'audit-section';
    const title = document.createElement('h2');
    title.textContent = group.title;
    const scroller = document.createElement('div');
    scroller.className = 'audit-table-wrap';
    const table = document.createElement('table');
    const students = group.key === 'students';
    table.className = students ? 'audit-table audit-students' : 'audit-table';
    table.setAttribute('aria-label', group.title);
    table.innerHTML = students
      ? '<thead><tr><th scope="col">اسم الطالب</th><th scope="col">رقم الهوية</th><th scope="col">الحالة</th><th scope="col">نتيجة التحقق</th><th class="audit-action" scope="col">الإجراء</th></tr></thead><tbody></tbody>'
      : '<thead><tr><th scope="col">الاسم أو الفصل</th><th scope="col">الحالة</th><th scope="col">نتيجة التحقق</th></tr></thead><tbody></tbody>';
    let records;
    const body = table.tBodies[0];
    if (!students) {
      const classes = group.key === 'classes';
      const exceptions = rows.filter(row => row[1] !== 'مكتمل' || row[3]?.length);
      if (!exceptions.length) {
        section.classList.add('audit-compact');
        if (rows.length) {
          records = document.createElement('div');
          records.className = 'audit-records';
          records.id = 'audit-records-' + group.key;
          records.hidden = true;
          const toggle = document.createElement('button');
          toggle.type = 'button';
          toggle.className = 'audit-toggle';
          toggle.textContent = 'تفاصيل';
          toggle.setAttribute('aria-controls', records.id);
          toggle.setAttribute('aria-expanded', 'false');
          const complete = rows;
          toggle.onclick = () => {
            if (!records.childElementCount) {
              const grid = document.createElement('table');
              grid.className = 'audit-table';
              grid.setAttribute('aria-label', group.title);
              const head = grid.createTHead().insertRow();
              for (const text of [classes ? 'الفصل' : 'المعلم', 'الحالة', 'نتيجة التحقق']) {
                const th = document.createElement('th');
                th.scope = 'col';
                th.textContent = text;
                head.append(th);
              }
              const data = grid.createTBody();
              for (const [name, state, note] of complete) {
                const row = data.insertRow();
                const label = document.createElement('th');
                label.scope = 'row';
                label.textContent = name;
                row.append(label);
                row.insertCell().textContent = state;
                row.insertCell().textContent = note;
              }
              records.append(grid);
            }
            records.hidden = !records.hidden;
            toggle.setAttribute('aria-expanded', String(!records.hidden));
            toggle.textContent = records.hidden ? 'تفاصيل' : 'إخفاء التفاصيل';
          };
          title.append(toggle);
        }
        table.deleteTHead();
        const line = body.insertRow();
        line.className = rows.length ? 'audit-ok' : 'audit-alert';
        line.insertCell().textContent = !rows.length ? 'لم تُقرأ سجلات للتحقق منها'
          : classes ? 'جميع الفصول مكتملة' : 'جميع بيانات المعلمين مكتملة';
      } else {
        table.tHead.rows[0].cells[0].textContent = classes ? 'الفصل' : 'المعلم';
        table.tHead.rows[0].cells[2].textContent = 'الملاحظة';
      }
      rows = exceptions;
    }
    for (const [name, state, note, , identity, , profile] of rows) {
      const line = body.insertRow();
      if (!students) line.className = 'audit-alert';
      if (group.key === 'students' && state === 'نقص') line.className = 'student-without-class';
      const label = document.createElement('th');
      label.scope = 'row';
      label.textContent = name;
      line.append(label);
      if (students) {
        const cell = line.insertCell();
        cell.className = 'student-identity';
        cell.textContent = identity || '—';
      }
      line.insertCell().textContent = state;
      const details = line.insertCell();
      const warning = students && identityNoteFor(identity);
      for (const part of note.split(' · ')) {
        const item = document.createElement('div');
        item.className = 'audit-note';
        if (students && (part === warning || part === emailWarning || part === guardianField + ' ناقص')) {
          const marker = document.createElement('mark');
          marker.className = 'identity-length-note';
          marker.textContent = part;
          item.append(marker);
        } else item.textContent = part;
        details.append(item);
      }
      if (students) {
        const action = line.insertCell();
        action.className = 'audit-action';
        if (state === 'نقص') {
          action.textContent = 'تحتاج تسكين الطالب لفصل';
        } else if (state === 'للمراجعة' && profile?.origin === location.origin && routes.students.test(profile.pathname)) {
          const edit = document.createElement('button');
          edit.type = 'button';
          edit.textContent = 'تعديل بيانات الطالب';
          edit.title = 'فتح بيانات ' + name + ' في تبويب جديد';
          edit.onclick = () => window.open(profile.href, '_blank', 'noopener,noreferrer');
          action.append(edit);
        } else action.textContent = '—';
      }
    }
    if (!body.rows.length) {
      const message = body.insertRow().insertCell();
      message.colSpan = students ? 5 : 3;
      message.textContent = 'لم تظهر مشاكل مؤكدة في الحقول التي أمكن التحقق منها';
    }
    scroller.append(table);
    section.append(title, scroller);
    if (records) section.append(records);
    return section;
  }

  function link(control, base) {
    const values = ['data-href', 'data-url', 'data-link', 'data-action-url', 'href'].map(attribute => control.getAttribute(attribute));
    for (const [, value] of (control.getAttribute('onclick') ?? '').matchAll(/['"]([^'"]+)['"]/g)) values.push(value);
    for (const value of values.filter(Boolean)) {
      const url = URL.parse(value, base);
      if (url?.origin === location.origin && !url.username && !url.password && url.pathname !== '/' && !value.startsWith('#')) {
        url.hash = '';
        return url;
      }
    }
    return null;
  }

  function detailLink(group, target, source, control) {
    if (target.pathname === source.pathname) return false;
    if (group === 'classes') return timetableRoute.test(target.pathname);
    const route = routes[group];
    if (!route.test(target.pathname)) return false;
    const parts = target.pathname.replace(route, '').split('/').filter(Boolean);
    const action = /^(?:details?|view|edit|index|studentdetails|teacherdetails|editstudent|editteacher)$/i;
    const readAction = action.test(parts[0] ?? '');
    if (readAction) parts.shift();
    if (parts.length !== (group === 'students' ? 2 : 1) && !(readAction && parts.length === 1)) return false;
    const label = normalize([control.textContent, control.title, control.getAttribute('aria-label')].filter(Boolean).join(' '));
    if (/حذف|ازالة|الغاء|نقل|تعطيل|delete|remove|disable|transfer/i.test(label)) return false;
    return parts.every(part => /^(?:\d+|[a-z0-9%+_=.~-]{8,})$/i.test(part)
      && !/^(?:delete|remove|deactivate|disable|transfer|reset|delete.+|remove.+|disable.+|transfer.+)$/i.test(part));
  }

  async function read(url, signal, verifiedListPath = '', samePath = false, verifyStudent = false, temporary = false) {
    const response = await fetch(url, { credentials: 'same-origin', cache: temporary ? 'no-store' : 'default', signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
    const actual = URL.parse(response.url);
    const identityParam = target => [...target.searchParams].find(([key]) => /^(?:userid|studentid)$/i.test(key))?.[1];
    if (!response.ok || actual?.origin !== location.origin
        || (samePath && actual.pathname.replace(/\/$/, '').toLowerCase() !== url.pathname.replace(/\/$/, '').toLowerCase())
        || (verifyStudent && identityParam(url) && identityParam(actual)?.toLowerCase() !== identityParam(url).toLowerCase())
        || (actual.pathname !== verifiedListPath && ![...Object.values(routes), timetableRoute].some(route => route.test(actual.pathname)))) throw Error('تعذّرت قراءة الصفحة');
    return new DOMParser().parseFromString(await response.text(), 'text/html');
  }

  async function liveClassList(url, signal, forPlans = false) {
    const frame = document.createElement('iframe');
    frame.className = 'taqareeri-schedule-frame';
    frame.title = 'قراءة الفصول المدرسية';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.src = url.href;
    document.body.append(frame);
    try {
      const snapshots = [];
      const visited = new Set();
      for (let page = 1; page <= 200; page += 1) {
        const deadline = performance.now() + (forPlans ? 12000 : 7000);
        let next = null;
        let loaded = false;
        let stableSignature = '';
        let stableSince = 0;
        while (performance.now() < deadline) {
          if (forPlans && signal.aborted) return { snapshots, incomplete: true };
          signal.throwIfAborted();
          const doc = frame.contentDocument;
          const current = URL.parse(doc?.URL ?? '');
          if (current?.origin === location.origin && routes.classes.test(current.pathname) && doc.readyState !== 'loading') {
            const links = [...doc.querySelectorAll(controls)].map(node => link(node, current))
              .filter(target => target && (timetableRoute.test(target.pathname) || (forPlans && classStudentsRoute.test(target.pathname))));
            const signature = [...new Set(links.map(target => target.href))].sort().join('\n');
            const pager = doc.querySelector(classPagination);
            const pagerLabels = [...pager?.querySelectorAll('a, button, [role="button"]') ?? []]
              .map(node => normalize(node.textContent)).join('|');
            const pageState = signature + '|' + pagerLabels;
            if (pageState !== stableSignature) {
              stableSignature = pageState;
              stableSince = performance.now();
            }
            const settlingTime = pagerLabels ? 350 : 1800;
            if (signature && !visited.has(signature) && performance.now() - stableSince >= settlingTime) {
              visited.add(signature);
              snapshots.push({ doc: doc.cloneNode(true), url: current });
              next = nextClassControl(doc, current, page);
              loaded = true;
              break;
            }
          }
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        if (!loaded) return { snapshots, incomplete: true };
        if (!next) return { snapshots, incomplete: false };
        if (page < 200) next.click();
      }
      return { snapshots, incomplete: true };
    } finally {
      frame.remove();
    }
  }

  function nextClassControl(doc, url, page = 1) {
    const livePager = doc.querySelector(classPagination);
    const pagers = livePager ? [livePager] : [...doc.querySelectorAll(pagination)];
    const elements = [...new Set(pagers.flatMap(pager => [...pager.querySelectorAll('a, button, [role="button"]')]))];
    function markedWithinPager(node, selector) {
      const marker = node.closest(selector);
      return !!marker && node.closest(pagination)?.contains(marker);
    }
    const disabled = node => markedWithinPager(node, '.disabled, [disabled], [aria-disabled="true"], [hidden]')
      || doc.defaultView?.getComputedStyle(node).pointerEvents === 'none';
    const enabled = elements.filter(node => !disabled(node));
    const isCurrent = node => markedWithinPager(node, '.active, [aria-current="page"], [aria-selected="true"]');
    const current = enabled.find(isCurrent);
    const number = Number(normalize(current?.textContent)) || page;
    const candidates = enabled.filter(node => !isCurrent(node));
    const numbered = candidates.find(node => normalize(node.textContent) === String(number + 1));
    const last = livePager && [...livePager.querySelectorAll('a, button, [role="button"]')]
      .find(node => /^(?:الاخير|last)$/i.test(normalize(node.textContent)));
    const forward = numbered ?? candidates.find(node => {
      const label = [node.getAttribute('aria-label'), node.title, node.textContent].map(normalize);
      return node.matches('[rel="next"], .next a, .next button, a.next, button.next')
        || label.some(value => /^(?:التالي|الصفحة التالية|next|next page)$/i.test(value));
    });
    const target = forward && link(forward, url);
    if (forward?.closest(classPagination) && ![...target?.searchParams.keys() ?? []].some(key => pageParameter.test(key))) {
      if (numbered || !last || !disabled(last)) return forward;
      return null;
    }
    return forward && (!target || target.pathname !== url.pathname || target.href === url.href) ? forward : null;
  }

  function placementTitle(control, target, pageUrl) {
    const id = url => url.pathname.split('/').filter(Boolean).at(-1);
    for (let block = control.parentElement; block && block.tagName !== 'BODY'; block = block.parentElement) {
      const shared = [...block.querySelectorAll(controls)].some(node => {
        const url = link(node, pageUrl);
        return url && classStudentsRoute.test(url.pathname) && id(url) !== id(target);
      });
      if (shared) break;
      if (block.dataset.classroomName) return block.dataset.classroomName;
      const names = [...block.querySelectorAll('[data-classroom-name],.card-title,h2,h3,h4,h5,h6')]
        .map(node => (node.dataset.classroomName || node.textContent).trim()).filter(Boolean);
      const title = names.find(name => /مقررات العام|الثانوية|المرحلة|السنة|المسار|الصف/.test(name));
      if (title) return title;
      if (block.matches('.card,.box,tr') && names.length === 1) return names[0];
    }
    return '';
  }

  function classCard(control, forPlans = false) {
    const titlePattern = forPlans ? /المرحلة|الصف|الفصل|الثانوية|السنة|المسار/ : /المرحلة|الصف|الفصل/;
    for (let block = control.parentElement; block && block.tagName !== 'BODY'; block = block.parentElement) {
      const titles = [...block.querySelectorAll('h2,h3,h4,h5,h6,.card-title,[data-classroom-name]')]
        .filter(node => titlePattern.test(normalize(node.textContent)) || (forPlans && node.hasAttribute('data-classroom-name')));
      if (titles.length === 1) return titles[0];
      if (titles.length > 1) break;
    }
    return null;
  }

  function formFields(doc, students) {
    const values = new Map();
    const mobileInputs = new Set();
    function add(label, value, fromInput = false) {
      const field = students && guardianMobile.test(normalize(label)) ? [guardianField] : fields.find(([, pattern]) => pattern.test(normalize(label)));
      if (!field) return;
      // Prefer actual form controls over nearby labels and display text.
      if (students && (field[0] === guardianField || field[0] === 'رقم الجوال')) {
        if (!fromInput && mobileInputs.has(field[0])) return;
        if (fromInput && !mobileInputs.has(field[0])) {
          values.delete(field[0]);
          mobileInputs.add(field[0]);
        }
      }
      const current = values.get(field[0]) ?? [];
      current.push(value);
      values.set(field[0], current);
    }
    for (const element of doc.querySelectorAll('input:not([type="hidden"]):not([type="password"]), select, textarea')) {
      const label = [...element.labels ?? []].map(node => node.textContent).join(' ');
      const keys = [label, element.getAttribute('aria-label'), element.name?.split('.').at(-1), element.id, element.type === 'email' && !label && !element.name && !element.id ? 'email' : ''];
      const guardian = students && [label, element.getAttribute('aria-label'), element.placeholder, element.name, element.id, element.previousElementSibling?.matches('label') ? element.previousElementSibling.textContent : ''].some(key => guardianMobile.test(normalize(key)));
      if (guardian) {
        add(guardianField, valueOf(element), true);
        continue;
      }
      const key = keys.find(key => fields.some(([, pattern]) => pattern.test(normalize(key))));
      if (key) add(key, valueOf(element), true);
    }
    for (const label of doc.querySelectorAll('dt, th, label:not([for])')) {
      const next = label.nextElementSibling;
      if (!next || label.querySelector('input,select,textarea')) continue;
      if (students && guardianMobile.test(normalize(label.textContent))) {
        const selector = 'input:not([type="hidden"]):not([type="password"]):not([type="email"])';
        const input = next.matches(selector) ? next : next.querySelector(selector);
        if (input) add(guardianField, valueOf(input), true);
        else if (!mobileInputs.has(guardianField) && !next.matches('input,label,select,textarea') &&
                 !next.querySelector('input,select,textarea') && (!present(next.textContent) || /[0-9]/.test(normalize(next.textContent)))) {
          add(guardianField, next.textContent);
        }
        continue;
      }
      add(label.textContent, valueOf(next));
    }
    return values;
  }

  function studentClassValues(root, display = false) {
    if (!root) return [];
    const values = [];
    const isLabel = text => classroomLabel.test(normalize(String(text ?? '').replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')).replace(/\s*[:：*]\s*$/, ''));
    const table = root.matches?.('tr') ? root.closest('table') : null;
    const headers = table?.tHead?.rows[0]?.cells ?? table?.rows[0]?.cells;
    if (headers && headers.length === root.cells.length && [...headers].every(cell => cell.colSpan === 1 && cell.rowSpan === 1)
        && [...root.cells].every(cell => cell.colSpan === 1 && cell.rowSpan === 1)) {
      for (const [index, cell] of [...headers].entries()) {
        if (cell.tagName === 'TH' && isLabel(cell.textContent)) values.push(root.cells[index].textContent);
      }
    }
    for (const element of root.querySelectorAll('input, select, textarea')) {
      const keys = [element.name?.split('.').at(-1), element.id];
      const named = keys.some(key => classroomField.test(key ?? ''));
      if (named || (element.type !== 'hidden' && (isLabel(element.getAttribute('aria-label'))
          || [...element.labels ?? []].some(label => isLabel(label.textContent))))) {
        if (element.matches('select')) {
          const option = element.selectedOptions[0];
          if (option) values.push(/^(?:اختر|اختيار)(?:\s|$)/.test(normalize(option.textContent)) ? '' : display ? option.textContent : option.value);
        } else if (!display || element.type !== 'hidden') {
          values.push(element.value);
        }
      }
    }
    for (const element of root.querySelectorAll('dd, dt, li, p, div, span, strong, b, label, td, th, small')) {
      const text = display ? element.textContent.trim() : normalize(element.textContent);
      const separator = text.search(/[:：]/);
      if (separator >= 0 && isLabel(text.slice(0, separator))) {
        // A label may share its container with the group and student status.
        const value = text.slice(separator + 1).split(/\s*(?:[اأإ]سم\s+(?:مجموعة|المجموعة)[^:：]*|حالة\s+الطالب|(?:[اأإ]سم\s+)?الصف)\s*[:：]/)[0].trim();
        if ((value || element.matches('p, div, li, dd, td'))
            && !element.querySelector('input, select, textarea')) values.push(value);
      }
      if (isLabel(text) && element.nextElementSibling
          && element.matches('dt, th, label:not([for]), span, strong, b')) {
        const next = element.nextElementSibling;
        if (!next.matches('input, select, textarea') && !next.querySelector('input, select, textarea')
            && !/[:：]/.test(next.textContent)) values.push(next.textContent);
      }
    }
    return values.map(value => value.replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim())
      .filter(value => !/^(?:تعذر.*|غير معروف|لم يتم التحقق)$/.test(normalize(value)));
  }

  function studentClass(root) {
    const known = studentClassValues(root).map(normalize);
    if (known.some(value => value && !unassignedClass.test(value))) return true;
    return known.length ? false : null;
  }

  function displayedStudentClass(root) {
    return studentClassValues(root, true).find(value => /\p{L}/u.test(value)
      && !unassignedClass.test(normalize(value)) && !/^(?:اختر|اختيار)(?:\s|$)/.test(normalize(value))) || '';
  }

  function studentLinkId(url) {
    return [...url.searchParams].find(([key, value]) => /^(?:userid|studentid)$/i.test(key) && value)?.[1].toLowerCase() || '';
  }

  function studentReportIds(root, source) {
    const ids = new Set();
    function add(value) {
      const id = String(value ?? '').trim();
      if (/^[\w%+/=.-]{1,256}$/.test(id) && !/^0+$/.test(id)) {
        ids.add(/^[\da-f-]+$/i.test(id) ? id.toLowerCase() : id);
      }
    }
    for (const node of [root, ...root.querySelectorAll('[data-student-id], [data-user-id], input[name="StudentId" i], input[name="UserId" i]')]) {
      add(node.dataset.studentId);
      add(node.dataset.userId);
      if (node.matches('input[name="StudentId" i], input[name="UserId" i]')) add(node.value);
    }
    for (const url of [source, ...[...root.querySelectorAll('a[href]')].map(anchor => URL.parse(anchor.getAttribute('href'), source))]) {
      if (url?.origin !== source.origin || !/^(?:\/SchoolManagment\/Students\/|\/SchoolManagmentReports\/StudentStatistics\/StudentDetaild?Report(?:\/|$))/i.test(url.pathname)) continue;
      for (const [field, value] of url.searchParams) if (/^(?:StudentId|UserId)$/i.test(field)) add(value);
    }
    return [...ids];
  }

  function labelledStudentIdentities(row, heading, { audit = false, includeStudentNumber = false } = {}) {
    const identityIndex = [...heading?.cells ?? []].findIndex(cell => identityLabel.test(normalize(cell.textContent).replace(/\s*[:：*]\s*$/, '')));
    const labelledNumbers = [...row.querySelectorAll('p, li, div, span, dd, td')]
      .map(node => normalize(node.textContent).match(/^([^:：]+)[:：]\s*(\d{8,})(?!\d)/))
      .filter(match => match && identityLabel.test(match[1].trim())).map(match => match[2]);
    const numberAttributes = includeStudentNumber ? [row.dataset.studentNumber, row.querySelector('[data-student-number]')?.dataset.studentNumber] : [];
    return new Set([row.dataset.nationalId, row.querySelector('[data-national-id]')?.dataset.nationalId,
      row.cells?.[identityIndex]?.textContent, ...labelledNumbers, ...numberAttributes.filter(value => !audit || !validMobile(value))].map(normalize)
      .filter(value => audit ? labelledIdentity(value) : /^\d{10}$/.test(value)));
  }

  function loginStudent(row, heading, listedClass, source, includeReportIds) {
    const keys = labelledStudentIdentities(row, heading);
    const classroom = displayedStudentClass(row);
    const record = { key: keys.size === 1 ? keys.values().next().value : '', classroom: classroom || (listedClass === false ? 'بلا فصل' : '') };
    if (includeReportIds) {
      record.studentIds = studentReportIds(row, source);
      // An empty field or a default select is not an explicit unassignment.
      if (listedClass === false && !studentClassValues(row, true).some(v => v && unassignedClass.test(normalize(v)))) {
        record.listedClass = null;
        record.classroom = '';
      }
    }
    return record;
  }

  function profileIdentity(doc, name) {
    const markers = doc.querySelectorAll('h2,h3,h4,h5,h6,.card-title,[data-student-name],strong,b,p,span,div');
    const results = new Set();
    for (const node of markers) {
      if (normalize(node.dataset.studentName || node.textContent) !== name) continue;
      let area = node.parentElement;
      for (let level = 0; level < 4 && area && area !== doc.body; level++, area = area.parentElement) {
        if (area.matches('form,main') || area.querySelector('input:not([type="hidden"]), select, textarea')) break;
        const digits = new Set();
        const walker = doc.createTreeWalker(area, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          if (walker.currentNode.parentElement.closest('script,style,template,[hidden]')) continue;
          const number = normalize(walker.currentNode.textContent);
          if (auditIdentityNumber(number)) digits.add(number);
        }
        if (!digits.size) continue;
        for (const number of digits) results.add(number);
        break;
      }
    }
    return results;
  }

  function nativeProfileIdentities(doc) {
    const result = new Set();
    for (const element of doc.querySelectorAll('input#NationalId, input[name="NationalId" i], input[name$=".NationalId" i], .mb-0.fw-medium.mx-3 small')) {
      const number = normalize(valueOf(element).replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ''))
        .replace(/^(?:رقم\s+)?(?:الهوي[ةه](?: الوطنية)?|السجل المدني|الاقام[ةه])\s*[:：]\s*/, '');
      if (element.matches('input') ? labelledIdentity(number) : auditIdentityNumber(number)) result.add(number);
    }
    return result;
  }

  function inspect(group, doc, listedClass, student, skip = {}) {
    if (group === 'classes') {
      const grid = [...doc.querySelectorAll('table')].find(table =>
        [...table.rows].some(row => [...row.cells].filter(cell => /^(?:الحص[ةه]|حص[ةه])\s+/.test(normalize(cell.textContent))).length >= 2));
      if (!grid) {
        if (/(?:لا يوجد جدول|لا توجد حصص مسندة)/.test(normalize(doc.body.textContent))) return ['نقص', 'لا يوجد جدول'];
        return ['غير متحقق', 'تعذّر التحقق من خانات جدول الفصل'];
      }
      const isPeriod = cell => /^(?:الحص[ةه]|حص[ةه])\s+/.test(normalize(cell.textContent));
      const header = [...grid.rows].find(row => [...row.cells].filter(isPeriod).length >= 2);
      const columns = [...header.cells].flatMap((cell, index) => isPeriod(cell) ? [index] : []);
      const days = [...grid.rows].filter(row => [...row.cells].some(cell =>
        school.weekdays.some(day => normalize(day) === normalize(cell.textContent))));
      const entries = days.flatMap(row => columns.map(index =>
        row.cells.length === header.cells.length && [...row.cells].every(cell => cell.colSpan === 1 && cell.rowSpan === 1)
          ? row.cells[index] : null));
      let assigned = 0;
      let gaps = 0;
      const emptySlot = /^(?:[-–—]+|لا (?:يوجد|توجد) (?:حصة|معلم|مادة)(?: مسند(?:ة)?)?|غير مسند(?:ة)?)$/;
      for (const cell of entries) {
        if (!cell) continue;
        const text = normalize(cell.textContent);
        const teacher = text.match(/(?:^|\s)(?:اسم )?المعلم\s*[:：]\s*([^:：]+?)(?=\s+(?:تغيير|اختيار|تعديل)\s+معلم|$)/)?.[1];
        const select = cell.querySelector('select');
        const option = select?.selectedOptions[0];
        if ((present(teacher) && !emptySlot.test(normalize(teacher)))
            || (option && present(option.value) && present(option.textContent) && !emptySlot.test(normalize(option.textContent)))
            || (!select && present(text) && !emptySlot.test(text) && !/^(?:المعلم|اسم المعلم)\s*[:：]?$/.test(text))) {
          assigned += 1;
        } else if (emptySlot.test(text) || (select && !select.disabled && option && /^(?:اختر|اختيار) (?:المادة|المقرر)/.test(normalize(option.textContent)))) {
          gaps += 1;
        }
      }
      if (gaps) return ['للمراجعة', 'خانات بلا حصة مسندة: ' + gaps];
      return assigned && assigned === entries.length ? ['مكتمل', 'خانات الجدول المقروءة ممتلئة']
        : ['غير متحقق', 'تعذّر التحقق من بعض خانات جدول الفصل'];
    }
    const values = doc ? formFields(doc, group === 'students') : new Map();
    let identity;
    let identityConflict = false;
    if (student) {
      const explicit = values.get(identityField);
      const candidates = new Set([...(explicit ?? []), ...student.identities].map(normalize).filter(labelledIdentity));
      if (doc) for (const number of nativeProfileIdentities(doc)) candidates.add(number);
      if (!candidates.size && doc) {
        for (const number of profileIdentity(doc, student.name)) candidates.add(number);
      }
      if (candidates.size === 1) {
        identity = candidates.values().next().value;
        values.set(identityField, [identity]);
      } else if (candidates.size > 1 || explicit?.some(present)) {
        identityConflict = candidates.size > 1;
        values.delete(identityField);
      }
    }
    const issues = [];
    const unavailable = [];
    const assigned = group === 'students' ? listedClass ?? (doc ? studentClass(doc) : null) : null;
    if (group === 'students') {
      const guardianNumbers = skip.guardian ? undefined : values.get(guardianField);
      if (guardianNumbers && !guardianNumbers.some(present)) issues.push(guardianField + ' ناقص');
      else if (guardianNumbers && !guardianNumbers.some(validMobile)) issues.push('صيغة جوال ولي الأمر تحتاج مراجعة');
      if (assigned === null) unavailable.push('الفصل');
      if (assigned === false) issues.push(noAssignedClass);
    }
    for (const [field] of fields) {
      if (field === emailField && (group !== 'students' || skip.email)) continue;
      const entries = values.get(field);
      if (!entries) unavailable.push(field);
      else if (!entries.some(present)) issues.push(field + ' ناقص');
      else if (field === 'رقم الجوال' && entries.filter(present).some(value => !validMobile(value))) issues.push('صيغة رقم الجوال تحتاج مراجعة');
    }
    const identityNote = identityNoteFor(identity);
    if (identityNote) issues.push(identityNote);
    if (issues.length) return [assigned === false ? 'نقص' : 'للمراجعة', issues.join(' · '), unavailable, identity, identityConflict];
    if (unavailable.length) return ['غير متحقق', 'تعذّر التحقق من: ' + unavailable.join('، '), unavailable, identity, identityConflict];
    return ['مكتمل', 'الحقول المفحوصة مكتملة', unavailable, identity, identityConflict];
  }

  async function discoverRecords(group, signal, classroomStudents = false, loginRoster = null, forPlans = false) {
    const route = routes[group];
    const base = new URL(location.href);
    const schoolKey = url => [...url.searchParams].find(([key]) => key.toLowerCase() === 'schoolid')?.[1];
    const selectedSchool = schoolKey(base);
    const scopeMatches = url => !selectedSchool || !schoolKey(url) || schoolKey(url) === selectedSchool;
    const classesLabel = /^(?:الفصول المدرسية|الفصول والبرامج الدراسية|ادارة الفصول(?: المدرسية)?)$/;
    const isClassesPage = group === 'classes' && ([...document.querySelectorAll('h1,h2,h3')].some(node => classesLabel.test(normalize(node.textContent)))
      || classesLabel.test(normalize(document.title.split('|').at(-1))));
    const nav = [...document.querySelectorAll(controls)].filter(control => !control.closest('tr') && !control.closest(pagination))
      .flatMap(control => {
        const url = link(control, base);
        const label = [control.textContent, control.title, control.getAttribute('aria-label')].some(value => classesLabel.test(normalize(value)));
        return url && scopeMatches(url) && (route.test(url.pathname) || (group === 'classes' && label)) ? [url] : [];
      });
    const isDetailsPage = forPlans && classStudentsRoute.test(base.pathname);
    const list = loginRoster?.url ?? (!isDetailsPage && (route.test(base.pathname) || isClassesPage) ? base
      : nav.find(url => (!forPlans || !classStudentsRoute.test(url.pathname)) && selectedSchool && schoolKey(url) === selectedSchool)
        ?? nav.find(url => !forPlans || !classStudentsRoute.test(url.pathname))
        ?? new URL(group === 'classes' ? '/SchoolStructure/ClassRooms' : '/SchoolManagment/' + group, base));
    if (selectedSchool && !schoolKey(list)) list.searchParams.set('SchoolId', selectedSchool);
    const records = new Map();
    const pages = new Map([[list.href, list]]);
    const seen = new Set();
    let incomplete = false;
    while (pages.size && seen.size < 200) {
      const [href, url] = pages.entries().next().value;
      pages.delete(href);
      seen.add(href);
      let snapshots = [];
      if (forPlans && signal.aborted) { incomplete = true; break; }
      if (group === 'classes' && nativeClassList.test(url.pathname)
          && ![...url.searchParams.keys()].some(key => pageParameter.test(key))) {
        const live = await liveClassList(url, signal, forPlans);
        snapshots = live.snapshots;
        incomplete ||= live.incomplete;
      }
      if (!snapshots.length) {
        let doc;
        try { doc = href === base.href ? document : await read(url, signal, list.pathname, Boolean(loginRoster?.url), false, loginRoster?.temporary); } catch {
          if (!forPlans) signal.throwIfAborted();
          incomplete = true;
          continue;
        }
        snapshots = [{ doc, url }];
        if (group === 'classes' && routes.classes.test(url.pathname) && !nativeClassList.test(url.pathname) &&
            (nextClassControl(doc, url) || ![...doc.querySelectorAll(controls)].some(node => {
              const target = link(node, url) ?? url;
              return detailLink(group, target, url, node) || (forPlans && classStudentsRoute.test(target.pathname));
            }))) {
          const live = await liveClassList(url, signal, forPlans);
          if (live.snapshots.length) snapshots = live.snapshots;
          incomplete ||= live.incomplete;
        }
      }
      for (const { doc: pageDoc, url: pageUrl } of snapshots) {
        const studentCards = new WeakSet();
        const pageControls = loginRoster ? [...pageDoc.querySelectorAll(controls + ', button, [role="button"]')]
          .filter(control => control.matches(controls) || control.closest(pagination)) : pageDoc.querySelectorAll(controls);
        for (const control of pageControls) {
          const target = link(control, pageUrl);
          const inPager = control.closest(pagination);
          const disabled = control.closest('.disabled, [disabled], [aria-disabled="true"]');
          const hasPageParameter = target && [...target.searchParams.keys()].some(key => pageParameter.test(key));
          const sameList = target?.pathname.toLowerCase() === list.pathname.toLowerCase();
          if (loginRoster && inPager && !disabled && (!hasPageParameter || !sameList || !scopeMatches(target))
              && !control.closest('.active, [aria-current="page"]')
              && /^(?:\d+|التالي(?:ة)?|الصفحة التالية|next)$/i.test(normalize(control.getAttribute('aria-label') || control.title || control.textContent))) {
            incomplete = true;
          }
          if (!target || !scopeMatches(target)) continue;
          if (inPager || (group === 'classes' && target.pathname === pageUrl.pathname && hasPageParameter)
              || (loginRoster && sameList && hasPageParameter)) {
            if (group === 'classes' && (!hasPageParameter || target.pathname !== pageUrl.pathname)) continue;
            if (loginRoster && (!hasPageParameter || !sameList)) continue;
            if (!disabled
                && (route.test(target.pathname) || target.pathname === list.pathname)) {
              if (selectedSchool && !schoolKey(target)) target.searchParams.set('SchoolId', selectedSchool);
              if (loginRoster) {
                const type = [...pageUrl.searchParams].find(([key]) => key.toLowerCase() === 'studenttype');
                if (type && ![...target.searchParams.keys()].some(key => key.toLowerCase() === 'studenttype')) target.searchParams.set(...type);
              }
              if (group === 'classes') {
                const semester = [...pageUrl.searchParams].find(([key]) => key.toLowerCase() === 'semesterid')?.[1];
                if (semester && ![...target.searchParams.keys()].some(key => key.toLowerCase() === 'semesterid')) {
                  target.searchParams.set('SemesterId', semester);
                }
              }
              if (!seen.has(target.href)) pages.set(target.href, target);
            }
            continue;
          }
          const row = (group === 'students' && control.closest('tr, .card, .box, [data-student-name]'))
            || control.closest('tr, .card, .box, li, [data-student-name], [data-teacher-name], [data-classroom-name]');
          const classSchedule = forPlans && timetableRoute.test(target.pathname);
          const matchesRecord = forPlans ? classSchedule || classStudentsRoute.test(target.pathname)
            : classroomStudents ? classStudentsRoute.test(target.pathname) : detailLink(group, target, pageUrl, control);
          if (!matchesRecord || (!forPlans && records.has(target.href))) continue;
          const placementName = classroomStudents === 'placement' ? placementTitle(control, target, pageUrl) : '';
          const classTitle = group === 'classes' && classroomStudents !== 'placement' ? classCard(control, forPlans) : null;
          if (!row && !classTitle && !placementName) continue;
          const heading = row?.closest('table')?.tHead?.rows[0];
          const nameIndex = heading ? [...heading.cells].findIndex(cell => {
            const label = normalize(cell.textContent);
            return /^(?:الاسم(?: الكامل)?|اسم (?:الطالب|المعلم|الفصل))$/.test(label)
              || (group === 'classes' && label === 'الفصل');
          }) : -1;
          const label = placementName || classTitle?.dataset.classroomName || classTitle?.textContent || row?.dataset.studentName || row?.dataset.teacherName || row?.dataset.classroomName
            || row?.cells?.[nameIndex]?.textContent || row?.querySelector('[data-name], .card-title, h3, h4, h5')?.textContent
            || [...row?.querySelectorAll('td') ?? []].find(cell => /\p{L}/u.test(cell.textContent))?.textContent;
          const name = loginRoster || classroomStudents === 'placement' ? label?.replace(/\s+/g, ' ').trim() : normalize(label);
          if (name) {
            // A single student card can contain both edit and details links.
            if (loginRoster?.includeReportIds && row) {
              if (studentCards.has(row)) continue;
              studentCards.add(row);
            }
            if (forPlans) {
              const record = records.get(name) ?? { name, url: null };
              if (classSchedule) record.url = target;
              else record.rosterUrl = target;
              records.set(name, record);
              continue;
            }
            const listedClass = group === 'students' ? studentClass(row) : null;
            const studentData = loginRoster ? loginStudent(row, heading, listedClass, target, loginRoster.includeReportIds)
              : group === 'students' ? { identities: labelledStudentIdentities(row, heading, { audit: true }), classroom: displayedStudentClass(row) } : {};
            if (loginRoster?.includeReportIds && studentData.key === '') {
              const native = nativeProfileIdentities(row);
              if (native.size === 1) studentData.key = native.values().next().value;
            }
            records.set(target.href, { name, url: target, listedClass, ...studentData });
          }
        }
      }
    }
    return { records: [...records.values()], incomplete: incomplete || !!pages.size || !records.size };
  }

  async function collect(group, signal, progress, skip) {
    const { records: jobs, incomplete } = await discoverRecords(group, signal);
    const rows = [];
    let index = 0;
    let completed = 0;
    let readCount = 0;
    await Promise.all(Array.from({ length: Math.min(6, jobs.length) }, async () => {
      while (index < jobs.length) {
        signal.throwIfAborted();
        const position = index++;
        const { name, url, listedClass, identities } = jobs[position];
        const student = group === 'students' ? { name, identities: identities ?? [] } : undefined;
        try {
          const doc = await read(url, signal, '', Boolean(student), Boolean(student));
          rows[position] = [name, ...inspect(group, doc, listedClass, student, skip)];
          if (student) rows[position][6] = url;
          if (student && rows[position][3]?.includes(identityField) && !jobs[position].classroom && listedClass !== false) {
            jobs[position].classroom = displayedStudentClass(doc);
          }
          readCount += 1;
        } catch {
          signal.throwIfAborted();
          rows[position] = listedClass === false ? [name, ...inspect(group, null, listedClass, student, skip)]
            : [name, 'غير متحقق', 'تعذّرت قراءة السجل'];
        }
        progress(++completed, jobs.length);
      }
    }));
    if (group === 'students') await recoverStudentIdentities(jobs, rows, incomplete, signal, progress);
    if (incomplete) rows.push(['—', 'غير متحقق', 'تغطية القسم ناقصة. افتح صفحة الإدارة التابعة للمدرسة ثم أعد التحقق.']);
    return { rows, readCount, incomplete };
  }

  const classNameKey = name => normalize((name ?? '').split(/\s+[-–—]\s+/).at(-1)).replace(/[^\p{L}\p{N}]/gu, '');

  // Read only the ambiguous cards. Identifiers stay in this collection pass.
  async function examEvidence(pending, classes, signal) {
    const limited = AbortSignal.any([signal, AbortSignal.timeout(25000)]);
    async function visit(items, fn) {
      let next = 0;
      await Promise.all(Array.from({ length: Math.min(items.length, 4) }, async () => {
        while (next < items.length && !limited.aborted) {
          try { await fn(items[next++]); } catch { signal.throwIfAborted(); }
        }
      }));
      signal.throwIfAborted();
    }
    await visit(pending.filter(s => s.url && (!s.key || !s.classroom)), async s => {
      const doc = await read(s.url, limited, '', true, true, true);
      const keys = new Set([...(formFields(doc, true).get(identityField) ?? []), ...nativeProfileIdentities(doc)]
        .map(normalize).filter(labelledIdentity));
      if (keys.size > 1 || (keys.size && s.key && !keys.has(s.key))) {
        s.conflict = true;
        return;
      }
      s.key ||= keys.values().next().value;
      const ids = studentReportIds(doc.body, s.url);
      if (ids.length === 1) s.studentIds = [...new Set([...s.studentIds, ...ids])];
      const classroom = displayedStudentClass(doc);
      if (classroom) s.profileRoom = classroom;
      else if (studentClassValues(doc, true).some(value => value && unassignedClass.test(normalize(value)))) s.profileRoom = 'بلا فصل';
    });
    const entries = [];
    if (!pending.some(s => s.key || s.studentIds.length) || limited.aborted) return entries;
    let rooms = classes.filter(c => c.rosterUrl).map(c => ({ name: c.name, url: c.rosterUrl }));
    if (rooms.length < classes.length || !rooms.length) {
      try {
        const more = await discoverRecords('classes', limited, true);
        for (const c of more.records) if (!rooms.some(r => r.url.pathname === c.url.pathname)) rooms.push(c);
      } catch { signal.throwIfAborted(); }
    }
    await visit(rooms, async room => {
      const rows = await classIdentityEntries(room.url, limited, true);
      for (const row of rows) entries.push({ ...row, classroom: room.name });
    });
    return entries;
  }

  async function classIdentityEntries(url, signal, forExams = false) {
    const pages = new Map([[url.href, url]]);
    const seen = new Set();
    const entries = [];
    while (pages.size && seen.size < 30) {
      const [href, page] = pages.entries().next().value;
      pages.delete(href);
      seen.add(href);
      const doc = await read(page, signal, '', true, false, forExams);
      for (const row of doc.querySelectorAll('tbody tr, .card, .box, [data-student-name]')) {
        const heading = row.closest('table')?.tHead?.rows[0];
        const identities = labelledStudentIdentities(row, heading, { audit: true, includeStudentNumber: true });
        if (identities.size > 1 || (!forExams && !identities.size)) continue;
        const nameIndex = [...heading?.cells ?? []].findIndex(cell => /^(?:اسم الطالب|الاسم(?: الكامل)?)$/.test(normalize(cell.textContent)));
        const name = normalize(row.dataset.studentName || row.cells?.[nameIndex]?.textContent
          || row.querySelector('[data-name], .card-title, h3, h4, h5, h6, strong')?.textContent);
        const ids = new Set([...row.querySelectorAll('a[href]')].map(control => link(control, page))
          .filter(target => target && routes.students.test(target.pathname)).map(studentLinkId).filter(Boolean));
        if (forExams) {
          const studentIds = studentReportIds(row, page);
          if (studentIds.length || identities.size) entries.push({ name, studentIds, key: identities.values().next().value });
          continue;
        }
        if (ids.size > 1) continue;
        entries.push({ name, studentId: ids.values().next().value, identity: identities.values().next().value });
      }
      for (const control of doc.querySelectorAll('a[href]')) {
        if (control.closest('.disabled, [aria-disabled="true"]')) continue;
        const target = link(control, page);
        if (!target || target.pathname.replace(/\/$/, '') !== url.pathname.replace(/\/$/, '') || seen.has(target.href)) continue;
        if ([...target.searchParams].some(([key, value]) => pageParameter.test(key) && /^\d+$/.test(value))) pages.set(target.href, target);
      }
    }
    return pages.size ? [] : entries;
  }

  async function recoverStudentIdentities(jobs, rows, directoryIncomplete, signal, progress) {
    const pending = jobs.flatMap((job, index) =>
      rows[index][3]?.includes(identityField) && !rows[index][5] && job.listedClass !== false
        ? [{ ...job, index, studentId: studentLinkId(job.url) }] : []);
    if (!pending.length) return;
    const limited = AbortSignal.any([signal, AbortSignal.timeout(32000)]);
    const matches = new Map();
    const nameCounts = new Map();
    for (const { name } of jobs) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
    try {
      progress(0, pending.length, 'التحقق من أرقام الهوية من قوائم الفصول…');
      const { records } = await discoverRecords('classes', limited, true);
      const targets = new Map();
      for (const student of pending) {
        const classroom = classNameKey(student.classroom);
        const candidates = classroom ? records.filter(record => classNameKey(record.name) === classroom) : [];
        const eligible = candidates.length === 1 ? candidates : student.studentId ? records : [];
        for (const record of eligible) {
          if (!targets.has(record.url.href)) targets.set(record.url.href, { url: record.url, students: [] });
          targets.get(record.url.href).students.push({
            ...student, allowName: !directoryIncomplete && candidates.length === 1 && nameCounts.get(student.name) === 1,
          });
        }
      }
      const queue = [...targets.values()];
      let next = 0;
      let done = 0;
      await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => {
        while (next < queue.length && !limited.aborted) {
          const { url, students } = queue[next++];
          try {
            const entries = await classIdentityEntries(url, limited);
            for (const student of students) {
              for (const entry of entries) {
                const sameId = student.studentId && entry.studentId && student.studentId === entry.studentId;
                const sameName = student.allowName && (!student.studentId || !entry.studentId) && student.name === entry.name;
                if (!sameId && !sameName) continue;
                if (!matches.has(student.index)) matches.set(student.index, new Set());
                matches.get(student.index).add(entry.identity);
              }
            }
          } catch { signal.throwIfAborted(); }
          progress(++done, queue.length, 'التحقق من أرقام الهوية من قوائم الفصول…');
        }
      }));
    } catch { signal.throwIfAborted(); }
    signal.throwIfAborted();
    for (const [index, candidates] of matches) {
      if (candidates.size !== 1) continue;
      const row = rows[index];
      row[4] = candidates.values().next().value;
      row[3] = row[3].filter(field => field !== identityField);
      const warning = identityNoteFor(row[4]);
      if (row[1] === 'غير متحقق') {
        const remaining = row[3].length ? 'تعذّر التحقق من: ' + row[3].join('، ') : '';
        row[1] = warning ? 'للمراجعة' : remaining ? 'غير متحقق' : 'مكتمل';
        row[2] = [warning, remaining].filter(Boolean).join(' · ') || 'الحقول المفحوصة مكتملة';
      } else if (warning) row[2] += ' · ' + warning;
    }
  }

  start.addEventListener('click', async () => {
    if (active) return;
    const operation = new AbortController();
    active = operation;
    const skip = exclusions();
    skipGuardian.disabled = skipEmail.disabled = true;
    start.disabled = pdf.disabled = true;
    stop.hidden = false;
    progressBar.hidden = false;
    result.hidden = true;
    result.replaceChildren();
    counts.replaceChildren();
    try {
      let totalRead = 0;
      let incompleteSections = 0;
      for (const group of groups) {
        progressBar.removeAttribute('value');
        status.textContent = 'جاري قراءة ' + group.title + '…';
        const { rows, readCount, incomplete } = await collect(group.key, operation.signal, (done, total, detail) => {
          progressBar.max = total;
          progressBar.value = done;
          status.textContent = (detail || group.title) + ' · ' + done + ' من ' + total;
        }, skip);
        totalRead += readCount;
        if (incomplete || rows.some(row => row[1] === 'غير متحقق' || row[3]?.length)) incompleteSections += 1;
        const summary = document.createElement('span');
        summary.className = 'badge';
        const reviewCount = rows.filter(row => row[1] === 'نقص' || row[1] === 'للمراجعة').length;
        summary.textContent = group.title + ' · قُرئ: ' + readCount + ' · للمراجعة: ' + reviewCount;
        if (group.key === 'students') {
          const unverified = rows.filter(row => row[1] === 'غير متحقق' || row[3]?.length);
          if (unverified.length) {
            const fieldsNotRead = [...new Set(unverified.flatMap(row => row[3] ?? []))];
            const message = document.createElement('span');
            message.className = 'badge warning';
            message.textContent = 'بيانات الطلاب · تحقق غير مكتمل في ' + unverified.length + ' نتيجة'
              + (fieldsNotRead.length ? ' · حقول تعذّرت قراءتها: ' + fieldsNotRead.join('، ') : '');
            counts.append(message);
          }
        }
        counts.append(summary);
        if (group.key === 'students' && (skip.guardian || skip.email)) {
          const info = document.createElement('span');
          info.className = 'badge';
          info.textContent = 'استُثني من التحقق: ' + [skip.guardian && guardianField, skip.email && emailField].filter(Boolean).join('، ');
          counts.append(info);
        }
        const visibleRows = group.key === 'students'
          ? rows.filter(([, state, , fields]) => state === 'للمراجعة' || state === 'نقص' || fields?.includes(identityField)) : rows;
        result.append(reportSection(group, visibleRows));
      }
      status.textContent = totalRead === 0 ? 'لم تُقرأ أي سجلات من مدرستي.' : incompleteSections
        ? 'تمت قراءة ' + totalRead + ' سجلًا · التغطية ناقصة في ' + incompleteSections + ' من الأقسام.'
        : 'تمت قراءة ' + totalRead + ' سجلًا في الأقسام الثلاثة.';
    } catch (error) {
      status.textContent = operation.signal.aborted ? 'تم إيقاف التحقق. النتائج المعروضة جزئية.' : 'تعذّر استكمال التحقق.';
    } finally {
      active = null;
      skipGuardian.disabled = skipEmail.disabled = false;
      start.disabled = false;
      stop.hidden = true;
      progressBar.hidden = true;
      pdf.disabled = result.hidden = !result.childElementCount;
    }
  });
  stop.addEventListener('click', () => active?.abort());
  dialog.addEventListener('close', () => active?.abort());
  get('data-check-close').addEventListener('click', () => dialog.close());
  function exportResult() {
    const copy = result.cloneNode(true);
    copy.querySelectorAll('.audit-action').forEach(cell => cell.remove());
    copy.querySelectorAll('.audit-students td[colspan="5"]').forEach(cell => cell.colSpan = 4);
    return copy;
  }
  globalThis.TaqareeriReportWorkbook.bind(pdf, () => globalThis.TaqareeriReportWorkbook.downloadTables(
    'تقرير التحقق من نقص البيانات', exportResult(), [['التاريخ', school.localDate()], ['حالة القراءة', status.textContent]]), status);
  pdf.addEventListener('click', () => {
    const orientation = get('data-check-orientation').value === 'portrait' ? 'portrait' : 'landscape';
    const printStyles = studentTableStyles + `.audit-toggle, .audit-records { display: none !important; } @page { size: A4 ${orientation}; margin: 11mm; }`;
    if (!globalThis.TaqareeriPrint(exportResult(), counts, school.localDate(), status.textContent, 'تقرير التحقق من نقص البيانات', printStyles)) {
      status.textContent = 'اسمح بفتح نافذة التقرير في كروم.';
    }
  });
  async function listSubjectClasses(signal, knownClasses, onGrid) {
    const records = knownClasses ? knownClasses.filter(record => record.url) : (await discoverRecords('classes', signal)).records;
    const results = [];
    let cursor = 0;
    await Promise.all(Array.from({ length: Math.min(4, records.length) }, async () => {
      while (cursor < records.length && !signal.aborted) {
        const { name, url } = records[cursor++];
        try {
          const doc = await read(url, AbortSignal.any([signal, AbortSignal.timeout(8500)]), '', true);
          const options = new Map();
          const slots = new Map();
          const daysRead = new Set();
          let periodCount = 0;
          const classroomIds = new Set([
            ...[...url.searchParams].filter(([key]) => /^classroomid$/i.test(key)).map(([, value]) => value),
            ...[...doc.querySelectorAll('input[name="ClassRoomId" i], input[id="ClassRoomId" i], [data-classroom-id]')]
              .map(node => node.getAttribute('data-classroom-id') ?? node.value),
          ].map(normalize).filter(value => /^[1-9]\d{0,18}$/.test(value)));
          const classroomId = classroomIds.size === 1 ? classroomIds.values().next().value : '';
          for (const table of doc.querySelectorAll('table')) {
            const header = [...table.rows].map(row => [...row.cells].map(cell => school.ordinals
              .findIndex(period => normalize('الحصة ' + period) === normalize(cell.textContent))))
              .find(columns => columns.filter(slot => slot !== -1).length >= 2);
            if (!header) continue;
            periodCount = Math.max(periodCount, ...header.map(slot => slot + 1));
            for (const row of table.rows) {
              if (row.cells.length !== header.length) continue;
              const day = school.weekdays.findIndex(value => [...row.cells].some(cell => normalize(cell.textContent) === normalize(value)));
              if (day === -1) continue;
              daysRead.add(day);
              header.forEach((slot, column) => {
                const cell = row.cells[column];
                if (slot === -1) return;
                const selects = [...cell.querySelectorAll('select')];
                const subjectSelects = selects.filter(node => /subject|course|مادة|مقرر/i.test(
                  [node.name, node.id, node.getAttribute('aria-label')].join(' ')));
                const select = subjectSelects.length === 1 ? subjectSelects[0] : selects.length === 1 ? selects[0] : null;
                const course = option => present(option?.value) && present(option?.textContent) ? option.textContent.trim() : '';
                for (const option of select?.options ?? []) {
                  const subject = course(option);
                  if (!subject) continue;
                  const ids = [option.value.trim(), option.getAttribute('data-subject-id'), option.getAttribute('data-course-id')];
                  for (const id of ids.filter(Boolean)) options.set(id + '\u0000' + subject, [id, subject]);
                }
                const declared = cell.querySelector('[data-subject-name], [data-course-name]');
                const subject = course(select?.selectedOptions[0]) || (declared?.getAttribute('data-subject-name')
                  ?? declared?.getAttribute('data-course-name') ?? '').trim();
                if (!present(subject)) return;
                const declaredId = declared?.getAttribute('data-subject-id') ?? declared?.getAttribute('data-course-id');
                if (declaredId) options.set(declaredId + '\u0000' + subject, [declaredId, subject]);
                const heading = [...cell.querySelectorAll('strong, b, label')].find(node => /^(?:اسم )?المعلم\s*[:：]?$/.test(normalize(node.textContent)));
                const teacherText = heading?.parentElement?.textContent ?? [...cell.childNodes]
                  .filter(node => node !== select && !node.contains(select)).map(node => node.textContent).join(' ');
                const teacher = normalize(teacherText).match(/(?:^|\s)(?:اسم )?المعلم\s*[:：]\s*(.+?)(?:\s+(?:تغيير|تعديل|اختيار|تقييم|عرض)\s+(?:ال)?معلم|$)/)?.[1] ?? '';
                const subjectId = course(select?.selectedOptions[0]) ? select.value.trim() : declaredId;
                slots.set(`${day}:${slot}`, { subject, subjectId, teacher });
              });
            }
          }
          if (options.size || slots.size || (onGrid && daysRead.size)) {
            results.push({ name, classroomId, options: [...options.values()], slots, daysRead, periodCount });
          }
        } catch { /* An unavailable class grid leaves its subject names unresolved. */ }
        finally { onGrid?.(); }
      }
    }));
    return results;
  }

  async function listLoginStudents(signal, scope, { includeReportIds = false, temporary = false } = {}) {
    if (!scope) return discoverRecords('students', signal, false, { includeReportIds, temporary });
    const base = new URL(location.href);
    const list = new URL('/SchoolManagment/Students/ManageStudents/' + scope, base);
    const firstPage = new URL(list);
    firstPage.searchParams.set('PageNumber', '1');
    const links = [base, ...[...document.querySelectorAll(controls)].map(control => link(control, base))]
      .filter(url => url?.pathname.toLowerCase() === list.pathname.toLowerCase()
        && [...url.searchParams.keys()].every(key => /^(?:pagenumber|studenttype|schoolid)$/i.test(key)));
    const entry = links.find(url => [...url.searchParams].some(([key, value]) => /^pagenumber$/i.test(key) && value === '1'));
    const types = new Set(links.flatMap(url => [...url.searchParams].filter(([key]) => /^studenttype$/i.test(key)).map(([, value]) => value)));
    const typedPage = new URL(firstPage);
    if (types.size === 1) typedPage.searchParams.set('studentType', types.values().next().value);
    const candidates = new Map([entry, list, typedPage, firstPage].filter(Boolean).map(url => [url.href, url]));
    let best = { records: [], incomplete: true };
    for (const url of candidates.values()) {
      signal.throwIfAborted();
      const result = await discoverRecords('students', signal, false, { url, includeReportIds, temporary });
      if (!result.incomplete) return result;
      if (result.records.length > best.records.length) best = result;
      if (best.records.length) break;
    }
    return best;
  }

  return Object.assign(() => dialog.showModal(), {
    collect,
    async listPlacementClasses(signal) {
      const result = await discoverRecords('classes', signal, 'placement');
      const byId = new Map();
      for (const room of result.records) {
        const id = room.url.pathname.split('/').filter(Boolean).at(-1);
        if (byId.has(id)) continue;
        const short = room.name.split(/مقررات العام الدراسي\s*[-–—]\s*/).at(-1);
        const name = short === room.name && /المرحلة|الثانوية|الصف|السنة|المسار/.test(short)
          ? short.split(/\s*[-–—]\s*/).at(-1) : short;
        byId.set(id, { ...room, name: name.trim() || room.name, fullName: room.name });
      }
      return { ...result, records: [...byId.values()] };
    },
    listPlanClasses: signal => discoverRecords('classes', signal, false, null, true),
    listSubjectClasses,
    listLoginStudents,
    examEvidence,
    studentReportEvidence(root, source) {
      return { studentIds: studentReportIds(root, source), classroom: displayedStudentClass(root) };
    },
  });
};
