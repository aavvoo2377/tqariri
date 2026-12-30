(() => {
  const school = globalThis.TaqareeriSchool;
  const captions = {
    async: 'غير متزامن',
    sync: 'متزامن',
    prepared: 'محضّر',
    unprepared: 'غير محضّر',
  };
  const countCaptions = { ...captions, prepared: 'معلمون محضّرون', unprepared: 'معلمون غير محضّرين' };
  const { noSchedule } = school;
  const host = document.createElement('div');
  host.id = 'taqareeri-daily-prep';
  const shadow = host.attachShadow({ mode: 'open' });
  const styles = new CSSStyleSheet();
  styles.replaceSync(`
      :host { all: initial; color: #172c31; font: 14px/1.5 system-ui, sans-serif; }
      button, input { font: inherit; }
      button { cursor: pointer; color: #213e42; padding: 8px 14px; border: 1px solid #c9d8d5; border-radius: 8px; background: #fff; }
      button:hover { border-color: #13796c; }
      button:disabled { opacity: .5; cursor: default; }
      button.primary { background: #136b60; color: #fff; border-color: #136b60; }
      #launch { position: fixed; z-index: 2147483647; bottom: 22px; right: 22px; border-radius: 24px; box-shadow: 0 4px 18px #173c3440; padding: 8px 13px 8px 18px; display: inline-flex; align-items: center; gap: 7px; }
      .brand-icon { display: block; flex: none; }
      .brand-title { display: flex; align-items: center; gap: 10px; }
      .author-credit { margin: 2px 0 0; color: #d3e7e3; font-size: 12px; }
      dialog { border: 0; padding: 0; width: min(1360px, calc(100vw - 28px)); max-width: none; max-height: 89vh; border-radius: 16px; color: #172c31; background: #f7faf9; box-shadow: 0 16px 70px #10282166; }
      dialog.school-forms-dialog[open] { display:grid; grid-template-rows:auto minmax(0,1fr); height:94dvh; max-height:94dvh; }
      dialog::backdrop { background: #10282191; }
      header { display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 15px 22px; background: #143c40; color: #fff; }
      h1 { font-size: 20px; margin: 0; }
      header button { background: transparent; color: #fff; border-color: #80a8a5; }
      header.service-header { flex-wrap: wrap; }
      .service-header-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-inline-start: auto; }
      .body { padding: 16px 22px 22px; }
      .toolbar { display: flex; gap: 9px; flex-wrap: wrap; align-items: center; }
      label { font-weight: 650; }
      input { border: 1px solid #c9d8d5; border-radius: 8px; color: #172c31; background: #fff; padding: 7px 9px; }
      .pdf-option { display: inline-flex; align-items: center; gap: 5px; font-weight: 500; }
      .pdf-option input { accent-color: #136b60; margin: 0; }
      .days { display: flex; flex-wrap: wrap; gap: 6px; margin: 13px 0; }
      .days button[aria-pressed="true"] { background: #d9f0e8; border-color: #136b60; color: #0f554c; }
      #status { min-height: 1.5em; margin: 10px 0; }
      [data-access-warning] { color: #ac271d !important; font-weight: 650; }
      #services-access-warning { margin: 0; padding: 10px 13px; border: 1px solid #e8b3ab; border-radius: 9px; background: #fff0ed; }
      .counts { display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 12px; }
      .badge { display: inline-block; border-radius: 5px; padding: 4px 8px; background: #e8eef0; color: #24474f; }
      .async, .day-prepared { background: #d9f2e5; color: #155038; }
      .sync { background: #deecfc; color: #15426e; }
      .unprepared { background: #fbe2db; color: #802c19; }
      .activity-marker { display: inline-block; border-radius: 5px; padding: 1px 6px; background: #dceeff; color: #164b72; }
      .warning { background: #f9efd3; color: #694e0e; }
      .holiday { background: #fff0ae; color: #604600; font-weight: 650; }
      .audit-section h2 { margin: 15px 0 7px; font-size: 16px; }
      .audit-table-wrap { overflow-x: auto; }
      .audit-table { min-width: 550px; table-layout: fixed; }
      .audit-table :is(th, td) { text-align: center; vertical-align: middle; }
      .audit-table :is(thead th:first-child, tbody th) { text-align: right; }
      .audit-table thead th:first-child { width: 61%; }
      .audit-table thead th:nth-child(2) { width: 14%; }
      .audit-table .student-without-class > * { background: #fbe2db; color: #802c19; }
      .no-schedule { background: #fff3e7; color: #a44817; font-weight: 600; }
      .table-wrap { max-height: 58vh; overflow: auto; border: 1px solid #d4e0dd; border-radius: 10px; }
      table { width: 100%; min-width: 840px; border-collapse: separate; border-spacing: 0; background: white; text-align: right; }
      th, td { padding: 8px; border-block-end: 1px solid #d1dddd; border-inline-end: 1px solid #d1dddd; vertical-align: top; }
      tr > :last-child { border-inline-end: 0; }
      thead th { position: sticky; top: 0; background: #e9f2ee; z-index: 1; }
      tbody tr:nth-child(even) { background: #f5faf8; }
      tbody th { min-width: 125px; font-weight: 650; }
      .row-number { width: 3em; text-align: center; white-space: nowrap; font-variant-numeric: tabular-nums; }
      #daily .daily-teacher-choice, #daily .daily-select-all { display: inline-flex; align-items: baseline; gap: 6px; cursor: pointer; }
      #daily .daily-teacher-choice input, #daily .daily-select-all input { accent-color: #136b60; }
      .weekly-prep-table :is(th, td) { text-align: center; vertical-align: middle; }
      .weekly-prep-table :is(.teacher-name, th[scope="row"]) { text-align: right; vertical-align: top; }
      td small { display: block; margin-top: 3px; }
      [hidden] { display: none !important; }
      #services { width: min(950px, calc(100vw - 28px)); }
      #schedule-menu { width: min(640px, calc(100vw - 28px)); }
      .service-list { display: grid; gap: 18px; }
      .service-group h2 { font-size: 1em; margin: 0 0 8px; color: #2d5a54; }
      .service-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 244px), 1fr)); gap: 9px; }
      .service-list .service-card { min-width: 0; min-height: 74px; display: flex; align-items: center; gap: 11px;
        text-align: right; padding: 11px 12px; border-color: #d1e0db; border-radius: 11px; background: #fff; color: #193f40; }
      .service-list .service-card:is(:hover, :focus-visible) { border-color: #669e90; background: #f2f9f6; }
      .service-card-icon { display: grid; place-items: center; flex: 0 0 37px; aspect-ratio: 1; border-radius: 10px;
        background: #e6f3ed; color: #155b51; font-size: 19px; }
      .service-group[data-tone="students"] .service-card-icon { background: #edf1fa; }
      .service-group[data-tone="admin"] .service-card-icon { background: #f6efe3; }
      .service-card-text { display: block; font-weight: 700; }
      .service-list small, .week-grid small { display: block; margin-top: 3px; color: #486765; font-weight: 400; }
      :is(#services,#schedule-menu) {background:#f5f8f7;scrollbar-width:thin;border-radius:17px}
      :is(#services,#schedule-menu)>header {background:radial-gradient(ellipse at 8% 130%,#31706b,transparent 54%),linear-gradient(112deg,#143e46,#113b3b)}
      .service-nav {display:grid;grid-template-columns:repeat(5,minmax(0,1fr));background:#e7eeec;padding:5px;gap:4px;border-radius:14px}
      .service-nav button {display:flex;align-items:center;justify-content:center;gap:6px;border:0;background:transparent;font-weight:650}
      .service-nav button[aria-pressed=true] {color:var(--ink);background:white;box-shadow:0 2px 7px #10392b19}
      .group-art {width:38px;height:29px;color:var(--ink);flex:none}
      .service-group {border:1px solid #d6e3df;border-radius:16px;overflow:hidden;background:white;box-shadow:0 3px 12px #204e4110}
      .service-group h2 {display:flex;align-items:center;gap:10px;margin:0;padding:10px 16px;background:linear-gradient(105deg,white,var(--wash));color:var(--ink)}
      .service-group h2 svg {width:54px;height:40px}
      .service-group .service-grid {padding:14px}
      .service-grid {grid-template-columns:repeat(2,minmax(0,1fr))}
      .service-list .service-card .service-card-icon {background:var(--wash,#e6f3ed);color:var(--ink,#155b51)}
      .service-list .service-card:is(:hover,:focus-visible) {background:var(--wash,#e6f3ed);border-color:var(--ink,#155b51)}
      @media(max-width:660px){.service-nav{grid-template-columns:1fr 1fr}.service-nav button{justify-content:flex-start}.service-grid{grid-template-columns:1fr}}
      @media(prefers-reduced-motion:no-preference){
        :is(#services,#schedule-menu){opacity:0;transform:translateY(8px);transition:opacity .16s,transform .16s,display .16s allow-discrete,overlay .16s allow-discrete}
        :is(#services,#schedule-menu)[open]{opacity:1;transform:none}
        @starting-style{:is(#services,#schedule-menu)[open]{opacity:0;transform:translateY(8px)}}
        .service-group:not([hidden]){animation:service-reveal .18s ease-out}
        @keyframes service-reveal{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
      }
      #update-indicator { width: 8px; height: 8px; border-radius: 50%; background: #ffce6a; }
      #release-update { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 10px; }
      #release-download { color: #0b5147; font-weight: 650; }
      .week-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 8px; margin-top: 12px; }
      .week-grid button[aria-pressed="true"] { border-color: #136b60; background: #d9f0e8; }
      .weekly-calendar-options { margin-top: 9px; }
      .weekly-calendar-options summary { cursor: pointer; color: #136b60; }
      .weekly-calendar-options .toolbar { margin-top: 8px; }
      .weekly-progress { margin-top: 12px; }
      .weekly-progress progress { width: 100%; accent-color: #136b60; }
      .weekly-progress ol { display: flex; flex-wrap: wrap; gap: 6px 32px; margin: 4px 0; padding-inline-start: 24px; color: #526a6b; }
      .weekly-progress li[aria-current] { color: #0f554c; font-weight: 700; }
      .weekly-progress li.done { color: #0f554c; }
      #weekly-print-options { margin-block: 6px 12px; }
      #weekly-print-options label, .weekly-teacher-choice { display: inline-flex; align-items: center; gap: 6px; }
      #weekly-print-options input[type="checkbox"], .weekly-teacher-choice input { accent-color: #136b60; }
      #weekly-print-options select { font: inherit; color: inherit; padding: 6px; border: 1px solid #bed2ce; border-radius: 8px; background: #fff; }
      #weekly-selection-count { font-size: 12px; color: #446360; }
      .weekly-teacher-choice { cursor: pointer; }
      #weekly button.weekly-detail-print { margin-top: 5px; padding: 2px 7px; font-size: 12px; color: #136b60; white-space: nowrap; }
      .weekly-breakdown { margin-top: 5px; font-size: 12px; font-weight: 400; }
      .weekly-print-subjects { display: none; }
      .weekly-breakdown summary { color: #136b60; cursor: pointer; }
      .weekly-breakdown ul { padding-inline-start: 15px; margin-block: 5px 0; }
      .weekly-breakdown li.sync, .weekly-breakdown li.async { padding: 2px 5px; border-radius: 4px; }
  `);
  shadow.adoptedStyleSheets = [styles];
  const launchIcon = chrome.runtime.getURL('icons/taqareeri-48.png');
  const servicesIcon = chrome.runtime.getURL('icons/taqareeri-128.png');
  function serviceCard(key, symbol, label, description) {
    return `<button id="service-${key}" class="service-card" type="button"><span class="service-card-icon" aria-hidden="true">${symbol}</span>
      <span class="service-card-text">${label}<small>${description}</small></span></button>`;
  }
  shadow.innerHTML = `
    <button id="launch" class="primary" type="button" dir="rtl" aria-haspopup="dialog">
      <img class="brand-icon" src="${launchIcon}" alt="" width="25" height="25">خدمات تقاريري
      <span id="update-indicator" hidden aria-hidden="true"></span>
    </button>
    <dialog id="services" dir="rtl" aria-labelledby="services-title">
      <header>
        <div class="brand-title">
          <img class="brand-icon" src="${servicesIcon}" alt="" width="42" height="42">
          <div>
            <h1 id="services-title">خدمات تقاريري</h1>
            <p class="author-credit">الأداة من إعداد الأستاذ عبدالله جابر الدريبي</p>
          </div>
        </div>
        <button id="services-close" type="button">إغلاق</button>
      </header>
      <div class="body service-list">
        <p id="services-access-warning" data-access-warning role="status" hidden></p>
        <div id="release-update" class="badge" hidden>
          <span id="release-status" role="status"></span>
          <a id="release-download" target="_blank" rel="noopener noreferrer">تنزيل التحديث</a>
          <button id="release-reload" type="button" hidden>إعادة تحميل الصفحة</button>
        </div>
        <section class="service-group" data-tone="admin"><h2>متابعة المدرسة</h2><div class="service-grid">
          ${serviceCard('manager', '▦', globalThis.TaqareeriInsights.titles.manager, 'مؤشرات المدرسة وملخصات نور المتاحة')}
          ${serviceCard('ready', '✓', globalThis.TaqareeriInsights.titles.ready, 'تغطية بيانات المدرسة والفصول والمقررات')}
          ${serviceCard('school-daily', '▥', 'لوحة المدرسة اليومية', 'التحضير والحضور والدخول في شاشة واحدة')}
          ${serviceCard('presence', '✓', 'الحضور والغياب', 'رصد الحصص وتقارير الطلاب وتأمين المعلّم الغائب')}
          ${serviceCard('data-check', '⌕', 'التحقق من نقص البيانات', 'بيانات الطلاب والمعلمين وجداول الفصول')}
          ${serviceCard('forms', '▤', 'النماذج', 'النماذج الإدارية ونماذج الاختبارات')}
        </div></section>
        <section class="service-group"><h2>التدريس والجداول</h2><div class="service-grid">
          ${serviceCard('daily', '◷', 'التحضير اليومي', 'حالة كل حصة في اليوم المختار')}
          ${serviceCard('weekly', '▤', 'تقرير التحضير الأسبوعي', 'إجمالي الحصص ونسبة التحضير لكل معلم')}
          ${serviceCard('comprehensive', '▧', 'التقرير الأسبوعي الشامل', 'ملخص الأيام وعناصر الدروس')}
          ${serviceCard('weeklyAudit', '▥', globalThis.TaqareeriInsights.titles.weeklyAudit, 'التحضير ورصد حضور الحصص خلال الأسبوع')}
          ${serviceCard('elements', '☷', globalThis.TaqareeriInsights.titles.elements, 'العناصر غير المضافة لكل درس')}
          ${serviceCard('match', '⇄', globalThis.TaqareeriInsights.titles.match, 'مقارنة المقررات والحصص بالنصاب المحفوظ')}
          ${serviceCard('duty', '◷', globalThis.TaqareeriInsights.titles.duty, 'توزيع حصص الغائبين وطباعة سجل البدلاء')}
          ${serviceCard('weekly-plans', '✎', 'الخطة الأسبوعية لكل فصل', 'الدروس والأهداف والواجبات حسب اليوم')}
          ${serviceCard('schedules', '▦', 'الجداول', 'جداول المعلمين والفصول')}
          ${serviceCard('teacher-login', '↪', 'دخول المعلمين للمنصة', 'آخر دخول وحالة الدخول خلال الفترة')}
        </div></section>
        <section class="service-group" data-tone="students"><h2>الطلاب</h2><div class="service-grid">
          ${serviceCard('student-login', '↪', 'دخول الطلاب للمنصة', 'سجل الدخول اليومي وخلال الفصل الدراسي')}
          ${serviceCard('awards', '☆', globalThis.TaqareeriInsights.titles.awards, 'شهادات وفق متوسط التفاعل الدراسي')}
          ${serviceCard('engagement', '◔', 'تفاعل الطلاب', 'إنجاز الواجبات والاختبارات والأنشطة')}
          ${serviceCard('sheets', '☷', 'كشوف متابعة الطلاب', 'كشوف الفصول بأعمدة جاهزة أو مخصصة')}
          ${serviceCard('student-placement', '⇄', 'تسكين الطلاب في الفصول', 'ربط فصول ملف نور بفصول مدرستي')}
        </div></section>
        <section class="service-group" data-tone="admin"><h2>متابعة المعلمين</h2><div class="service-grid">
          ${serviceCard('cumulative', '▥', 'مؤشرات المعلمين التراكمية', 'إحصاءات الفصل الدراسي حسب المعلم والمقرر')}
          ${serviceCard('classroom-visits', '✎', 'التغذية الراجعة والزيارات الصفية', 'سجل الزيارات والملاحظات واستمارات الطباعة')}
          ${serviceCard('individual', '▤', globalThis.TaqareeriInsights.titles.individual, 'التحضير والرصد والتكاليف والانتظار')}
          ${serviceCard('performance', '▤', 'تقرير أداء المعلمين', 'التحضير وإسناد التكليفات والتصحيح')}
          ${serviceCard('compare-teachers', '▥', 'مقارنة أداء المعلمين', 'مقارنة مؤشرات المعلمين خلال فترة محددة')}
          ${serviceCard('compare-weeks', '↗', 'مقارنة الأسابيع', 'تطور أداء المدرسة من أسبوع إلى آخر')}
        </div></section>
        <section class="service-group" id="exam-home"><h2>لجان الاختبارات</h2><div id="exam-root"></div></section>
      </div>
    </dialog>
    <dialog id="presence-menu" dir="rtl" aria-label="الحضور والغياب" style="width:min(790px,96vw);--ink:#11685e;--wash:#e7f5f1">
      <header><h1>الحضور والغياب</h1><button type="button">إغلاق</button></header>
      <div class="body service-list"><div class="service-group" data-tone="admin"><h2>رصد الحصص</h2><div class="service-grid">
          ${serviceCard('attendance', '✓', 'متابعة رصد حضور الحصص', 'حالة الرصد في الحصص المنتهية')}
          ${serviceCard('editStudentRoll','✎','تعديل غياب طالب','مراجعة حضور طالب وتعديله حسب حصص اليوم')}
          ${serviceCard('editRoll','✎','تعديل غياب حصة','اختيار التاريخ والفصل والحصة')}
          ${serviceCard('copyRoll','⇄','تعميم الحضور والغياب','نسخ رصد حصة لبقية حصص الفصل في اليوم نفسه')}
      </div></div><div class="service-group"><h2>تقارير الغياب</h2><div class="service-grid">
          ${serviceCard('byStudent','◎','الغياب حسب الطالب','تفاصيل الحصص والتواريخ والمواد')}
          ${serviceCard('byClass','▦','الغياب حسب الفصل','الطلاب الغائبون وحصص الغياب')}
      </div></div><div class="service-group"><h2>المعلمون</h2><div class="service-grid">
          ${serviceCard('coverTeacher','◷','تأمين المعلمين الغائبين','اختيار الغائبين وتوزيع حصص الانتظار')}
          ${serviceCard('coverReport','▤','تقرير التأمين اليومي','المعلم الغائب والبديل وتوقيع كل حصة')}
      </div></div></div>
    </dialog>
    <dialog id="schedule-menu" dir="rtl" aria-labelledby="schedule-menu-title">
      <header><h1 id="schedule-menu-title">الجداول</h1><button id="schedule-menu-close" type="button">إغلاق</button></header>
      <div class="body service-list"><div class="service-grid">
        ${serviceCard('teacher-schedules', '▤', 'جداول المعلمين', 'المادة والفصل لكل حصة')}
        ${serviceCard('class-schedules', '▦', 'جداول الفصول', 'المادة واسم المعلّم لكل حصة')}
        ${serviceCard('school-timetable', '▥', 'الجدول الشامل', 'جميع المعلمين وحصصهم في صفحة واحدة')}
        ${serviceCard('builder', '✎', 'بناء الجدول المدرسي', 'الإسنادات والتوزيع والانتظار والطباعة')}
        ${serviceCard('assignments', '⇄', 'إسناد المقررات للمعلمين', 'مراجعة المقررات وفتح الإسناد في مدرستي')}
        ${serviceCard('conflicts', '⌕', 'فحص تعارض الجداول', 'تداخل حصص المعلمين والفصول')}
      </div>
      </div>
    </dialog>
    <dialog id="daily" dir="rtl" aria-labelledby="title">
      <header><h1 id="title">تحضير معلمي المدرسة</h1><button id="close" type="button">إغلاق</button></header>
      <section class="body">
        <div class="toolbar">
          <label for="date">تاريخ التقرير</label><input id="date" type="date">
          <button class="primary" id="load" type="button">جلب التقرير</button>
          <button id="retry-missing" type="button" hidden>إعادة جلب الناقص</button>
          <button id="cancel" type="button" hidden>إيقاف الجلب</button>
          <button id="pdf" type="button" disabled>تقرير PDF</button>
          <label class="pdf-option"><input id="pdf-unprepared" type="checkbox" disabled>غير المحضّر فقط في PDF</label>
          <button id="export" type="button" disabled>تنزيل Excel</button>
        </div>
        <div class="toolbar" style="margin-top:10px" id="daily-print-options" hidden>
          <label class="pdf-option">اتجاه الطباعة <select id="daily-direction" style="font:inherit;padding:6px;border:1px solid #bed2ce;border-radius:8px;background:white;color:inherit"><option value="landscape">أفقي</option><option value="portrait">عمودي</option></select></label>
          <label class="pdf-option"><input type="checkbox" id="daily-logo">إظهار شعار وزارة التعليم</label>
          <label class="pdf-option"><input type="checkbox" id="daily-name-enabled" checked>اسم المدرسة <input id="daily-school" type="text" maxlength="160" placeholder="اكتب اسم المدرسة"></label>
        </div>
        <div class="days" aria-label="أيام الأسبوع"></div>
        <p id="status" role="status"></p>
        <div id="counts" class="counts" hidden></div>
        <div id="daily-selection" class="toolbar" hidden>
          <label class="daily-select-all"><input id="daily-select-all" type="checkbox">تحديد كل المعلّمين</label>
          <output id="daily-selected-count" aria-live="polite"></output>
        </div>
        <div id="table" class="table-wrap" hidden>
          <table><thead><tr><th scope="col" class="row-number">م</th><th scope="col" class="teacher-name">المعلّم</th></tr></thead><tbody></tbody></table>
        </div>
      </section>
    </dialog>`;
  document.body.append(host);

  const get = id => shadow.getElementById(id);
  const accessWarnings = new MutationObserver(records => {
    for (const { target } of records) {
      const node = target.nodeType === Node.TEXT_NODE ? target.parentElement : target;
      if (!(node instanceof Element)) continue;
      if (!node.childElementCount || node.hasAttribute('data-access-warning')) {
        node.toggleAttribute('data-access-warning', node.textContent.includes(school.schoolAccessMessage));
      }
    }
  });
  accessWarnings.observe(shadow, { childList: true, characterData: true, subtree: true });
  const dialog = get('daily');
  const services = get('services');
  const sections = [...services.querySelectorAll('.service-group')];
  const releaseExamImages = () => globalThis.ExamPrint?.releaseImages();
  services.addEventListener('close', releaseExamImages);
  window.addEventListener('pagehide', releaseExamImages);
  const themes = [
    ['#24738a', '#e5f4f7', 'M7 31h33M10 31V15l13-9 13 9v16M16 20h3m6 0h4m-9 11v-6h5v6'],
    ['#176b5d', '#e3f3ed', 'M5 10q11-3 18 4 8-7 19-4v21q-11-3-19 3-8-6-18-3zM23 14v20'],
    ['#5a5599', '#eeecfb', 'M22 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M6 31q0-12 11-12t11 12zM29 10a5 5 0 1 1 0 9m2 3q9 0 10 9h-8'],
    ['#9a5923', '#faf0e4', 'M7 8h33v19H23m-10-7 6-5 5 3 8-8M8 34l8-8m13 3 5 5'],
  ];
  themes.push(['#225d72','#e1f2f6','M12 8h23v25H12zM17 15h13m-13 6h13m-13 6h8']);
  const navigation = document.createElement('nav');
  navigation.className = 'service-nav';
  navigation.setAttribute('aria-label', 'أقسام خدمات مدرستي');
  sections[0].before(navigation);
  sections.forEach((section, index) => {
    const [ink, wash, path] = themes[index];
    const heading = section.querySelector('h2');
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.textContent = heading.textContent;
    const art = `<svg class="group-art" viewBox="0 0 46 40" aria-hidden="true" fill="none"><circle cx="23" cy="20" r="17" fill="currentColor" opacity=".09"/><path d="${path}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    for (const node of [section, tab]) {
      node.style.setProperty('--ink', ink);
      node.style.setProperty('--wash', wash);
    }
    heading.insertAdjacentHTML('afterbegin', art);
    tab.insertAdjacentHTML('afterbegin', art);
    section.id = 'service-group-' + index;
    tab.setAttribute('aria-controls', section.id);
    tab.setAttribute('aria-pressed', String(index === 0));
    section.hidden = index !== 0;
    tab.addEventListener('click', () => {
      if (!section.querySelector('#exam-root')) releaseExamImages();
      sections.forEach((item, i) => {
        item.hidden = i !== index;
        navigation.children[i].setAttribute('aria-pressed', String(i === index));
      });
    });
    if(section.querySelector('#exam-root'))tab.addEventListener('click',()=>globalThis.TaqareeriExams(get('exam-root'),school,openDataCheck));
    navigation.append(tab);
  });
  const header = shadow.querySelector('thead tr');
  const body = shadow.querySelector('tbody');
  const status = get('status');
  const dateField = get('date');
  const counts = get('counts');
  const dayButtons = shadow.querySelector('.days');
  let controller = null;
  let current = null;

  const { shiftDate } = school;

  function button(text, action) {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = text;
    node.addEventListener('click', action);
    return node;
  }

  function selectDate(date) {
    dateField.value = date;
    showDays();
    if (dialog.open && school.weekday(date) < school.weekdays.length) load();
  }

  function showDays() {
    const date = dateField.value || school.localDate();
    const first = shiftDate(date, -school.weekday(date));
    const buttons = [button('الأسبوع السابق', () => selectDate(shiftDate(date, -7)))];
    school.weekdays.forEach((label, index) => {
      const value = shiftDate(first, index);
      const day = button(label, () => selectDate(value));
      day.setAttribute('aria-pressed', String(value === date));
      buttons.push(day);
    });
    buttons.push(button('الأسبوع التالي', () => selectDate(shiftDate(date, 7))));
    dayButtons.replaceChildren(...buttons);
  }

  function showHeader(size = 7) {
    const [number, name] = header.cells;
    header.replaceChildren(number, name);
    for (const period of school.ordinals.slice(0, size)) {
      const column = document.createElement('th');
      column.scope = 'col';
      column.textContent = `الحصة ${period}`;
      header.append(column);
    }
  }

  function rowNote(row) {
    if (row.coveredAbsence) return 'معلم غائب هذا اليوم';
    if (row.scheduleMissing) return noSchedule;
    return row.error || (row.periods.some((lesson, index) => lesson && !school.breakPeriod(row, index)) ? '' : noSchedule);
  }

  function drawRow(node, row, size) {
    const number = document.createElement('td');
    number.className = 'row-number';
    number.textContent = node.sectionRowIndex + 1;
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = row.name;
    node.replaceChildren(number, name);
    const note = rowNote(row);
    if (note) {
      const message = node.insertCell();
      message.colSpan = size;
      message.textContent = note;
      if (!row.error || row.scheduleMissing) message.className = 'no-schedule';
      return;
    }
    for (let index = 0; index < size; index += 1) {
      const cell = node.insertCell();
      const lesson = row.periods[index];
      if (school.breakPeriod(row, index)) {
        cell.textContent = 'فسحة';
        continue;
      }
      if (!lesson) {
        cell.textContent = '—';
        continue;
      }
      if (lesson.subject === 'نشاط') {
        const marker = document.createElement('span');
        marker.className = 'activity-marker';
        marker.textContent = 'نشاط';
        cell.append(marker);
        if (lesson.classroom) {
          const classroom = document.createElement('small');
          classroom.textContent = lesson.classroom;
          cell.append(classroom);
        }
        continue;
      }
      if (lesson.state === 'sync' || lesson.state === 'async') {
        cell.className = `lesson-type ${lesson.state}`;
        cell.textContent = lesson.classroom || captions.prepared;
        cell.setAttribute('aria-label', [lesson.classroom, captions[lesson.state]].filter(Boolean).join('، '));
        continue;
      }
      const badge = document.createElement('span');
      badge.className = `badge ${lesson.state}`;
      badge.textContent = captions[lesson.state];
      cell.append(badge);
      if (lesson.classroom) {
        const classroom = document.createElement('small');
        classroom.textContent = lesson.classroom;
        cell.append(classroom);
      }
    }
  }

  async function checkDailyAbsences(report, signal, indices = report.rows.keys(), lookup) {
    const queue = [...indices].filter(i => rowNote(report.rows[i]) === noSchedule);
    if (!report.scope || !queue.length) return;
    status.textContent = 'جارٍ التحقق من سجل الانتظار…';
    const verify = () => {
      signal.throwIfAborted();
      if (report.scope !== school.selectedSchoolId()) throw Error('تغيّرت المدرسة. أعد جلب التقرير.');
    };
    async function worker() {
      while (queue.length) {
        const i = queue.shift();
        verify();
        let covered;
        try {
          covered = lookup ? (await lookup(report.teachers[i], [report.date])).has(report.date) : await globalThis.TaqareeriCover.hasWaitingCover(report.scope, report.teachers[i], report.date, signal, verify);
        } catch {
          verify();
          continue;
        }
        verify();
        if (covered) updateRow(report, { ...report.rows[i], coveredAbsence: true, error: '', dateUnconfirmed: false }, i);
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
  }

  function drawCounts(rows, target = counts) {
    const totals = { async: 0, sync: 0, prepared: 0, unprepared: 0 };
    let empty = 0;
    for (const row of rows) {
      if (!row) continue;
      if (rowNote(row) === noSchedule) {
        empty += 1;
        continue;
      }
      if (row.error) continue;
      let hasPrepared = false;
      let hasUnprepared = false;
      for (const [index, lesson] of row.periods.entries()) {
        if (!lesson || school.breakPeriod(row, index)) continue;
        if (lesson.state === 'unprepared') {
          hasUnprepared = true;
        } else {
          hasPrepared = true;
          if (lesson.state === 'sync' || lesson.state === 'async') totals[lesson.state] += 1;
        }
      }
      if (hasPrepared) totals.prepared += 1;
      if (hasUnprepared) totals.unprepared += 1;
    }
    target.replaceChildren();
    for (const [state, caption] of Object.entries(countCaptions)) {
      const badge = document.createElement('span');
      badge.className = `badge ${state}`;
      badge.textContent = `${caption}: ${totals[state]}`;
      target.append(badge);
    }
    const badge = document.createElement('span');
    badge.className = 'badge no-schedule';
    badge.textContent = `معلمون بلا جدول: ${empty}`;
    target.append(badge);
    const absent = rows.filter(row => row?.coveredAbsence).length;
    if (absent) {
      const label = badge.cloneNode(false);
      label.textContent = `معلمون غائبون: ${absent}`;
      target.append(label);
    }
    target.hidden = false;
  }

  function updateRow(report, row, index) {
    row = { ...row, periods: row.periods.map(lesson => {
      const subject = (lesson?.subject || lesson?.calendarSubject || '').trim();
      return /^(?:\(نشاط\)|نشاط|النشاط|حصة النشاط|نشاط طلابي)$/.test(subject)
        ? { ...lesson, subject: 'نشاط', state: 'prepared' }
        : lesson;
    }) };
    report.rows[index] = row;
    if ((row.periodCount >= 8 || row.periods[7]) && report.size < 8) {
      report.size = 8;
      showHeader(report.size);
      [...body.rows].forEach((node, rowIndex) => drawRow(node, report.rows[rowIndex]
        ?? { name: report.teachers[rowIndex].name, error: 'بانتظار الجدول…' }, report.size));
    } else {
      drawRow(body.rows[index], row, report.size);
    }
    drawCounts(report.rows);
  }

  function setExports(enabled) {
    const hasSelection = current && current.excluded.size < current.rows.length;
    for (const id of ['export', 'pdf', 'pdf-unprepared']) get(id).disabled = !enabled || !hasSelection;
  }

  function selectedRows(report) {
    return report.rows.filter((_, index) => !report.excluded.has(index));
  }

  function syncSelection(report) {
    const total = report.rows.length;
    const selected = total - report.excluded.size;
    const all = get('daily-select-all');
    all.checked = selected > 0 && selected === total;
    all.indeterminate = selected > 0 && selected < total;
    get('daily-selected-count').textContent = `المحدّدون للتقرير: ${selected} من ${total}`;
    setExports(report.rows.some(row => !row.error));
  }

  function showSelection(report) {
    for (const [index, row] of [...body.rows].entries()) {
      const name = row.cells[1];
      const label = document.createElement('label');
      label.className = 'daily-teacher-choice';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = !report.excluded.has(index);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) report.excluded.delete(index);
        else report.excluded.add(index);
        syncSelection(report);
      });
      label.append(checkbox, report.rows[index].name);
      name.replaceChildren(label);
    }
    get('daily-select-all').disabled = false;
    get('daily-selection').hidden = !report.rows.length;
    syncSelection(report);
  }

  function summarizeDaily(report, cancelled = false) {
    const { rows, date, rosterStatus, incomplete } = report;
    const successful = rows.filter(row => !row.error).length;
    const seconds = (report.elapsedMs / 1000).toFixed(1);
    report.result = `تمت قراءة ${successful} من ${rows.length} جدولًا في ${seconds} ثانية · ${date}${incomplete ? ' · قائمة المعلمين قد تكون ناقصة' : ''}`;
    const reportStatus = rows.every(row => row.dateUnconfirmed)
      ? `تعذّر تأكيد تاريخ ${date} في جداول مدرستي · 0 من ${rows.length} جدولًا`
      : report.result;
    status.textContent = `${reportStatus} · ${rosterStatus}${cancelled ? ' · أوقفت إعادة المحاولة' : ''}`;
    get('retry-missing').hidden = successful === rows.length;
    showSelection(report);
  }

  async function load({ refreshRoster = false } = {}) {
    controller?.abort();
    const active = new AbortController();
    controller = active;
    const { signal } = active;
    const date = dateField.value;
    setExports(false);
    get('retry-missing').hidden = true;
    get('cancel').hidden = true;
    get('table').hidden = true;
    get('daily-selection').hidden = true;
    counts.hidden = true;
    body.replaceChildren();
    current = null;
    if (!date || school.weekday(date) >= school.weekdays.length) {
      status.textContent = 'اختر يومًا دراسيًا من الأحد إلى الخميس.';
      return;
    }
    const start = performance.now();
    status.textContent = 'جاري قراءة قائمة المعلمين من مدرستي…';
    get('cancel').hidden = false;
    try {
      const roster = await school.loadTeachers(signal, { refresh: refreshRoster });
      signal.throwIfAborted();
      const rosterStatus = roster.cached ? 'قائمة المعلمين من الجلب السابق'
        : `جلب قائمة المعلمين في ${((performance.now() - start) / 1000).toFixed(2)} ثانية`;
      const report = { date, scope: school.selectedSchoolId(), teachers: roster.teachers, rows: Array(roster.teachers.length), size: 7, excluded: new Set(),
        rosterStatus, incomplete: roster.incomplete, elapsedMs: 0 };
      const { rows } = report;
      let done = 0;
      let retryTotal = 0;
      let retried = 0;
      showHeader(report.size);
      for (const teacher of roster.teachers) {
        const row = body.insertRow();
        drawRow(row, { name: teacher.name, error: 'بانتظار الجدول…' }, report.size);
      }
      get('table').hidden = false;
      status.textContent = `${rosterStatus} · جاري قراءة جداول ${roster.teachers.length} معلّم…`;
      const lookupAbsences = globalThis.TaqareeriCover?.absenceLookup?.(school, report.scope, signal);
      await school.readDay(roster.teachers, date, signal, (row, index) => {
        if (signal.aborted) return;
        if (rows[index]) retried += 1;
        else done += 1;
        updateRow(report, row, index);
        status.textContent = retryTotal
          ? `استكمال قراءة الجداول: ${retried} من ${retryTotal}…`
          : `معالجة الجداول ${done} من ${rows.length}…`;
      }, total => {
        retryTotal = total;
        status.textContent = `جاري إعادة المحاولة لـ ${total} جدولًا…`;
      }, { verifyPeriodCount: true, lookupAbsences });
      await checkDailyAbsences(report, signal, rows.keys(), lookupAbsences);
      report.elapsedMs = performance.now() - start;
      const names = new Set(report.rows.map(row => row?.schoolName).filter(Boolean));
      get('daily-school').value = roster.schoolName || (names.size === 1 ? [...names][0] : '');
      get('daily-print-options').hidden = false;
      current = report;
      summarizeDaily(report);
    } catch (error) {
      if (!signal.aborted) status.textContent = globalThis.TaqareeriAlertText(error.message) || 'تعذّر تحميل التقرير.';
    } finally {
      if (controller === active) {
        controller = null;
        get('cancel').hidden = true;
      }
    }
  }

  async function retryMissing() {
    if (!current || controller) return;
    const report = current;
    const missing = report.rows.flatMap((row, index) => row.error ? [index] : []);
    if (!missing.length) return;

    const active = new AbortController();
    controller = active;
    const started = performance.now();
    let done = 0;
    let failure = '';
    get('retry-missing').hidden = true;
    get('cancel').hidden = false;
    setExports(false);
    get('daily-select-all').disabled = true;
    for (const checkbox of body.querySelectorAll('.daily-teacher-choice input')) checkbox.disabled = true;
    status.textContent = `استكمال قراءة ${missing.length} جدولًا…`;
    try {
      await school.retryDay(missing.map(index => report.teachers[index]), report.date, active.signal, (row, index) => {
        updateRow(report, row, missing[index]);
        status.textContent = `استكمال قراءة الجداول: ${++done} من ${missing.length}…`;
      });
      await checkDailyAbsences(report, active.signal, missing);
    } catch (error) {
      if (!active.signal.aborted) failure = globalThis.TaqareeriAlertText(error.message) || 'تعذّرت إعادة جلب بعض الجداول.';
    } finally {
      if (controller === active) {
        controller = null;
        get('cancel').hidden = true;
        report.elapsedMs += performance.now() - started;
        summarizeDaily(report, active.signal.aborted);
        if (failure) status.textContent += ` · ${failure}`;
      }
    }
  }

  function download() {
    if (!current) return;
    const { size, date, incomplete } = current;
    const rows = selectedRows(current);
    const lines = [
      ['التاريخ', 'م', 'المعلّم', ...school.ordinals.slice(0, size), 'حالة القراءة', 'حالة قائمة المعلمين'],
      ...rows.map((row, rowIndex) => [date, rowIndex + 1, row.name, ...Array.from({ length: size }, (_, index) => {
        const lesson = row.periods[index];
        if (school.breakPeriod(row, index)) return 'فسحة';
        const state = lesson?.state === 'sync' || lesson?.state === 'async' ? 'prepared' : lesson?.state;
        return state ? [captions[state], lesson.classroom].filter(Boolean).join(' - ') : '';
      }), rowNote(row) || 'تمت القراءة', incomplete ? 'قد تكون ناقصة' : '']),
    ];
    const [headings, ...records] = lines;
    try {
      globalThis.TaqareeriReportWorkbook.download(`تحضير المعلمين - ${date}`,
        [{ label: 'التحضير اليومي', rows: records }], headings, undefined, 'C');
    } catch (error) { status.textContent = globalThis.TaqareeriAlertText(error.message); }
  }

  function pdfContent() {
    const table = get('table').querySelector('table');
    const filteredTable = table.cloneNode(true);
    const filteredBody = filteredTable.tBodies[0];
    filteredBody.replaceChildren();
    const rows = selectedRows(current);
    const totals = counts.cloneNode(false);
    const result = current.excluded.size
      ? `المعلّمون المحدّدون: ${rows.length} · ${current.date}`
      : current.result;
    if (!get('pdf-unprepared').checked) {
      for (const row of rows) drawRow(filteredBody.insertRow(), row, current.size);
      drawCounts(rows, totals);
      return { table: filteredTable, totals, result };
    }
    let teacherCount = 0;
    let lessonCount = 0;
    for (const row of rows) {
      const periods = row.periods.map((lesson, index) => lesson?.state === 'unprepared' && !school.breakPeriod(row, index) ? lesson : null);
      const unprepared = periods.filter(Boolean).length;
      if (!unprepared) continue;
      drawRow(filteredBody.insertRow(), { ...row, periods }, current.size);
      teacherCount += 1;
      lessonCount += unprepared;
    }
    if (!teacherCount) {
      const message = filteredBody.insertRow().insertCell();
      message.colSpan = current.size + 2;
      message.textContent = 'لا توجد حصص غير محضّرة في الجداول التي تمت قراءتها لهذا اليوم.';
    }

    const summary = document.createElement('span');
    summary.textContent = `المعلمون: ${teacherCount} · الحصص غير المحضّرة: ${lessonCount}`;
    totals.append(summary);
    return { table: filteredTable, totals, result: `الحصص غير المحضّرة فقط · ${result}` };
  }

  function cancel() {
    if (!controller) return;
    controller.abort();
    get('cancel').hidden = true;
    status.textContent = 'تم إيقاف الجلب.';
  }

  const today = school.localDate();
  dateField.value = shiftDate(today, Math.min(0, 4 - school.weekday(today)));
  showDays();
  let openComprehensive;
  const openDataCheck = globalThis.TaqareeriDataCheck(shadow, school);
  const openSchoolService = globalThis.TaqareeriSchoolServices(shadow, school, openDataCheck.listLoginStudents,
    openDataCheck.studentReportEvidence);
  const openWeekly = globalThis.TaqareeriWeekly(shadow, school, null, openDataCheck.listSubjectClasses);
  const openSchedules = globalThis.TaqareeriSchedules(shadow, school, openDataCheck.listSubjectClasses);
  let openSchoolTimetable;
  const openClassSchedules = globalThis.TaqareeriSchedules(
    shadow, school, openDataCheck.listSubjectClasses, openDataCheck.listPlanClasses,
  );
  const scheduleMenu = get('schedule-menu');
  const openScheduleMenu = () => scheduleMenu.showModal();
  let openPlacement;
  let extensionContextLost = false;
  async function checkRelease() {
    if (extensionContextLost) return;
    let release;
    try {
      release = await chrome.runtime.sendMessage({ type: 'taqareeri:check-release' });
    } catch (error) {
      if (/extension context invalidated/i.test(error?.message ?? '')) {
        extensionContextLost = true;
        get('release-status').textContent = 'أعد تحميل صفحة مدرستي لتشغيل الإضافة من جديد.';
        get('release-download').hidden = true;
        get('release-reload').hidden = false;
        get('update-indicator').hidden = true;
        get('launch').removeAttribute('aria-label');
        get('release-update').hidden = false;
      }
    }
    if (extensionContextLost) return;
    if (!release?.url) {
      get('release-update').hidden = true;
      get('update-indicator').hidden = true;
      get('launch').removeAttribute('aria-label');
      return;
    }
    get('release-status').textContent = `تحديث متاح · ${release.version}`;
    get('release-download').href = release.url;
    get('release-update').hidden = false;
    get('update-indicator').hidden = false;
    get('launch').setAttribute('aria-label', 'خدمات تقاريري، تحديث متاح');
  }

  void checkRelease();
  function openServices() {
    const warning = get('services-access-warning');
    let schoolSelected = false;
    try { schoolSelected = Boolean(school.selectedSchoolId()); }
    catch { /* The current page does not identify one selected school. */ }
    warning.textContent = schoolSelected ? '' : school.schoolAccessMessage;
    warning.hidden = schoolSelected;
    services.showModal();
    void checkRelease();
  }

  function showService(open, parent = services, backTo = openServices) {
    parent.close();
    open();
    const panel = shadow.querySelector('dialog[open]:not(#services)');
    const header = panel?.querySelector(':scope > header');
    const close = header?.querySelector(':scope > button');
    if (!close || header.querySelector('.service-header-actions')) return;

    const back = button('رجوع للقائمة', () => {
      close.click();
      if (!panel.open) backTo();
    });
    back.disabled = close.disabled;
    new MutationObserver(() => { back.disabled = close.disabled; })
      .observe(close, { attributes: true, attributeFilter: ['disabled'] });
    const actions = document.createElement('div');
    actions.className = 'service-header-actions';
    header.classList.add('service-header');
    close.before(actions);
    actions.append(back, close);
  }

  get('launch').addEventListener('click', openServices);
  get('release-reload').addEventListener('click', () => location.reload());
  get('services-close').addEventListener('click', () => services.close());
  get('service-daily').addEventListener('click', () => showService(() => {
    dialog.showModal();
    if (!current && !controller) load();
  }));
  for (const mode of ['teachers', 'weeks']) {
    let openComparison;
    get('service-compare-' + mode).addEventListener('click', () => {
      openComparison ??= globalThis.TaqareeriComparison(shadow, school, mode);
      showService(openComparison);
    });
  }
  get('service-weekly').addEventListener('click', () => showService(openWeekly));
  get('service-comprehensive').addEventListener('click', () => {
    openComprehensive ??= globalThis.TaqareeriWeekly(shadow, school, globalThis.TaqareeriComprehensive(shadow), openDataCheck.listSubjectClasses);
    showService(openComprehensive);
  });
  let openPlans;
  get('service-weekly-plans').addEventListener('click', () => {
    openPlans ??= globalThis.TaqareeriWeekly(shadow, school, globalThis.TaqareeriWeeklyPlans(shadow, openDataCheck.listPlanClasses),
      openDataCheck.listSubjectClasses);
    showService(openPlans);
  });
  get('service-schedules').addEventListener('click', () => showService(openScheduleMenu));
  const presenceMenu=get('presence-menu');
  const showPresence=()=>presenceMenu.showModal();
  presenceMenu.querySelector('button').onclick=()=>presenceMenu.close();
  get('service-presence').onclick=()=>showService(showPresence);
  for(const mode of ['attendance','editRoll','editStudentRoll','copyRoll','byStudent','byClass','coverTeacher','coverReport']){
    get('service-'+mode).onclick=()=>showService(()=>mode==='attendance'?openSchoolService(mode):
      globalThis.TaqareeriPresence(getAdminTools(),school,mode),presenceMenu,showPresence);
  }
  for (const key of ['teacher-login', 'sheets', 'engagement', 'school-daily']) {
    get('service-' + key).addEventListener('click', () => showService(() => openSchoolService(key)));
  }
  get('schedule-menu-close').addEventListener('click', () => scheduleMenu.close());
  get('service-teacher-schedules').addEventListener('click', () => showService(openSchedules, scheduleMenu, openScheduleMenu));
  get('service-class-schedules').addEventListener('click', () => showService(openClassSchedules, scheduleMenu, openScheduleMenu));
  get('service-school-timetable').addEventListener('click', () => showService(() => {
    openSchoolTimetable ??= globalThis.TaqareeriSchoolTimetable(shadow, school, openDataCheck.listSubjectClasses);
    openSchoolTimetable();
  }, scheduleMenu, openScheduleMenu));
  get('service-data-check').addEventListener('click', () => showService(openDataCheck));
  get('service-forms').addEventListener('click', () => showService(() => {
    const panel = document.createElement('dialog');
    panel.innerHTML = '<header><h1>النماذج</h1><button type="button">إغلاق</button></header>';
    const frame = document.createElement('iframe');
    frame.title = 'النماذج المدرسية';
    panel.className = 'school-forms-dialog';
    frame.style.cssText = 'display:block;width:100%;height:100%;min-height:0;border:0';
    frame.src = chrome.runtime.getURL('forms/index.html');
    const scope = school.selectedSchoolId();
    function schoolField(selector, label) {
      const values = new Set();
      for (const node of document.querySelectorAll(selector + ', dt, label, th, .control-label')) {
        const owner = node.closest('[data-school-id],[data-schoolid]');
        if (owner && (owner.dataset.schoolId || owner.dataset.schoolid) !== scope) continue;
        const text = node.textContent.trim();
        const match = text.match(label);
        if (!match && !node.matches(selector)) continue;
        const value = String(node.value || node.dataset.principalName || node.dataset.schoolManagerName || node.dataset.educationDepartmentName || node.dataset.educationDepartment ||
          (match ? match[1] || node.control?.value || node.nextElementSibling?.textContent : text) || '').trim();
        if (value && value.length < 150 && !/^[.ـ…\s-]+$/.test(value)) values.add(value);
      }
      return values.size === 1 ? [...values][0] : '';
    }
    function schoolProfile() {
      return {
        scope, name:school.currentSchoolName(scope || undefined),
        principal:schoolField('[data-principal-name],#PrincipalName,#SchoolManagerName,#SchoolPrincipalName,[name="SchoolManagerName"],[data-school-manager-name],[name="PrincipalName"],.principal-name', /^(?:اسم\s+)?(?:مدير|قائد)ة?\s+المدرسة\s*(?:[:：]\s*(.*))?$/),
        dept:schoolField('[data-education-department],#EducationDepartment,#EducationDepartmentName,[name="EducationDepartmentName"],[data-education-department-name],[name="EducationDepartment"],.education-department', /^(?:الإدارة التعليمية|إدارة التعليم|الإدارة العامة للتعليم)\s*(?:[:：]\s*(.*))?$/)
      };
    }
    const channel = new MessageChannel();
    const signal = new AbortController();
    channel.port1.onmessage = async ({data}) => {
      if (!['students','teachers'].includes(data)) return;
      try {
        if (!scope || school.selectedSchoolId() !== scope) throw Error();
        const students = data === 'students';
        const result = students ? await openDataCheck.listLoginStudents(signal.signal, scope, { temporary: true })
          : await school.loadTeachers(signal.signal, { temporary: true });
        if (school.selectedSchoolId() !== scope) throw Error();
        const rows = (students ? result.records : result.teachers).map(r =>
          [r.name, students && r.classroom].filter(Boolean).join('، '));
        const profile = schoolProfile();
        channel.port1.postMessage({...profile, type:data, rows, incomplete:!!result.incomplete, name:result.schoolName || profile.name});
      } catch { channel.port1.postMessage({type:data, rows:[]}); }
    };
    frame.addEventListener('load', () => {
      frame.contentWindow.postMessage(schoolProfile(), 
        'chrome-extension://' + chrome.runtime.id, [channel.port2]);
    }, {once:true});
    panel.querySelector('button').onclick = () => {
      panel.close();
    };
    panel.oncancel = e => { e.preventDefault(); panel.querySelector('header button:last-child').click(); };
    panel.onclose = () => { signal.abort(); channel.port1.close(); panel.remove(); };
    panel.append(frame);
    shadow.append(panel);
    panel.showModal();
  }));
  let adminTools, teacherInsights, classroomVisits, scheduleTools;
  const getAdminTools = () => adminTools ??= globalThis.TaqareeriAdminTools(shadow, school);
  for(const key of Object.keys(globalThis.TaqareeriInsights.titles)){
    get('service-'+key).addEventListener('click',()=>showService(()=>globalThis.TaqareeriInsights.open(key,getAdminTools(),school,openDataCheck,openSchoolService)));
  }
  for (const key of ['cumulative', 'performance']) {
    get('service-' + key).addEventListener('click', () => showService(() => {
      teacherInsights ??= globalThis.TaqareeriTeacherInsights(getAdminTools(), school);
      teacherInsights(key);
    }));
  }
  get('service-classroom-visits').addEventListener('click', () => showService(() => {
    classroomVisits ??= globalThis.TaqareeriClassroomVisits(getAdminTools(), school);
    classroomVisits();
  }));
  for (const key of ['builder', 'assignments', 'conflicts']) {
    get('service-' + key).addEventListener('click', () => showService(() => {
      scheduleTools ??= globalThis.TaqareeriScheduleTools(getAdminTools(), school, openDataCheck);
      scheduleTools(key);
    }, scheduleMenu, openScheduleMenu));
  }
  let openStudentLogin;
  get('service-student-login').addEventListener('click', () => {
    openStudentLogin ??= globalThis.TaqareeriStudentLogin(shadow, school, openDataCheck.listLoginStudents);
    showService(openStudentLogin);
  });
  function openPlacementPanel(direct = false) {
    openPlacement ??= globalThis.TaqareeriStudentPlacement(shadow, openDataCheck.listPlacementClasses, school.selectedSchoolId, school.currentSchoolName);
    showService(() => { void openPlacement(direct); });
  }
  get('service-student-placement').addEventListener('click', () => openPlacementPanel());
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || sender.tab) return;
    if (message?.type === 'taqareeri:noor:probe-madrasati') {
      respond({ school: Boolean(school.selectedSchoolId()) });
      return;
    }
    if (message?.type !== 'taqareeri:noor:show-placement') return;
    if (!school.selectedSchoolId()) { respond({ ok: false }); return; }
    openPlacementPanel(true);
    respond({ ok: true });
  });
  get('load').addEventListener('click', () => load({ refreshRoster: true }));
  get('retry-missing').addEventListener('click', retryMissing);
  get('close').addEventListener('click', () => dialog.close());
  get('cancel').addEventListener('click', cancel);
  get('daily-select-all').addEventListener('change', event => {
    if (!current || controller) return;
    const checked = event.target.checked;
    current.excluded.clear();
    for (const [index, checkbox] of [...body.querySelectorAll('.daily-teacher-choice input')].entries()) {
      checkbox.checked = checked;
      if (!checked) current.excluded.add(index);
    }
    syncSelection(current);
  });
  get('pdf').addEventListener('click', () => {
    if (!current) return;
    const { table, totals, result } = pdfContent();
    const portrait = get('daily-direction').value === 'portrait';
    const name = get('daily-name-enabled').checked ? get('daily-school').value.trim() : '';
    const logo = get('daily-logo').checked;
    const styles = `@page { size: A4 ${portrait ? 'portrait' : 'landscape'}; margin: 11mm; }
      .daily-brand { text-align:center; font-size:12pt; font-weight:700; margin-bottom:6pt; break-after:avoid }
      .daily-brand img { display:block; width:26mm; height:auto; margin:0 auto 3pt }
      ${portrait ? 'table :is(th,td) { padding:3pt 2pt; font-size:8pt }' : ''}`;
    const prepare = logo || name ? async copy => {
      const doc = copy.ownerDocument;
      const brand = doc.createElement('div');
      brand.className = 'daily-brand';
      brand.textContent = name;
      doc.querySelector('h1').before(brand);
      if (logo) {
        const image = doc.createElement('img');
        image.alt = 'شعار وزارة التعليم';
        image.src = chrome.runtime.getURL('icons/ministry-of-education.png');
        brand.prepend(image);
        await image.decode().catch(() => image.remove());
      }
    } : undefined;
    if (!globalThis.TaqareeriPrint(table, totals, current.date, result, undefined, styles, prepare)) {
      status.textContent = 'اسمح بفتح نافذة التقرير في كروم، ثم اضغط تقرير PDF مرة أخرى.';
    }
  });
  get('export').addEventListener('click', download);
  dialog.addEventListener('close', cancel);
  dateField.addEventListener('change', () => {
    showDays();
    load();
  });
})();
