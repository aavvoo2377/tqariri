globalThis.TaqareeriWeeklyComponents = (() => {
  const componentPath = /^\/teacher\/lecturetools\/getlessoncomponants\/?$/i;
  const endpointPath = '/Teacher/LectureTools/GetLessonComponants';
  const lessonPath = /^\/teacher\/lessons\/viewlecturedetails\/?$/i;
  const goalCatalogEndpoint = '/LearningResources/MangeResources/GetGoalLessonSubject';
  const goalCatalogPath = /^\/learningresources\/mangeresources\/getgoallessonsubject\/?$/i;
  const identifiers = ['LectureClassId', 'TreeId'];
  const nativeFields = {
    lectureclasspreparationtext: 'intro', lessonvocabulary: 'vocabulary', strategies: 'strategies',
    teachingtools: 'resources', thinkingskills: 'thinking', lectureclassclosetext: 'closure',
    teachernote: 'instructions', strategyextradata: 'strategies',
  };
  const savedTextFields = new Set(['intro', 'vocabulary', 'thinking', 'closure', 'instructions']);
  const detailLists = new Set(['enrichment', 'homework', 'tests', 'activities']);
  const patterns = {
    intro: /^(?:التهييه|التمهيد|introduction|intro|warmup|preparation)$/,
    vocabulary: /^(?:المفردات|مفرداتالدرس|vocabulary|vocabularies)$/,
    objectives: /^(?:الاهداف(?:التعليميه|السلوكيه)?|اهداف(?:الدرس|التعلم)(?:التعليميه)?|هدفالدرس|نواتجالتعلم|(?:(?:lectureclass|lecture|lesson|learning)?(?:objectives?|goals?)|learningoutcomes?))$/,
    strategies: /^(?:الاستراتيجيات|استراتيجياتالتدريس|(?:teaching|lesson|lectureclass)?strateg(?:y|ys|ies))$/,
    resources: /^(?:الوسايل(?:التعليميه(?:المستخدمه)?)?|(?:teaching|learning|educational)(?:resources|aids|tools|media)(?:ids?)?|resources|aids)$/,
    thinking: /^(?:مهاراتالتفكير|thinkingskills?)$/,
    closure: /^(?:اغلاقالدرس|الخاتمه|(?:lesson)?closure)$/,
    instructions: /^(?:التعليمات|تعليماتالدرس|(?:lesson)?instructions)$/,
    enrichment: /^(?:الاثراءات|الاثراييات|الاثراءاتالمضافه|(?:lesson|lecture|lectureclass)?enrichments?)$/,
    homework: /^(?:الواجبات|homeworks?|assignments?)$/,
    tests: /^(?:الاختبارات|tests?|exams?|quizzes)$/,
    activities: /^(?:الانشطه|انشطهالدرس|(?:lesson)?activit(?:y|ies))$/,
  };

  const indexedResource = /^LectureClassLearningResources\[(\d+)\]\.(ActivityId(?:_Enc)?|ActivityType)$/i;
  const indexedTeachingTool = /^(?:lectureclass|lesson)?(?:teachingtools|teachingaids|educationalaids)\[\d+\](?:\.(?:(?:teachingtool|tool|aid)?id(?:_enc)?|name|title|text))?$/i;
  const indexedObjective = /^(?:(?:lectureclass|lesson|learning)?(?:objectives|goals)|learningoutcomes)\[\d+\](?:\.(?:text|name|title|description|goaltext|objectivetext))?$/i;
  const emptyText = /^(?:لا يوجد(?: .{1,35})?|لا توجد(?: .{1,35})?|لم يضف(?: .{1,35})?|لم تتم اضافه(?: .{1,35})?|اختر(?: .{1,35})?|اختيار(?: .{1,35})?|no (?:items|data|records))\.?$/i;
  const normalText = value => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu, '').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();

  function key(value) {
    const raw = String(value ?? '').normalize('NFKD').toLowerCase().replace(/\p{M}|[ـ\s:_-]/gu, '')
      .replace(/ة/g, 'ه').replace(/ى/g, 'ي');
    const text = raw.replace(/^(?:lessoncomponent|lecturecomponent)(?=[a-z])/, '').replace(/(?:count|items|list|div|container|panel|text)$/, '');
    if (indexedTeachingTool.test(raw) || patterns.resources.test(text.replace(/^(?:lectureclass|lesson)/, ''))) return 'resources';
    return nativeFields[raw] ?? Object.keys(patterns).find(field => patterns[field].test(text));
  }

  function validUrl(value, base, path) {
    const url = URL.parse(value, base);
    return url && url.origin === location.origin && !url.username && !url.password && path.test(url.pathname) ? url : null;
  }

  function lessonIdentifiers(root, href) {
    const url = URL.parse(href, location.href);
    const parameters = url?.searchParams;
    const data = parameters?.get('Data') ?? parameters?.get('data') ?? '';
    let structured = new URLSearchParams(data.replace(/^\?/, ''));
    if (data.trimStart().startsWith('{')) {
      try { structured = new URLSearchParams(Object.entries(JSON.parse(data))); } catch { /* No named values. */ }
    }
    const result = {};
    for (const name of identifiers) {
      const key = name.toLowerCase();
      const dashed = name === 'TreeId' ? 'tree-id' : 'lecture-class-id';
      const values = new Set();
      function add(value) {
        const text = String(value ?? '').trim();
        if (/^[\w+%/=.~-]{1,512}$/.test(text) && !/^(?:0+|undefined|null|00000000-0000-0000-0000-000000000000)$/i.test(text)) values.add(text);
      }
      for (const [field, value] of [...parameters ?? [], ...structured]) {
        if (field.toLowerCase() === key) add(value);
      }
      const selector = `[data-${dashed}], [data-${key}], input[name="${name}" i], input[id="${name}" i]`;
      const attributed = root?.matches?.(selector) ? [root] : [];
      attributed.push(...root?.querySelectorAll(selector) ?? []);
      for (const node of attributed) add(node.getAttribute('data-' + dashed) ?? node.getAttribute('data-' + key) ?? node.value);
      for (const node of root?.querySelectorAll('script:not([src])') ?? []) {
        for (const match of node.textContent.matchAll(new RegExp(`(?:\\b${name}\\s*[:=]\\s*|["']${name}["']\\s*[, :]\\s*)(?:["']([^"'\\r\\n]{1,512})["']|(\\d+)\\b)`, 'gi'))) {
          add(match[1] ?? match[2]);
        }
      }
      if (values.size === 1) result[name] = values.values().next().value;
    }
    return result;
  }

  function readPageLists(doc, counts) {
    const lists = [
      ['homework', 'AssignmentsDiv', /^LectureAssignmentsList\[(\d+)\]\.AssignmentId(?:_Enc)?$/i],
      ['tests', 'ExamsDiv', /^LectureExamsList\[(\d+)\]\.ExamId(?:_Enc)?$/i],
      ['activities', 'ActivitiesDiv', /^LectureProjectsList\[(\d+)\]\.ProjectId(?:_Enc)?$/i],
    ];
    const inputs = [...doc.querySelectorAll('input[name]')];
    for (const [key, id, field] of lists) {
      const panel = doc.getElementById(id);
      const found = new Set(inputs.flatMap(node => {
        const match = field.exec(node.name);
        return match && node.value.trim() && !/^(?:0+|null|00000000-0000-0000-0000-000000000000)$/i.test(node.value.trim()) ? [match[1]] : [];
      }));
      if (found.size && (key !== 'activities' || panel)) counts[key] = found.size;
      else if (panel && !panel.textContent.trim() && !panel.querySelector('input[name], [data-component-item], tbody > tr, ul > li, ol > li')) {
        counts[key] ??= 0;
      }
    }
    const enrichments = new Set();
    const resourceTypes = new Map();
    for (const node of inputs) {
      const match = indexedResource.exec(node.name);
      const value = node.value.trim();
      if (!match || !value || node.closest('template')) continue;
      if (match[2].toLowerCase() === 'activitytype') resourceTypes.set(match[1], normalText(value));
      else if (!/^(?:0+|null|00000000-0000-0000-0000-000000000000)$/i.test(value)) enrichments.add(match[1]);
    }
    if (enrichments.size && !Object.hasOwn(counts, 'enrichment')) {
      // This model holds resources attached to the lesson, separately from its assignments, exams and projects.
      counts.enrichment = [...enrichments].filter(index => !/^(?:واجب|اختبار|مشروع|نشاط|assignment|exam|quiz|project|activity)$/i.test(resourceTypes.get(index) ?? '')).length;
    }
    return counts;
  }

  function contentPresent(value) {
    const text = String(value ?? '').trim();
    const readable = text.includes('<') ? new DOMParser().parseFromString(text, 'text/html').body.textContent : text;
    const content = normalText(readable);
    return Boolean(content && !/^(?:\[\s*\]|\{\s*\}|null|false|0+|[-–—]+)$/i.test(content) && !emptyText.test(content));
  }

  function extraStrategy(value) {
    if (!/^\s*(?:\[|\{)/.test(value)) return Number(contentPresent(value));
    let structured;
    try { structured = JSON.parse(value); } catch { return undefined; }
    const entries = Array.isArray(structured) ? structured : [structured];
    if (!entries.length) return 0;
    const verified = entries.some(item => typeof item === 'string' ? contentPresent(item) :
      item && typeof item === 'object' && Object.entries(item)
        .some(([key, value]) => /^(?:text|description|strategyname|strategytext)$/i.test(key)
          && typeof value === 'string' && contentPresent(value)));
    return verified ? 1 : undefined;
  }

  function scriptLiteral(source) {
    const text = source.trimStart().replace(/^JSON\.parse\(\s*/i, '').slice(0, 120000);
    if (!/^["'\[{]/.test(text)) return text.match(/^\d+(?=\s*[;,\n]|$)/)?.[0];
    if (text[0] === "'" || text[0] === '"') {
      const quoted = text.match(/^(["'])((?:\\.|(?!\1)[^\\\r\n])*)\1/);
      return quoted?.[2].replace(/\\u([\da-f]{4})/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
        .replace(/\\(["'\\/])/g, '$1');
    }
    const stack = [];
    let quote = '';
    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (quote) {
        if (char === '\\') index += 1;
        else if (char === quote) quote = '';
      } else if (char === "'" || char === '"') {
        quote = char;
      } else if (char === '[' || char === '{') {
        stack.push(char === '[' ? ']' : '}');
      } else if (char === ']' || char === '}') {
        if (stack.pop() !== char) return undefined;
        if (!stack.length) return text.slice(0, index + 1);
      }
    }
    return undefined;
  }

  function objectWithGoal(value, depth = 0) {
    if (!value || typeof value !== 'object' || depth > 5) return false;
    return Object.entries(value).some(([field, item]) => {
      if (/^(?:type|itemType|componentType|category)$/i.test(field) && typeof item === 'string') {
        if (key(item) === 'objectives' || /^(?:goal|objective)$/i.test(item.trim())) return true;
      }
      const label = field.replace(/(?:ids?|name|title|text)(?:_enc)?$/i, '');
      if (key(label) === 'objectives' && (Array.isArray(item) ? item.some(entry => entry && (typeof entry !== 'string' || contentPresent(entry)))
        : (typeof item === 'string' || typeof item === 'number') && contentPresent(item))) return true;
      return objectWithGoal(item, depth + 1);
    });
  }

  function hasScriptGoals(root) {
    const assignments = /(?:\b(goalsIds|lessonGoalsAndActivity)\s*=(?!=)|["'](goalsIds|lessonGoalsAndActivity)["']\s*:)\s*/gi;
    function hasIds(text) {
      const ids = text.trim().replace(/^\[([\s\S]*)\]$/, '$1').split(/[,;|]/).map(item => item.trim().replace(/^(["'])(.*)\1$/, '$2'));
      return ids.length > 0 && ids.every(id => /^(?:[1-9]\d*|[\da-f]{8}-[\da-f-]{27}|[\da-f]{32})$/i.test(id) && !/^[0-]+$/.test(id));
    }
    for (const script of root.querySelectorAll('script:not([src])')) {
      for (const match of script.textContent.matchAll(assignments)) {
        const value = scriptLiteral(script.textContent.slice(match.index + match[0].length));
        if (!value) continue;
        if ((match[1] ?? match[2]).toLowerCase() === 'goalsids' && hasIds(value)) return true;
        try { if (objectWithGoal(JSON.parse(value))) return true; } catch { /* Ignore non-data script expressions. */ }
      }
    }
    return false;
  }

  function parseHtml(root) {
    const counts = {};
    function record(field, value) {
      if (Number.isSafeInteger(value) && value >= 0) counts[field] = Math.max(counts[field] ?? 0, value);
    }
    function readPanel(field, panel, labelled = false) {
      if (!field || !panel || panel.closest('nav, [role="tablist"]')) return;
      const count = panel.getAttribute('data-count');
      if (count !== null && /^\d+$/.test(count)) {
        record(field, Number(count));
        return;
      }
      if (panel.textContent.length <= 50 && key(panel.textContent)) return;
      const records = panel.querySelectorAll('[data-component-item], tbody > tr, ul > li, ol > li');
      const hasValue = [...panel.querySelectorAll('textarea, input[type="text"], [contenteditable="true"]')]
        .some(input => contentPresent(input.value ?? input.textContent));
      const panelText = normalText(panel.textContent);
      const resourceMedia = 'img[src], video[src], audio[src]';
      if (emptyText.test(panelText)) {
        record(field, 0);
      } else if (records.length) {
        record(field, [...records].filter(item => (contentPresent(item.textContent) && !key(item.textContent))
          || (field === 'resources' && item.querySelector(resourceMedia))).length);
      } else if (hasValue || (field === 'resources' && panel.querySelector(resourceMedia))
        || ((labelled || panel.matches('dd, [data-component-value]')) && contentPresent(panelText))) {
        record(field, 1);
      }
    }
    const controls = 'textarea[name], textarea[id], input[name], input[id], select[name], select[id]';
    const panels = '[id*="goal" i], [id*="objective" i], [id*="strateg" i], [id*="teachingtool" i], [id*="teachingaid" i], [id*="educationalaid" i], [id*="enrichment" i]';
    for (const node of root.querySelectorAll('[data-component], [data-component-name], [data-component-value][id], [data-objective-text], ' + panels + ', ' + controls)) {
      const objective = indexedObjective.test(node.name ?? '') || node.hasAttribute('data-objective-text');
      const field = objective ? 'objectives' : key(node.dataset.component) || key(node.dataset.componentName) || key(node.name) || key(node.id);
      if (!field) continue;
      if (node.hasAttribute('data-objective-text')) {
        record(field, Number(contentPresent(node.getAttribute('data-objective-text'))));
      } else if (node.matches('select')) {
        record(field, Number([...node.selectedOptions].some(option => contentPresent(option.value) && contentPresent(option.textContent))));
      } else if (node.matches('input[type="radio"], input[type="checkbox"]')) {
        record(field, Number(node.checked));
      } else if (node.matches('textarea, input:not([type="button"]):not([type="submit"])')) {
        const extra = /^(?:strategyExtraData)$/i.test(node.name || node.id);
        record(field, extra ? extraStrategy(node.value) : Number(contentPresent(node.value)));
      } else {
        readPanel(field, node, node.matches(panels));
      }
    }
    for (const node of root.querySelectorAll('dt, label, legend, h2, h3, h4, h5, h6, strong, b, th, span, p, div, [aria-controls], [data-bs-target], [data-target]')) {
      if (node.matches('div, p') && node.childElementCount) continue;
      const text = node.textContent.trim();
      const field = text.length <= 50 && key(text);
      if (!field || counts[field] > 0) continue;
      const panelId = (node.getAttribute('aria-controls') ?? node.getAttribute('data-bs-target') ?? node.getAttribute('data-target'))?.replace(/^#/, '');
      if (savedTextFields.has(field) && Object.hasOwn(counts, field)) continue;
      const linked = panelId || node.control || node.matches('dt, label');
      if (savedTextFields.has(field) && !linked) continue;
      const next = node.nextElementSibling ?? (node.parentElement?.textContent.trim() === text ? node.parentElement.nextElementSibling : null);
      const panel = panelId ? root.getElementById(panelId) : (node.control ?? next);
      if (panel?.matches('textarea, input[type="text"]')) record(field, Number(contentPresent(panel.value)));
      else if (panel && !panel.matches('label, legend, h2, h3, h4, h5, h6, button, a, th') && !panel.querySelector('h1,h2,h3,h4, legend, [role="tab"]')) {
        readPanel(field, panel, true);
      }
    }
    for (const [field, id] of [['activities', 'ActivitiesDiv'], ['homework', 'AssignmentsDiv'], ['tests', 'ExamsDiv']]) {
      if (!Object.hasOwn(counts, field)) readPanel(field, root.getElementById(id));
    }
    for (const node of root.querySelectorAll('input[name="LessonComponentEventData" i], textarea[name="LessonComponentEventData" i]')) {
      if (/^\s*(?:\{|\[)/.test(node.value)) {
        try {
          for (const [field, value] of Object.entries(readStructured(JSON.parse(node.value)))) {
            if (!savedTextFields.has(field) || !Object.hasOwn(counts, field)) record(field, value);
          }
        } catch { /* Leave unread fields unset. */ }
      }
    }
    if (!counts.objectives && hasScriptGoals(root)) record('objectives', 1);
    return counts;
  }

  function readStructured(value) {
    const counts = {};
    function walk(obj, depth) {
      if (!obj || typeof obj !== 'object' || depth > 3) return;
      for (const [name, item] of Object.entries(obj)) {
        const field = key(name);
        if (field === 'resources' && Array.isArray(item)) {
          const present = item.filter(entry => entry && (typeof entry === 'object'
            ? Object.entries(entry).some(([name, value]) => /(?:id|name|title|text|url|description)$/i.test(name)
              && (typeof value === 'string' || typeof value === 'number') && contentPresent(value))
            : contentPresent(entry))).length;
          counts[field] = Math.max(counts[field] ?? 0, present);
        } else if (field && Array.isArray(item)) counts[field] = item.length;
        else if (field && Number.isSafeInteger(item) && item >= 0) counts[field] = item;
        else if (field && typeof item === 'boolean') counts[field] = Number(item);
        else if (field && typeof item === 'string' && !detailLists.has(field)) counts[field] = Number(contentPresent(item));
        else if (typeof item === 'object' && !Array.isArray(item)) {
          walk(item, depth + 1);
        }
      }
    }
    walk(value, 0);
    return counts;
  }

  function planGoalText(value, add, insideGoal = false, depth = 0) {
    if (depth > 6 || !value) return;
    if (typeof value === 'string') { if (insideGoal) add(value); return; }
    if (typeof value !== 'object') return;
    if (Array.isArray(value)) {
      for (const item of value) planGoalText(item, add, insideGoal, depth + 1);
      return;
    }
    const goal = insideGoal || Object.entries(value).some(([field, item]) => /^(?:type|itemType|componentType|category)$/i.test(field)
      && typeof item === 'string' && /^(?:goals?|objectives?|هدف|اهداف)$/.test(normalText(item).toLowerCase()));
    for (const [field, item] of Object.entries(value)) {
      if (/^(?:goal|objective|learningOutcome)(?:text|title|name|description|content)(?:ar|arabic)?$/i.test(field)
          || (goal && /^(?:text|title|description|name|content)(?:ar|arabic)?$/i.test(field))) add(item);
      else if (key(field) === 'objectives' || typeof item === 'object') planGoalText(item, add, key(field) === 'objectives' || goal, depth + 1);
    }
  }

  const clean = value => {
    const text = String(value ?? '').replace(/\s+/g, ' ').trim();
    return text.length <= 1000 && /\p{L}/u.test(text) && !key(text)
      && !/^(?:عرض|تعديل|حذف|اضافه|المزيد|تفاصيل|طباعه|اختر|لا يوجد|لا توجد)(?:\s|$)/.test(normalText(text)) ? text : '';
  };
  const valueOf = node => node?.matches('input, textarea') ? node.value
    : node?.matches('select') ? node.selectedOptions[0]?.textContent : node?.textContent;
  const lessonLabels = 'h1, h2, h3, h4, dt, label, strong, th';

  function readLessonNames(doc) {
    let title = '';
    let subject = '';
    for (const node of doc.querySelectorAll('[data-lesson-title], [data-lesson-name], [data-subject-name], [data-course-name], input[name], textarea[name], select[name], [id]')) {
      if (node.closest('template, nav')) continue;
      const name = node.name || node.id;
      if (node.matches('[data-lesson-title], [data-lesson-name]') || /^(?:lecture(?:class)?|lesson|tree)(?:name|title)$/i.test(name)) {
        title ||= clean(node.getAttribute('data-lesson-title') ?? node.getAttribute('data-lesson-name') ?? valueOf(node));
      }
      if (node.matches('[data-subject-name], [data-course-name]') || /^(?:subject|course)(?:name|title)$/i.test(name)) {
        subject ||= clean(node.getAttribute('data-subject-name') ?? node.getAttribute('data-course-name') ?? valueOf(node));
      }
    }
    for (const node of doc.querySelectorAll(lessonLabels)) {
      const text = node.textContent.trim();
      const label = text.match(/^(عنوان الدرس|اسم الدرس|اسم المادة|المادة(?: الدراسية)?|اسم المقرر|المقرر(?: الدراسي)?)\s*(?:[:：]\s*(.*))?$/);
      if (label) {
        const value = clean(label[2] || valueOf(node.control ?? node.nextElementSibling));
        if (label[1].includes('الدرس')) title ||= value;
        else subject ||= value;
      }
    }
    return { title, subject };
  }

  // Collect explicit course fields from this lesson only. Ignore repeated lesson titles.
  function planSubject(doc, title, initial) {
    const names = new Map();
    function add(value) {
      const name = clean(value);
      if (!name || normalText(name) === normalText(title || '') ||
          /^(?:المادة غير متاحة|غير متاح|اختر|حدد|اسم المادة|اسم المقرر)(?:\s|$)/.test(name)) return;
      names.set(normalText(name), name);
    }
    add(initial);
    if (names.size) return initial;
    for (const node of doc.querySelectorAll('[data-subject-name],[data-course-name],[name],[id],label,dt,th,strong,span,b,p,div')) {
      if (node.closest('nav,template,script,style')) continue;
      if (node.dataset.subjectName) add(node.dataset.subjectName);
      if (node.dataset.courseName) add(node.dataset.courseName);
      if ([node.name,node.id].some(id => /(?:^|[._])(?:course|subject)(?:name|title|displayname|namear)$/i.test(id))) add(valueOf(node));
      if (node.matches('select[name],select[id]') && [node.name,node.id].some(id => /(?:^|[._])(?:subject|course)(?:id)?$/i.test(id))) {
        if (node.selectedOptions[0]?.hasAttribute('selected') && node.value) add(valueOf(node));
      }
      if (node.childElementCount > 1 || !node.matches('label,dt,th,strong,span,b,p,div')) continue;
      const text = node.textContent.trim();
      const match = text.match(/^(?:اسم\s+)?(?:المادة(?: الدراسية)?|المقرر(?: الدراسي)?)\s*[:：]?\s*$/);
      if (match) {
        const target = node.control || node.nextElementSibling;
        if (target && !target.matches('select') && !target.childElementCount) add(valueOf(target));
      } else if (!node.childElementCount && /[:：]/.test(text)) {
        add(text.match(/^(?:اسم\s+)?(?:المادة(?: الدراسية)?|المقرر(?: الدراسي)?)\s*[:：]\s*(.+)$/)?.[1]);
      }
    }
    return names.size === 1 ? names.values().next().value : '';
  }

  function readPlanFields(doc) {
    const { title, subject: initial } = readLessonNames(doc);
    const subject = planSubject(doc, title, initial);
    const goals = new Set();
    const tasks = new Set();
    const add = (set, value) => { const text = clean(value); if (text) set.add(text); };
    function addTask(value) {
      const text = clean(value);
      if (text && !/^(?:البدايه|النهايه|تاريخ|وقت|الدرجه|المده|الحاله|متاح|غير متاح|الخيارات|التفاصيل|الاجابات|الواجبات|الاختبارات|الانشطه|اثراء|اختبار|نشاط|مشروع|enrichment|assessment|exam|quiz|project)(?:\s|[:：(]|$)/i.test(normalText(text))) {
        tasks.add(text);
      }
    }
    for (const node of doc.querySelectorAll('[data-objective-text], [data-goal-text], input[name], textarea[name], [id]')) {
      if (node.closest('template, nav')) continue;
      const name = node.name || node.id;
      if (node.matches('[data-objective-text], [data-goal-text]') || (indexedObjective.test(name) && /\.(?:text|name|title|description|goaltext|objectivetext)$/i.test(name))) {
        add(goals, node.getAttribute('data-objective-text') ?? node.getAttribute('data-goal-text') ?? valueOf(node));
      }
      if (/^LectureAssignmentsList\[\d+\]\.(?:Assignment)?(?:Title|Name)$/i.test(name)) addTask(valueOf(node));
    }
    for (const node of doc.querySelectorAll(lessonLabels)) {
      const text = node.textContent.trim();
      if (text.length > 45 || key(text) !== 'objectives') continue;
      const reference = (node.getAttribute('aria-controls') ?? node.getAttribute('data-bs-target'))?.replace(/^#/, '');
      const panel = reference ? doc.getElementById(reference) : node.control ?? node.nextElementSibling
        ?? (node.parentElement?.textContent.trim() === text ? node.parentElement.nextElementSibling : null);
      const items = panel?.querySelectorAll('li, [data-objective-text], textarea, tbody tr') ?? [];
      if (items.length) for (const item of items) add(goals, item.getAttribute('data-objective-text') ?? valueOf(item));
      else if (panel?.matches('p, dd, textarea, input, [data-component-value]')) add(goals, valueOf(panel));
    }
    for (const panel of doc.querySelectorAll('[data-component="objectives"], [data-component="goals"], #ObjectivesDiv, #GoalsDiv, #LessonObjectives, #LessonGoals')) {
      for (const item of panel.querySelectorAll('li, textarea, [data-component-item]')) if (!item.closest('template')) add(goals, valueOf(item));
    }
    for (const panel of doc.querySelectorAll('#AssignmentsDiv, [data-component="homework"], [data-component="assignments"]')) {
      const titles = [...panel.querySelectorAll('[data-assignment-title], .assignment-title, .card-title, h5')]
        .filter(item => !item.closest('template'));
      for (const item of titles) addTask(item.getAttribute('data-assignment-title') ?? item.getAttribute('data-title') ?? valueOf(item));
      if (!titles.length) {
        for (const item of panel.querySelectorAll('h3, h4, h6, a[href], li')) {
          if (!item.closest('template') && /^واجب(?:\s|[:：(]|$)/.test(normalText(valueOf(item)))) addTask(valueOf(item));
        }
      }
    }
    function readGoalsJson(raw, insideGoal) {
      if (typeof raw !== 'string' || raw.length > 120000) return;
      try { planGoalText(JSON.parse(raw), value => {
        if (typeof value !== 'string') return;
        const text = value.includes('<') ? new DOMParser().parseFromString(value, 'text/html').body.textContent : value;
        add(goals, text);
      }, insideGoal); } catch { /* Ignore non-data script expressions. */ }
    }
    for (const node of doc.querySelectorAll('input[name="LessonComponentEventData" i], textarea[name="LessonComponentEventData" i]')) readGoalsJson(node.value, false);
    const declarations = /(?:\b(lessonGoalsAndActivity|lessonObjectives|lessonGoals)\s*=(?!=)|["'](lessonGoalsAndActivity|lessonObjectives|lessonGoals)["']\s*:)\s*/gi;
    for (const script of doc.querySelectorAll('script:not([src])')) {
      for (const match of script.textContent.matchAll(declarations)) {
        const raw = scriptLiteral(script.textContent.slice(match.index + match[0].length));
        readGoalsJson(raw, !/^lessonGoalsAndActivity$/i.test(match[1] ?? match[2]));
      }
    }
    return { title, subject, goals: [...goals], tasks: [...tasks] };
  }

  async function readReply(url, options, parse, signal, sources) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      signal.throwIfAborted();
      const timeout = AbortSignal.timeout(12000);
      let delay = 450;
      try {
        const response = await fetch(url, { ...options, credentials: 'same-origin', signal: AbortSignal.any([signal, timeout]) });
        if (!validUrl(response.url, url, options.method === 'POST' ? componentPath : lessonPath)) return null;
        if (response.ok) {
          const value = parse(new DOMParser().parseFromString(await response.text(), 'text/html'));
          if (value) {
            if (attempt) sources.recoveredRequests += 1;
            return value;
          }
        } else {
          if (response.status !== 408 && response.status !== 429 && response.status < 500) return null;
          const header = response.headers.get('Retry-After');
          if (header) {
            const seconds = Number(header);
            const retryIn = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
            if (retryIn > 4000) return null;
            if (Number.isFinite(retryIn)) delay = Math.max(delay, retryIn);
          }
        }
      } catch (error) {
        signal.throwIfAborted();
        if (!timeout.aborted && error.name !== 'TypeError' && error.name !== 'NetworkError') return null;
      }
      if (attempt === 0) {
        await new Promise(resolve => {
          const wait = AbortSignal.any([signal, AbortSignal.timeout(delay)]);
          if (wait.aborted) resolve();
          else wait.addEventListener('abort', resolve, { once: true });
        });
      }
    }
    return null;
  }

  function goalLookup(doc) {
    const subjects = new Set();
    const explicitSubjects = new Set();
    const goalSets = new Set();
    for (const node of doc.querySelectorAll('input[name], input[id], select[name], select[id], [data-subject-id], [data-course-id]')) {
      if (node.closest('nav,template')) continue;
      const named = [node.name, node.id].some(id => /(?:^|[._])(?:subject|course)id$/i.test(id || ''));
      const value = node.getAttribute('data-subject-id') || node.getAttribute('data-course-id') || (named ? node.value : '');
      if (value && /^[\w+\/=.~-]{1,160}$/.test(value) && !/^0+$/.test(value)) explicitSubjects.add(value);
    }
    for (const script of doc.querySelectorAll('script:not([src])')) {
      for (const match of script.textContent.matchAll(/\bsubjectId["']?\s*[:=]\s*(?:"([\w+\/=.~-]{1,160})"|'([\w+\/=.~-]{1,160})'|(\d{1,20})\b)/gi)) {
        subjects.add(match[1] ?? match[2] ?? match[3]);
      }
      for (const match of script.textContent.matchAll(/(?:\bgoalsIds\s*=(?!=)|["']goalsIds["']\s*:)\s*/gi)) {
        const raw = scriptLiteral(script.textContent.slice(match.index + match[0].length));
        const values = raw?.replace(/^\[|\]$/g, '').split(/[,;|]/).map(value => value.trim().replace(/^["']|["']$/g, '')) ?? [];
        if (values.length && values.every(id => /^(?:[1-9]\d{0,18}|[\da-f]{32}|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i.test(id))) {
          goalSets.add([...new Set(values.map(id => id.toLowerCase()))].sort().join(','));
        }
      }
    }
    const subjectId = subjects.size === 1 && (explicitSubjects.size !== 1 || explicitSubjects.has([...subjects][0]))
      ? [...subjects][0] : explicitSubjects.size === 1 && (!subjects.size || subjects.has([...explicitSubjects][0]))
        ? [...explicitSubjects][0] : '';
    return { subjectId,
      goalIds: new Set(goalSets.size === 1 ? [...goalSets][0].split(',') : []) };
  }

  async function courseCatalog(lookup, cache, signal) {
    const cacheKey = lookup.subjectId;
    if (!cache.has(cacheKey)) {
      cache.set(cacheKey, (async () => {
        try {
          const body = new FormData();
          body.set('subjectId', lookup.subjectId);
          const endpoint = new URL(goalCatalogEndpoint, location.origin);
          const response = await fetch(endpoint, { method: 'POST', body, credentials: 'same-origin',
            signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]) });
          if (!response.ok || !validUrl(response.url, endpoint, goalCatalogPath)) return [];
          const data = await response.json();
          return [data, data?.data, data?.Data, data?.items, data?.result].find(Array.isArray) ?? [];
        } catch { return []; }
      })());
    }
    return cache.get(cacheKey);
  }

  async function catalogGoals(lookup, lessonId, cache, signal) {
    if (!lookup?.subjectId || (!lessonId && !lookup.goalIds.size)) return [];
    // The detail page's treeId identifies LessonId in this catalog. Catalog TreeId is a different field.
    const catalog = await courseCatalog(lookup, cache, signal);
    const rows = lessonId ? catalog.filter(row => String(row?.LessonId ?? row?.lessonId ?? '') === String(lessonId)) : [];
    const result = new Set();
    const add = item => {
      if (typeof item !== 'string') return;
      const plain = item.includes('<') ? new DOMParser().parseFromString(item, 'text/html').body.textContent : item;
      const text = plain.replace(/\s+/g, ' ').trim();
      if (text.length <= 1000 && !/^https?:\/\//i.test(text) && key(text) !== 'objectives' && contentPresent(text) && /\p{L}/u.test(text)) result.add(text);
    };
    if (!lookup.goalIds.size) {
      for (const row of rows) planGoalText(row, add);
    } else {
      // Saved goal IDs identify the selected objectives even when a lesson uses a different tree identifier.
      const selected = catalog.filter(row => lookup.goalIds.has(String(row?.GoalId ?? row?.goalId ?? row?.ObjectiveId ?? '').toLowerCase()));
      for (const row of rows) for (const list of [row.Goals, row.goals, row.Objectives, row.objectives]) {
        if (Array.isArray(list)) selected.push(...list.filter(goal =>
          lookup.goalIds.has(String(goal?.GoalId ?? goal?.goalId ?? goal?.ObjectiveId ?? goal?.Id ?? '').toLowerCase())));
      }
      for (const goal of selected) planGoalText(goal, add, true);
    }
    return [...result];
  }

  async function readOne(href, fromSchedule, sources, signal, plan, goalCatalog, calendarSubjectId, subjectDetails) {
    const url = validUrl(href, location.href, lessonPath);
    if (!url) return null;
    const page = await readReply(url, {}, doc => {
      const counts = readPageLists(doc, parseHtml(doc));
      const fromPage = lessonIdentifiers(doc, url.href);
      const fields = plan ? readPlanFields(doc) : subjectDetails ? readLessonNames(doc) : null;
      const hasText = fields && (fields.title || fields.subject || fields.goals?.length || fields.tasks?.length);
      return hasText || Object.keys(counts).length || Object.keys(fromPage).length
        ? { counts, fromPage, fields, goalLookup: plan || subjectDetails ? goalLookup(doc) : null } : null;
    }, signal, sources);
    if (!page) sources.pageFailures += 1;
    const { counts = {}, fromPage = {} } = page ?? {};
    const fields = page?.fields ?? { title: '', subject: '', goals: [], tasks: [] };
    const source = { ...fromPage, ...fromSchedule };
    const conflict = fromSchedule && identifiers.some(name => fromSchedule[name] && fromPage[name] && fromSchedule[name] !== fromPage[name]);
    if (conflict || identifiers.some(name => !source[name])) {
      sources.missingIdentifiers += 1;
    } else {
      const endpoint = new URL(endpointPath, url);
      const body = new FormData();
      identifiers.forEach(name => body.set(name, source[name]));
      let components;
      try {
        components = await readReply(endpoint, { method: 'POST', body, headers: { 'X-Requested-With': 'XMLHttpRequest' } },
          doc => {
            const values = parseHtml(doc);
            if (!plan) {
              if (subjectDetails && !fields.subject) {
                const names = readLessonNames(doc);
                fields.title ||= names.title;
                fields.subject ||= names.subject;
              }
              return Object.keys(values).length ? values : null;
            }
            const item = readPlanFields(doc);
            if (!Object.keys(values).length && !item.title && !item.subject && !item.goals.length && !item.tasks.length) return null;
            fields.title ||= item.title;
            if (normalText(fields.subject || '') === normalText(fields.title || '')) fields.subject = '';
            if (item.subject && normalText(item.subject) !== normalText(fields.title || '')) fields.subject ||= item.subject;
            fields.goals = [...new Set([...fields.goals, ...item.goals])];
            fields.tasks = [...new Set([...fields.tasks, ...item.tasks])];
            return values;
          }, signal, sources);
      } catch (error) {
        if (!signal.aborted) throw error;
      }
      if (components) {
        for (const [field, value] of Object.entries(components)) {
          if (field === 'objectives') counts[field] = Math.max(counts[field] ?? 0, value);
          else if (!detailLists.has(field) || !Object.hasOwn(counts, field)) counts[field] = value;
        }
      } else {
        sources.componentFailures += 1;
      }
    }
    if (plan) {
      const lookup = page?.goalLookup;
      if (!fields.goals.length && counts.objectives !== 0 && lookup) {
        const subjectId = lookup.subjectId || (!conflict && fromPage.TreeId ? calendarSubjectId : '');
        const lessonId = fromPage.TreeId ?? (!conflict ? source.TreeId : undefined);
        if (subjectId) fields.goals = await catalogGoals({ ...lookup, subjectId }, lessonId, goalCatalog, signal);
      }
      if (!conflict) {
        fields.subjectId = page?.goalLookup?.subjectId || calendarSubjectId;
        fields.lessonId = fromPage.TreeId ?? source.TreeId;
      }
      return page || Object.keys(counts).length || fields.title || fields.subject || fields.goals.length || fields.tasks.length
        ? { ...fields, counts } : null;
    }
    if (subjectDetails && !conflict) {
      const subjectId = page?.goalLookup?.subjectId;
      const lessonId = fromPage.TreeId ?? source.TreeId;
      if (fields.subject || fields.title || subjectId || lessonId) {
        subjectDetails.set(href, { title: fields.title, subject: fields.subject, subjectId, lessonId });
      }
    }
    return Object.keys(counts).length ? counts : null;
  }

  async function read(rows, signal, onProgress, { plan = false, previousDetails, includeSubjectDetails = false } = {}) {
    const jobs = new Map();
    const subjectIds = new Map();
    for (const row of rows) for (const day of row.days) {
      if (day.error) continue;
      day.periods.forEach((lesson, index) => {
        const url = day.links?.[index];
        if (!url || !lesson || lesson.state === 'unprepared') return;
        const prior = previousDetails?.get(url);
        if ((prior?.title || lesson.title) && (prior?.goals?.length || prior?.counts?.objectives === 0)
            && (prior?.tasks?.length || prior?.counts?.homework === 0)) return;
        const identifiers = day.componentIds?.[index];
        if (!jobs.has(url) || identifiers) jobs.set(url, identifiers);
        if (plan && lesson.subjectId) {
          if (!subjectIds.has(url)) subjectIds.set(url, new Set());
          subjectIds.get(url).add(lesson.subjectId);
        }
      });
    }
    const links = [...jobs];
    const results = new Map(previousDetails);
    const subjectDetails = includeSubjectDetails ? new Map() : null;
    const goalCatalog = new Map();
    const sources = { missingIdentifiers: 0, componentFailures: 0, pageFailures: 0, recoveredRequests: 0 };
    let next = 0;
    let done = 0;
    const deadline = AbortSignal.timeout(Math.max(45000, Math.ceil(links.length / 8) * 1550));
    const batchSignal = AbortSignal.any([signal, deadline]);
    onProgress(done, links.length);
    await Promise.all(Array.from({ length: Math.min(8, links.length) }, async () => {
      while (next < links.length && !deadline.aborted) {
        signal.throwIfAborted();
        const [href, ids] = links[next++];
        try {
          const subjects = subjectIds.get(href);
          const subject = subjects?.size === 1 ? subjects.values().next().value : '';
          const item = await readOne(href, ids, sources, batchSignal, plan, goalCatalog, subject, subjectDetails);
          if (item) {
            const prior = previousDetails?.get(href);
            results.set(href, prior ? {
              ...prior, ...item,
              title: item.title || prior.title,
              subject: item.subject || prior.subject,
              subjectId: item.subjectId || prior.subjectId,
              lessonId: item.lessonId || prior.lessonId,
              goals: item.goals.length ? item.goals : prior.goals,
              tasks: item.tasks.length ? item.tasks : prior.tasks,
              counts: { ...prior.counts, ...item.counts },
            } : item);
          }
        } catch {
          signal.throwIfAborted();
          sources.pageFailures += 1;
        }
        signal.throwIfAborted();
        onProgress(++done, links.length);
      }
    }));
    signal.throwIfAborted();
    sources.pageFailures += links.length - next;
    return { details: results, sources, subjectDetails, ...(plan ? { goalCatalog } : {}) };
  }
  async function readMissingSubjectDetails(rows, signal, onProgress) {
    const jobs = new Map();
    for (const row of rows) for (const day of row.days) {
      if (day.error || day.holiday) continue;
      day.periods.forEach((lesson, slot) => {
        const href = day.links?.[slot];
        if (!href || !lesson || lesson.subject || lesson.state === 'unprepared') return;
        if (!jobs.has(href)) jobs.set(href, Object.fromEntries(identifiers.map(name => [name, new Set()])));
        const expected = jobs.get(href);
        for (const name of identifiers) {
          const id = day.componentIds?.[slot]?.[name];
          if (id) expected[name].add(id);
        }
      });
    }
    const links = [...jobs];
    const details = new Map();
    if (!links.length) return details;
    const batchSignal = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
    const sources = { recoveredRequests: 0 };
    let next = 0;
    let done = 0;
    onProgress(done, links.length);
    await Promise.all(Array.from({ length: Math.min(8, links.length) }, async () => {
      while (next < links.length && !batchSignal.aborted) {
        const [href, expected] = links[next++];
        const url = validUrl(href, location.href, lessonPath);
        try {
          if (!url || identifiers.some(name => expected[name].size > 1)) continue;
          const item = await readReply(url, {}, doc => {
            const fromPage = lessonIdentifiers(doc, url.href);
            if (identifiers.some(name => fromPage[name] && expected[name].size && !expected[name].has(fromPage[name]))) return {};
            const fields = readLessonNames(doc);
            const { subjectId } = goalLookup(doc);
            return { ...fields, subjectId, lessonId: fromPage.TreeId };
          }, batchSignal, sources);
          if (item && (item.subject || item.subjectId || item.lessonId)) details.set(href, item);
        } catch (error) {
          signal.throwIfAborted();
          if (!batchSignal.aborted) throw error;
        } finally {
          if (!signal.aborted) onProgress(++done, links.length);
        }
      }
    }));
    signal.throwIfAborted();
    return details;
  }

  return Object.assign(read, { lessonIdentifiers, readMissingSubjectDetails, courseCatalog });
})();
