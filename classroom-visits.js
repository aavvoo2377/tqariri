globalThis.TaqareeriClassroomVisits = (ui, school) => {
  const title = 'التغذية الراجعة والزيارات الصفية';
  const panel = ui.panel(title);
  const form = ui.element('form', null, { class: 'admin-form' });
  const fields = [
    ['teacher', 'المعلم', 'input', { required: '', maxlength: 120 }],
    ['date', 'تاريخ الزيارة', 'input', { type: 'date', required: '' }],
    ['visitor', 'القائم بالزيارة', 'input', { maxlength: 120 }],
    ['subject', 'المادة', 'input', { maxlength: 120 }],
    ['classroom', 'الفصل', 'input', { maxlength: 120 }],
    ['period', 'الحصة', 'input', { type: 'number', min: 1, max: 8 }],
    ['lesson', 'عنوان الدرس', 'input', { maxlength: 200 }],
    ['rating', 'تقدير الزيارة', 'select', {}],
    ['strengths', 'نقاط القوة', 'textarea', { maxlength: 2000 }],
    ['improvements', 'فرص التحسين', 'textarea', { maxlength: 2000 }],
    ['feedback', 'التغذية الراجعة والتوصيات', 'textarea', { maxlength: 2000 }],
    ['followUp', 'تاريخ المتابعة', 'input', { type: 'date' }],
  ];
  const input = Object.fromEntries(fields.map(([key, label, tag, attrs]) => [key, ui.field(form, label, tag, { ...attrs, name: key })]));
  for (const rating of ['—', 'متميز', 'جيد جدًا', 'جيد', 'يحتاج متابعة']) {
    input.rating.append(ui.element('option', rating, { value: rating === '—' ? '' : rating }));
  }
  const suggestions = ui.element('datalist', null, { id: 'tq-visit-teachers' });
  input.teacher.setAttribute('list', suggestions.id);
  const save = ui.element('button', 'حفظ الزيارة', { type: 'submit', class: 'primary' });
  const reset = ui.button('زيارة جديدة', () => fill());
  const storageNote = ui.element('p', 'تُحفظ الزيارات لهذه المدرسة في هذا المتصفح.');
  const search = ui.field(panel.controls, 'بحث بالمعلم', 'input', { type: 'search' });
  form.append(suggestions, save, reset);
  panel.controls.before(storageNote, form);
  let records = [];
  let editing;
  let removed;
  let storageKey;
  let pending = false;

  function fill(visit) {
    editing = visit?.id;
    for (const [key, field] of Object.entries(input)) field.value = visit?.[key] ?? (key === 'date' ? school.localDate() : '');
    save.textContent = editing ? 'حفظ التعديل' : 'حفظ الزيارة';
  }

  function print(visit) {
    const rows = fields.filter(([key]) => visit[key]).map(([key, label]) => [label, visit[key]]);
    try { ui.pdf('استمارة زيارة صفية', ui.table(['البند', 'تفاصيل الزيارة'], rows)); }
    catch (error) { panel.status.textContent = globalThis.TaqareeriAlertText(error.message); }
  }

  async function persist(next) {
    if (!storageKey || pending) return false;
    pending = save.disabled = true;
    try {
      await chrome.storage.local.set({ [storageKey]: next });
      records = next;
      render();
      return true;
    } catch {
      panel.status.textContent = 'تعذّر حفظ التغيير في المتصفح.';
      return false;
    } finally {
      pending = save.disabled = false;
    }
  }

  function visibleVisits() {
    return records.filter(visit => visit.teacher.includes(search.value.trim()))
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  function render() {
    const rows = visibleVisits().map(visit => {
      const actions = ui.element('div', null, { class: 'toolbar' });
      actions.append(ui.button('تعديل', () => { fill(visit); input.teacher.focus(); }),
        ui.button('طباعة', () => print(visit)),
        ui.button('Excel', () => {
          try { ui.downloadExcel(`استمارة زيارة صفية - ${visit.teacher}`, ['البند', 'تفاصيل الزيارة'],
            fields.map(([key, label]) => [label, visit[key]]), [28, 62], 'B'); }
          catch (error) { panel.status.textContent = globalThis.TaqareeriAlertText(error.message); }
        }),
        ui.button('حذف', async () => {
          if (await persist(records.filter(record => record.id !== visit.id))) {
            removed = visit;
            undo.hidden = false;
            if (editing === visit.id) fill();
            panel.status.textContent = 'حُذفت الزيارة.';
          }
        }));
      return [visit.date, visit.teacher, visit.subject, visit.classroom, visit.feedback, actions];
    });
    panel.results.replaceChildren(rows.length ? ui.table(['التاريخ', 'المعلم', 'المادة', 'الفصل', 'التغذية الراجعة', 'الإجراءات'], rows)
      : ui.element('p', 'لا توجد زيارات مطابقة.'));
  }

  const undo = ui.button('استعادة الزيارة المحذوفة', async () => {
    if (removed && await persist([...records, removed])) {
      removed = null;
      undo.hidden = true;
      panel.status.textContent = 'استُعيدت الزيارة.';
    }
  });
  undo.hidden = true;
  const layout=globalThis.TaqareeriInsightPrint;
  let settings=layout.options(panel.body);
  panel.body.insertBefore(settings.element,panel.status);
  panel.controls.append(ui.button('طباعة سجل التغذية الراجعة',()=>{
    const rows=visibleVisits().filter(v=>v.feedback).map(v=>[v.date,v.teacher,v.classroom,v.subject,v.feedback,v.followUp]);
    if(!rows.length){panel.status.textContent='لا توجد ملاحظات مطابقة.';return;}
    const content=ui.element('div'),table=ui.table(['التاريخ','المعلم','الفصل','المادة','الملاحظة','تاريخ المتابعة'],rows);
    layout.format(table,'feedback');content.append(table);
    layout.print(ui,'سجل التغذية الراجعة',content,'feedback',settings);
  }));
  panel.controls.append(undo, ui.button('تنزيل Excel', () => {
    try { ui.downloadExcel(title, fields.map(([, label]) => label),
      visibleVisits().map(visit => fields.map(([key]) => visit[key])), undefined, 'A'); }
    catch (error) { panel.status.textContent = globalThis.TaqareeriAlertText(error.message); }
  }), ui.button('جلب أسماء المعلمين', () => panel.run(async (signal, update) => {
    const roster = await school.loadTeachers(signal);
    suggestions.replaceChildren(...roster.teachers.map(teacher => ui.element('option', null, { value: teacher.name })));
    update(`قُرئ ${roster.teachers.length} معلّمًا`);
  })));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!storageKey || pending) return;
    const visit = { id: editing || crypto.randomUUID(), ...Object.fromEntries(Object.entries(input).map(([name, field]) => [name, field.value.trim()])) };
    if (!visit.teacher) { input.teacher.focus(); return; }
    const next = editing ? records.map(record => record.id === editing ? visit : record) : [...records, visit];
    if (await persist(next)) {
      fill();
      panel.status.textContent = 'حُفظت الزيارة.';
    }
  });
  search.addEventListener('input', render);
  fill();
  return () => {
    if(settings.element.dataset.school!==school.selectedSchoolId()){
      settings.element.remove();
      settings=layout.options(panel.body);
      panel.body.insertBefore(settings.element,panel.status);
      settings.element.dataset.school=school.selectedSchoolId();
    }
    settings.auto(school.currentSchoolName(school.selectedSchoolId()));
    panel.open();
    panel.run(async (_, update) => {
      const key = 'taqareeri:classroom-visits:' + ui.schoolScope().toLowerCase();
      if (key !== storageKey) {
        storageKey = null;
        records = [];
        removed = null;
        undo.hidden = true;
        suggestions.replaceChildren();
        fill();
        render();
        const value = (await chrome.storage.local.get(key))[key];
        records = Array.isArray(value) ? value : [];
        storageKey = key;
      }
      render();
      update(`${records.length} زيارة محفوظة`);
    });
  };
};
