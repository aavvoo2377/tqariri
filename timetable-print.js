globalThis.TaqareeriTimetablePrint = (school) => {
  const styles = `
    .school-matrix { direction: rtl; color: #141414; font-family: Tahoma, Arial, sans-serif; }
    .school-matrix-heading { position: relative; display: grid; align-content: center; min-height: 17mm; margin-block-end: 2mm; text-align: center; padding-inline: 25mm; }
    .school-matrix-heading h2 { margin: 0; font-size: 15pt; font-weight: 700; overflow-wrap: anywhere; }
    .school-matrix-heading p { margin: .5mm 0 0; font-size: 12pt; font-weight: 700; overflow-wrap: anywhere; }
    .school-matrix-logo { position: absolute; inset-inline-start: 2mm; inset-block-start: 1mm; width: 20mm; height: 15mm; object-fit: contain; }
    .school-matrix table { width: 100%; min-width: 0; table-layout: fixed; border-collapse: collapse; border: 1px solid #141414; background: #fff; font-size: 7pt; line-height: 1.1; }
    .school-matrix table[data-with-material] { font-size: 6.5pt; }
    .school-matrix th, .school-matrix td { position: static; min-width: 0; border: .55pt solid #222; padding: 1px 1px; text-align: center;
      vertical-align: middle; white-space: normal; overflow-wrap: anywhere; print-color-adjust: exact; }
    .school-matrix thead th { background: #fff; color: #111; font-weight: 700; }
    .school-matrix tbody tr:nth-child(even) { background: #fff; }
    .school-matrix tbody tr { height: 2.65em; }
    .school-matrix table[data-with-material] tbody tr { height: 4.6em; }
    .school-matrix .matrix-name { text-align: right; padding-inline: 3px; }
    .school-matrix .matrix-name .matrix-label { font-size: 1.35em; font-weight: 700; }
    .school-matrix .matrix-total { white-space: nowrap; }
    .school-matrix .matrix-band { background: #ececec; }
    .school-matrix .matrix-day-start { border-inline-start-width: 1.05pt; }
    .school-matrix .matrix-day-end { background: #d9e6e3; border-inline-end-width: 1.05pt; }
    .school-matrix .matrix-label { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; line-height: 1; }
    .school-matrix .matrix-class { font-size: 1.16em; font-weight: 700; }
    .school-matrix .matrix-subject { font-size: .95em; }
    .school-matrix .matrix-unread { color: #494949; word-break: normal; background: #f4f4f4; }
    .school-matrix .matrix-duty { color: #fff; background: #191919; }
    .school-matrix .matrix-unread.matrix-day-end { background: #d9e6e3; }
    .school-matrix .matrix-duty.matrix-day-end { background: #325954; }
    .school-matrix .matrix-footer { display: grid; grid-template-columns: 1fr auto 1fr; gap: 5mm; margin: 3mm 0 0; font-size: 8.5pt; }
    .school-matrix .matrix-footer p { margin: 0; }
    .school-matrix .matrix-manager { grid-column: 2; text-align: center; }
    .school-matrix .matrix-footer-no-manager { display: block; }
  `;
  const printStyles = styles + `
    @page { size: A4 landscape; margin: 5mm; }
    body > :is(h1, p, .counts) { display: none; }
    .school-matrix { width: 286mm; margin-inline: auto; box-sizing: border-box; }
    .school-matrix .matrix-paper { display: flow-root; width: 100%; transform-origin: top right; }
    .school-matrix .matrix-print-grid { position: relative; width: 100%; }
    .school-matrix .matrix-print-grid > table { position: absolute; inset: 0 0 auto auto; transform-origin: top right; }
    @media screen { body { max-width: none; } }
    @media print {
      html, body { margin: 0; padding: 0; }
      body > :not(.school-matrix) { display: none !important; }
      .school-matrix { position: relative; height: 197mm; overflow: hidden; break-inside: avoid; }
      .school-matrix .matrix-paper { position: absolute; inset: 0 0 auto auto; }
    }
  `;

  function addText(parent, tag, value, className) {
    const node = document.createElement(tag);
    node.textContent = value;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }

  function createMatrix({ rows, dates, heading, name, image, subjects, hideManager = false, periods: specifiedPeriods }) {
    const sheet = document.createElement('section');
    sheet.className = 'school-matrix';
    const paper = document.createElement('div');
    paper.className = 'matrix-paper';
    sheet.append(paper);
    const top = document.createElement('div');
    top.className = 'school-matrix-heading';
    paper.append(top);
    addText(top, 'h2', heading);
    if (name) addText(top, 'p', name);
    if (image) {
      const mark = document.createElement('img');
      mark.className = 'school-matrix-logo';
      mark.alt = 'شعار المدرسة';
      mark.src = image;
      top.append(mark);
    }

    const periods = specifiedPeriods || (rows.some(row => row.days.some(day => day.periods[7])) ? 8 : 7);
    const periodStyle = (day, slot) => [
      day % 2 && 'matrix-band',
      slot === 0 && 'matrix-day-start',
      slot === periods - 1 && 'matrix-day-end',
    ].filter(Boolean).join(' ');
    const table = document.createElement('table');
    table.toggleAttribute('data-with-material', subjects);
    table.setAttribute('aria-label', heading);
    const columns = document.createElement('colgroup');
    for (const width of [1.8, 9, ...Array(periods * dates.length).fill(86.2 / (periods * dates.length)), 3]) {
      const col = document.createElement('col');
      col.style.width = `${width}%`;
      columns.append(col);
    }
    table.append(columns);
    paper.append(table);
    const head = table.createTHead();
    const days = head.insertRow();
    const numbers = head.insertRow();
    for (const [label, className] of [['م', ''], ['المعلّم', 'matrix-name']]) {
      const th = addText(days, 'th', label, className);
      th.rowSpan = 2;
      th.scope = 'col';
    }
    school.weekdays.forEach((day, index) => {
      const band = index % 2 ? ' matrix-band' : '';
      const th = addText(days, 'th', day, 'matrix-day-start' + band);
      th.colSpan = periods;
      th.scope = 'colgroup';
      for (let slot = 0; slot < periods; slot++) {
        addText(numbers, 'th', String(slot + 1), periodStyle(index, slot)).scope = 'col';
      }
    });
    const totalHeading = addText(days, 'th', 'المجموع', 'matrix-total');
    totalHeading.rowSpan = 2;
    totalHeading.scope = 'col';
    const body = table.createTBody();
    rows.forEach((teacher, index) => {
      const row = body.insertRow();
      addText(row, 'td', index + 1);
      const nameCell = addText(row, 'th', '', 'matrix-name');
      nameCell.scope = 'row';
      addText(nameCell, 'span', teacher.name, 'matrix-label').title = teacher.name;
      let total = 0;
      let incomplete = false;
      teacher.days.forEach((day, dayIndex) => {
        if (day.error && !day.empty) {
          incomplete = true;
          for (let slot = 0; slot < periods; slot++) {
            addText(row, 'td', '؟', periodStyle(dayIndex, slot) + ' matrix-unread').title = 'تعذّرت القراءة';
          }
          return;
        }
        for (let slot = 0; slot < periods; slot++) {
          const lesson = day.periods[slot];
          const duty = /^(?:انتظار|منتظر|مناوبة)(?:\s|$)/.test(lesson?.subject ?? '');
          const label = duty ? lesson.subject : lesson ? lesson.classroom || (lesson.subject === 'نشاط' ? 'نشاط' : '—') : '';
          const cell = addText(row, 'td', '', periodStyle(dayIndex, slot) + (duty ? ' matrix-duty' : ''));
          if (label) addText(cell, 'span', label, 'matrix-label' + (!duty && lesson.classroom ? ' matrix-class' : '')).title = label;
          if (lesson && !duty && !/^(?:الراحة|الفسحة|استراحة)$/.test(lesson.subject ?? '')) total++;
          if (subjects && lesson?.subject && lesson.subject !== label) {
            addText(cell, 'span', lesson.subject, 'matrix-label matrix-subject').title = lesson.subject;
          }
        }
      });
      const count = addText(row, 'td', incomplete ? `${total}*` : total);
      if (incomplete) count.title = 'المجموع من الأيام المقروءة فقط';
    });
    const footer = document.createElement('div');
    footer.className = 'matrix-footer';
    const effective = addText(footer, 'p', 'يُعمل بهذا الجدول من تاريخ ');
    addText(effective, 'bdi', dates[0]).dir = 'ltr';
    if(!hideManager){const signature = addText(footer, 'p', 'مدير المدرسة ........................','matrix-manager');signature.append(document.createElement('br'), 'التوقيع ........................');}
    else footer.classList.add('matrix-footer-no-manager');
    paper.append(footer);
    if (rows.some(row => row.days.some(day => day.error && !day.empty))) {
      addText(paper, 'small', '؟ تعذّرت القراءة. * المجموع من الأيام المقروءة فقط.');
    }
    return sheet;
  }

  function fitPrint(content) {
    const paper = content.querySelector('.matrix-paper');
    const table = paper.querySelector('table');
    const frame = content.ownerDocument.createElement('div');
    frame.className = 'matrix-print-grid';
    table.before(frame);
    frame.append(table);
    const maxHeight = 195 * 96 / 25.4;
    function fit() {
      paper.style.transform = '';
      const width = paper.getBoundingClientRect().width;
      frame.style.height = '0';
      const available = maxHeight - paper.getBoundingClientRect().height;
      function fits(scale) {
        table.style.width = `${width / scale}px`;
        table.style.transform = `scale(${scale})`;
        const height = table.getBoundingClientRect().height;
        frame.style.height = `${height}px`;
        return height <= available;
      }
      if (fits(1)) return;
      let lower = 0.05;
      let upper = 1;
      for (let i = 0; i < 13; i++) {
        const candidate = (lower + upper) / 2;
        if (fits(candidate)) lower = candidate;
        else upper = candidate;
      }
      if (!fits(lower)) paper.style.transform = `scale(${maxHeight / paper.getBoundingClientRect().height})`;
    }
    fit();
    content.ownerDocument.defaultView.addEventListener('beforeprint', fit);
  }


  const tableStyles = `
    .teacher-schedule { box-sizing: border-box; width: 100%; min-width: 0; border-collapse: collapse; table-layout: fixed; }
    .teacher-schedule caption { padding: 5px 8px; border: 1px solid #657780; border-bottom: 0; background: #edf2f5; color: #203746; font-weight: 700; text-align: right; overflow-wrap: anywhere; }
    .teacher-schedule th, .teacher-schedule td { position: static; min-width: 0; padding: 4px 5px; border: 1px solid #82939c; vertical-align: middle; text-align: center; overflow-wrap: anywhere; }
    .teacher-schedule th { background: #f2f5f7; color: #203746; font-weight: 650; }
    .teacher-schedule thead th:first-child { width: 13%; }
    .teacher-schedule tbody td { background: #fff; }
    .teacher-schedule .schedule-subject { display: block; font-weight: 650; }
    .teacher-schedule td.schedule-note { background: #f5f6f7; color: #43545c; }
    .teacher-schedule td.no-schedule { background: #fff3e7; color: #a44817; font-weight: 600; }
  `;


  function teacherRows(state) {
    return state.teachers.map(teacher => ({ name: teacher.name, days: state.days.map((_, day) => ({ periods: Array.from({ length: state.periods }, (_, slot) => {
      const lesson = state.lessons.find(item => item.teacherId === teacher.id && item.day === day && item.slot === slot);
      if (!lesson) return null;
      return { subject: lesson.kind === 'duty' ? 'انتظار' : state.courses.find(course => course.id === lesson.courseId)?.subject,
        classroom: state.rooms.find(room => room.id === lesson.roomId)?.name };
    }) })) }));
  }
  function individual(state, mode, entries) {
    const content = document.createElement('div');
    for (const item of entries) {
      const section = document.createElement('section');
      section.className = 'builder-schedule-page';
      const heading = document.createElement('h2');
      heading.textContent = [state.schoolName, item.name].filter(Boolean).join(' · ');
      const table = document.createElement('table');
      table.className = 'teacher-schedule';
      const head = table.createTHead().insertRow();
      for (const label of ['اليوم', ...school.ordinals.slice(0, state.periods)]) addText(head, 'th', label);
      const body = table.createTBody();
      state.days.forEach((name, day) => {
        const row = body.insertRow();
        addText(row, 'th', name);
        for (let slot = 0; slot < state.periods; slot++) {
          const lesson = state.lessons.find(lesson => (mode === 'teachers' ? lesson.teacherId === item.id : lesson.roomId === item.id) && lesson.day === day && lesson.slot === slot);
          const cell = row.insertCell();
          if (!lesson) { cell.textContent = '—'; continue; }
          addText(cell, 'span', lesson.kind === 'duty' ? 'انتظار' : state.courses.find(course => course.id === lesson.courseId)?.subject || '', 'schedule-subject');
          addText(cell, 'span', mode === 'teachers' ? state.rooms.find(room => room.id === lesson.roomId)?.name || '' : state.teachers.find(teacher => teacher.id === lesson.teacherId)?.name || '');
        }
      });
      section.append(heading, table);
      content.append(section);
    }
    return content;
  }
  function print(state, mode, selected = '', perPage = 2, options = {}) {
    if (!state.lessons.length) throw Error('أنشئ الجدول أولًا.');
    const date = state.effectiveDate;
    if (mode === 'general') {
      const matrix = createMatrix({ rows: teacherRows(state), dates: state.days.map((_, day) => school.shiftDate(date, day)),
        heading: 'الجدول العام للمعلمين', name: state.schoolName, image: '', subjects: options.format !== 'classes', hideManager: options.hideManager === true, periods: state.periods });
      if (!globalThis.TaqareeriPrint(matrix, document.createElement('div'), date, '', 'الجدول العام للمعلمين', printStyles, fitPrint)) throw Error('اسمح بفتح نافذة الطباعة.');
      return;
    }
    const entries = (mode === 'teachers' ? state.teachers : state.rooms).filter(item => !selected || item.id === selected);
    if (![1,2,3,4].includes(perPage)) throw Error('عدد الجداول في الصفحة غير صالح.');
    const tables = [...individual(state, mode, entries).querySelectorAll('table')];
    tables.forEach((table,index)=>{const caption=table.createCaption();caption.textContent=entries[index].name;});
    const compactLayout=perPage===4, margin=compactLayout?6:10, sheetWidth=296-2*margin;
    const content=document.createElement('div'),title=mode==='teachers'?'جداول المعلمين':'جداول الفصول';
    for(let index=0;index<tables.length;index+=perPage){
      const page=document.createElement('section');page.className='schedule-page';
      const sheet=document.createElement('div');sheet.className='schedule-sheet';
      const heading=document.createElement('header');heading.className='schedule-heading';
      addText(heading,'h1',state.schoolName||title);addText(heading,'p',`${title} · من ${date} إلى ${school.shiftDate(date,4)}`);
      const grid=document.createElement('div');grid.className=perPage>2?'schedule-sheet-grid two-columns':'schedule-sheet-grid';
      grid.append(...tables.slice(index,index+perPage));sheet.append(heading,grid);page.append(sheet);content.append(page);
    }
    const css = tableStyles + `
      @page {size:A4 landscape;margin:${margin}mm;}
      body {margin:0;padding:0;max-width:none;color:#203746;font:10pt/1.25 Dubai,Arial,sans-serif;}
      body > :is(h1,p,.counts) {display:none;}
      .schedule-sheet {box-sizing:border-box;width:${sheetWidth}mm;margin-inline:auto;}
      .schedule-heading {margin-bottom:10pt;border-bottom:1pt solid #415866;padding-bottom:5pt;}
      .schedule-heading h1 {margin:0;font-size:16pt;overflow-wrap:anywhere;}
      .schedule-heading p {margin:2pt 0 0;}
      .schedule-sheet-grid {display:grid;gap:8pt 12pt;align-items:start;}
      .schedule-sheet-grid.two-columns {grid-template-columns:repeat(2,minmax(0,1fr));}
      .teacher-schedule {font-size:9pt;break-inside:avoid;}
      .teacher-schedule caption {padding:3pt 5pt;font-size:10pt;}
      .teacher-schedule th,.teacher-schedule td {padding:2.5pt 3pt;}
      .two-columns .teacher-schedule :is(th,td) {padding-inline:1.5pt;}
      .teacher-schedule caption,.teacher-schedule th,.teacher-schedule td {print-color-adjust:exact;}
      ${compactLayout?`.schedule-heading {margin-bottom:5pt;padding-bottom:3pt;}.schedule-heading h1 {font-size:13pt;}.schedule-heading p {font-size:8pt;}.schedule-sheet-grid {gap:6pt 8pt;}.teacher-schedule {font-size:8pt;line-height:1.15;}.teacher-schedule caption {padding:3pt 4pt;font-size:8.5pt;}.two-columns .teacher-schedule :is(th,td) {padding:1.25pt 1.5pt;}.teacher-schedule thead th:first-child {width:10%;}`:''}
      @media screen {.schedule-page {margin:0 auto 12pt;width:${sheetWidth}mm;}}
      @media print {.schedule-page {break-inside:avoid;}.schedule-page + .schedule-page {break-before:page;}}
    `;
    const fit = copy => {for(const sheet of copy.querySelectorAll('.schedule-sheet')){const maxHeight=(208-2*margin)*96/25.4,height=sheet.getBoundingClientRect().height;if(height>maxHeight)sheet.style.zoom=maxHeight/height;}};
    if (!globalThis.TaqareeriPrint(content, document.createElement('div'), date, '', mode === 'teachers' ? 'جداول المعلمين' : 'جداول الفصول', css, fit)) throw Error('اسمح بفتح نافذة الطباعة.');
  }
  return { print, individual, teacherRows };
};
