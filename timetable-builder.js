globalThis.TaqareeriTimetableBuilder = (ui, school, dataCheck) => {
  const E = globalThis.TaqareeriTimetableEngine;
  const printer = globalThis.TaqareeriTimetablePrint(school);
  const platform = globalThis.TaqareeriTimetablePlatform(school, dataCheck);
  const panel = ui.panel('بناء الجدول المدرسي');
  panel.dialog.classList.add('tt-builder');
  panel.controls.remove(); panel.results.remove();
  const progress = panel.body.querySelector('progress');
  const el = ui.element;
  const progressLabel=el('output','',{hidden:'','aria-live':'polite',class:'tt-progress-label'});progress.after(progressLabel);
  const progressFacts=el('div',null,{hidden:'',class:'tt-progress-facts','aria-live':'polite'});progressLabel.after(progressFacts);
  const layout = el('div', null, { class: 'tt-layout' });
  const nav = el('nav', null, { 'aria-label': 'أقسام بناء الجدول' });
  const main = el('div', null, { class: 'tt-main' });
  const stop = ui.button('إيقاف العملية', () => active?.abort()); stop.hidden = true;
  panel.body.append(stop, layout); layout.append(nav, main);
  let state, scope, active, page = 'settings', selected = '', teacherFilter = '', prepared;
  let publishEnabled = false, history = [], assignmentFocus = '';
  const steps = [['settings','إعدادات الجدول'],['assignments','المعلمون والإسنادات'],['generate','إنشاء الجدول'],['editor','تعديل الحصص'],['duties','حصص الانتظار'],['review','المراجعة والتنبيهات'],['printing','الطباعة والتصدير'],['backup','الحفظ والنسخ الاحتياطي'],['publish','نقل الجدول للمنصة']];
  const css = new CSSStyleSheet();
  css.replaceSync(`
    .tt-builder {width:min(1360px,calc(100vw - 30px));}
    .tt-builder .body {padding:16px;}
    .tt-builder .tt-layout {display:grid;grid-template-columns:190px minmax(0,1fr);gap:18px;min-height:60vh;}
    .tt-builder nav {display:flex;flex-direction:column;gap:7px;border-inline-end:1px solid #d4e2dd;padding-inline-end:14px;}
    .tt-builder nav button {text-align:start;padding:10px;border:0;background:#edf4f1;border-radius:9px;}
    .tt-builder nav button[aria-current=page] {background:#146e63;color:white;}
    .tt-builder .tt-main {overflow:auto;max-height:67vh;padding:4px 6px;min-width:0;}
    .tt-builder h2 {font-size:20px;margin:0 0 12px;}
    .tt-builder .tt-form {display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-block:14px;}
    .tt-builder .tt-form label {display:grid;gap:6px;}
    .tt-builder .tt-form label[hidden] {display:none;}
    .tt-builder .tt-off-days {display:flex;gap:12px;flex-wrap:wrap;margin-block:12px;}
    .tt-builder .tt-off-days label {display:flex;gap:5px;align-items:center;}
    .tt-builder .tt-board td.tt-off-day {background:#edf0f3;color:#65727d;}
    .tt-builder .tt-board td.tt-off-day[data-drop=error] {background:#f8dcd8;}
    .tt-builder .tt-actions {display:flex;gap:8px;flex-wrap:wrap;margin-block:12px;align-items:center;}
    .tt-builder .tt-card {background:white;border:1px solid #d2e0db;border-radius:12px;padding:14px;margin-block:10px;}
    .tt-builder details summary {cursor:pointer;font-weight:650;}
    .tt-builder table {width:100%;border-collapse:collapse;font-size:13px;}
    .tt-builder :is(th,td) {padding:6px;border:1px solid #d3e0db;text-align:center;}
    .tt-builder .tt-board {table-layout:fixed;min-width:850px;}
    .tt-builder .tt-board th:first-child {width:165px;}
    .tt-builder .tt-board td {vertical-align:top;height:72px;}
    .tt-builder .tt-week-scroll {overflow-x:auto;border:1px solid #c9dcd5;border-radius:12px;margin-block:18px;background:#fff;}
    .tt-builder .tt-week-scroll[hidden] {display:none;}
    .tt-builder .tt-swap-label {display:block;margin-top:4px;font-size:11px;font-weight:600;}
    .tt-builder .tt-move-hint {position:sticky;top:0;z-index:3;height:94px;overflow:auto;background:#f7faf8;box-sizing:border-box;}
    .tt-builder .tt-move-hint[hidden] {display:none;}
    .tt-builder .tt-move-hint .tt-card {margin:0;min-height:100%;box-sizing:border-box;}
    .tt-builder .tt-week {margin:0;}
    .tt-builder .tt-week caption {text-align:start;padding:12px 14px;font-size:16px;font-weight:700;background:#e1f0ea;color:#174f45;}
    .tt-builder .tt-week th:first-child {width:90px;}
    .tt-builder .tt-week .tt-lesson span {display:block;}
    .tt-builder .tt-week .tt-lesson span + span {margin-top:4px;color:#45675e;font-weight:400;}
    .tt-builder .tt-lesson {display:block;width:100%;padding:7px;text-align:center;font-size:12px;background:#e6f2ed;border:1px solid #abcfc2;border-radius:7px;cursor:grab;}
    .tt-builder .tt-duty {background:#e9edf9;border-color:#b7c2e2;}
    .tt-builder .tt-board td[data-drop=ok], .tt-builder .tt-board td[data-drop=ok] .tt-lesson {background:#d8f1dd;color:#16562a;border-color:#83bb91;}
    .tt-builder .tt-board td[data-drop=error], .tt-builder .tt-board td[data-drop=error] .tt-lesson {background:#f8dcd8;color:#8b241c;border-color:#d3918a;}
    .tt-builder .tt-selected {outline:3px solid #13776b;}
    .tt-builder .tt-warning {color:#805b0b;background:#fff5d7;}
    .tt-builder .tt-error {color:#9b251c;background:#fde7e3;}
    .tt-builder .tt-note {font-size:13px;line-height:1.7;color:#45615c;}
    .tt-builder [role=alertdialog] {border:2px solid #be8f25;padding:16px;border-radius:10px;margin:12px 0;background:#fff9e8;}
    .tt-builder .tt-preview section {margin-block:18px;}
    .tt-builder .tt-progress-label {display:block;margin:4px 0 10px;font-weight:700;color:#146e63;}
    .tt-builder .tt-progress-label[hidden] {display:none;}
    .tt-builder progress {height:14px;}
    .tt-builder .tt-progress-facts {display:flex;gap:8px;flex-wrap:wrap;margin-block:8px;}
    .tt-builder .tt-progress-facts[hidden] {display:none;}
    .tt-builder .tt-progress-facts span {padding:7px 10px;border-radius:7px;background:#e5f2ee;color:#194c42;}
    .tt-builder .tt-review-stats {display:flex;gap:8px;flex-wrap:wrap;margin-block:12px;}
    .tt-builder .tt-review-stats span {padding:8px 12px;border:1px solid #d7e4df;border-radius:9px;background:white;font-weight:600;}
    .tt-builder .tt-review-list {border:1px solid #d7e4df;border-radius:10px;overflow:auto;background:white;margin-block:12px;}
    .tt-builder .tt-review-list td {padding:8px 10px;white-space:pre-line;text-align:start;vertical-align:top;}
    .tt-builder .tt-review-list tr:nth-child(even) {background:#f5f9f7;}
    .tt-builder .tt-review-details,.tt-builder .tt-blocks {border:1px solid #d7e4df;border-radius:9px;padding:10px 12px;margin-block:12px;}
    .tt-builder .tt-blocks th {font-size:12px;}
    .tt-builder .tt-general-print-options {display:flex;align-items:center;gap:18px;flex-wrap:wrap;border:1px solid #cadfd6;border-radius:12px;padding:14px 16px;margin-block:14px;background:white;}
    .tt-builder .tt-general-print-options[hidden] {display:none;}
    .tt-builder .tt-general-print-options legend {color:#176456;font-weight:700;padding-inline:7px;}
    .tt-builder .tt-general-print-options label {display:flex;align-items:center;gap:8px;}
    .tt-builder .tt-general-print-options label:last-child {padding:9px 12px;border-radius:8px;background:#f0f6f3;}
    .tt-builder .tt-general-print-options input[type=checkbox] {accent-color:#176456;width:17px;height:17px;}
    .tt-builder .tt-swap-preview {position:fixed;top:50%;left:50%;right:auto;bottom:auto;transform:translate(-50%,-50%);margin:0;box-sizing:border-box;width:min(1120px,calc(100vw - 40px));max-width:calc(100vw - 40px);max-height:calc(100vh - 40px);padding:0;border:1px solid #c4d9d1;border-radius:14px;overflow:hidden;color:#173e38;background:#f8fbf9;}
    .tt-builder .tt-swap-preview[open] {display:flex;flex-direction:column;}
    .tt-builder .tt-swap-preview::backdrop {background:#0c292b88;}
    .tt-builder .tt-swap-preview > header {display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;background:#e3f0ea;color:#174b40;}
    .tt-builder .tt-swap-preview h2 {margin:0;font-size:18px;}
    .tt-builder .tt-swap-content {overflow:auto;padding:12px 16px;min-height:0;}
    .tt-builder .tt-swap-preview .tt-week-scroll {margin-block:12px;}
    .tt-builder .tt-swap-preview .tt-board {min-width:660px;}
    .tt-builder .tt-swap-preview .tt-board td {height:44px;padding:5px;vertical-align:middle;}
    .tt-builder .tt-swap-preview .tt-board td span,.tt-builder .tt-swap-preview .tt-board td small {display:block;}
    .tt-builder .tt-swap-preview .tt-board td small {font-size:11px;margin-top:4px;color:#587068;}
    .tt-builder .tt-swap-in {background:#dff3e6;box-shadow:inset 0 0 0 2px #4c9d6a;}
    .tt-builder .tt-swap-out {background:#e9f1fb;box-shadow:inset 0 0 0 2px #7f9fc4;}
    .tt-builder .tt-swap-footer {display:flex;gap:8px;justify-content:flex-end;padding:12px 16px;border-top:1px solid #d5e3dd;background:#fff;flex-shrink:0;}
    .tt-builder .tt-swap-state {padding:8px 12px;border-radius:8px;background:#e5f3ec;margin:0 0 10px;}
    @media(max-width:760px) {.tt-builder .tt-layout {grid-template-columns:1fr;}.tt-builder nav {flex-direction:row;overflow:auto;border:0;padding:0;}.tt-builder nav button {white-space:nowrap;}.tt-builder .tt-main {max-height:57vh;}}
    @media(prefers-reduced-motion:reduce) {.tt-builder .tt-board td {transition:none;}}
  `);
  const root = panel.dialog.getRootNode(); root.adoptedStyleSheets = [...root.adoptedStyleSheets, css];
  function fresh(id) { const today=school.localDate();return { schema:1, schoolId:id, schoolName:school.currentSchoolName?.(id) || '', effectiveDate:school.shiftDate(today,-new Date(today+'T12:00:00').getDay()), days:[...school.weekdays], periods:7, teachers:[], rooms:[], courses:[], lessons:[], transferLog:[] }; }
  const storageKey = () => `taqareeri-timetable-v1:${scope}`;
  function remember() { history.push(structuredClone(state)); if(history.length>25) history.shift(); prepared=null; }
  function message(text, error=false) { panel.status.textContent=text; panel.status.style.color=error?'#a52d22':'#245b50'; }
  async function run(action) {
    if(active) return;
    const operation=active=new AbortController(); stop.hidden=progress.hidden=progressLabel.hidden=false;progressFacts.hidden=true;progressFacts.replaceChildren();progress.max=100;progress.value=0;progressLabel.textContent='0%'; layout.inert=true;
    const update=(text,done,total,detail)=> {if(operation.signal.aborted)return;message(text); if(total>0){progress.max=total;progress.value=done;const percent=Math.max(0,Math.min(100,Math.floor(done/total*100)));progressLabel.textContent=`${percent}% — ${text}`;progress.setAttribute('aria-valuetext',`${percent}%`);}else{progress.removeAttribute('value');progressLabel.textContent=text;}if(detail){progressFacts.hidden=false;progressFacts.replaceChildren(...[`التوزيع الجاري: ${detail.attempt}`,`تحسينات وتبديلات مقبولة: ${detail.swaps}`,`انصراف مبكر متحقق: ${detail.golden} من ${detail.eligible}`,`فرق حصص السابعة: ${detail.seventhGap}`].map(text=>el('span',text)));} };
    try { await action(operation.signal,update); }
    catch(error) { message(operation.signal.aborted?'تم إيقاف العملية.':error.message,true); }
    finally {active=null;stop.hidden=progress.hidden=progressLabel.hidden=true;layout.inert=false;}
  }
  panel.dialog.addEventListener('close',()=>active?.abort());
  function command(text,action,primary=false) { return ui.button(text,async()=>{try{await action();}catch(error){message(error.message,true);}},primary); }
  function field(parent,label,value,type='text') {const wrap=el('label',label),input=el('input',null,{type});input.value=value??'';wrap.append(input);parent.append(wrap);return input;}
  function choice(parent,label,options,value) {const wrap=el('label',label),select=el('select');for(const [id,text] of options)select.append(el('option',text,{value:id}));select.value=String(value??'');wrap.append(select);parent.append(wrap);return select;}
  function note(text,parent=main) {parent.append(el('p',text,{class:'tt-note'}));}
  function actions(parent=main) {const node=el('div',null,{class:'tt-actions'});parent.append(node);return node;}
  function confirmAction(text,action) {const box=el('div',null,{role:'alertdialog','aria-label':text});box.append(el('p',text));const buttons=actions(box);buttons.append(command('تأكيد',async()=>{box.remove();await action();},true),command('إلغاء',()=>box.remove()));main.prepend(box);buttons.firstChild.focus();}
  function previewMove(source,p,day,slot,apply) {
    const previous=panel.dialog.querySelector('.tt-swap-preview');if(previous){previous.close();previous.remove();}
    const modal=el('dialog',null,{class:'tt-swap-preview',dir:'rtl',role:'alertdialog','aria-label':'معاينة تعديل الحصص'}),head=el('header'),content=el('div',null,{class:'tt-swap-content'}),footer=el('footer',null,{class:'tt-swap-footer'});
    const cleanup=()=>{panel.dialog.removeEventListener('close',close);modal.remove();},close=()=>{modal.close();cleanup();};head.append(el('h2',p.target?'معاينة تبديل الحصص':'معاينة نقل الحصة'),command('إلغاء',close));
    const proposedLessons=p.lessons||state.lessons,ids=[...new Set([source.teacherId,p.target?.teacherId].filter(Boolean))];
    const describe=l=>l?(l.kind==='duty'?'انتظار':`${state.courses.find(c=>c.id===l.courseId)?.subject||'—'} · ${state.rooms.find(r=>r.id===l.roomId)?.name||''}`):'فارغة';
    content.append(el('p',`${state.days[source.day]} · الحصة ${source.slot+1} ← ${state.days[day]} · الحصة ${slot+1}`,{class:'tt-swap-state'}));
    note('الخانات الملونة توضح النتيجة بعد التعديل، وتحتها وضعها السابق.',content);
    if(p.errors.length){content.append(el('p',p.errors[0].text,{class:'tt-card tt-error'}));}
    else content.append(el('p','التعديل متاح دون تعارضات.',{class:'tt-note'}));
    for(const id of ids){
      const teacher=state.teachers.find(t=>t.id===id),wrap=el('section',null,{class:'tt-week-scroll'}),table=el('table',null,{class:'tt-board tt-week','aria-label':`معاينة جدول ${teacher?.name||''}`});table.createCaption().textContent=teacher?.name||'';
      const headings=table.createTHead().insertRow();for(const name of ['اليوم',...school.ordinals.slice(0,state.periods)])headings.append(el('th',name,{scope:'col'}));
      const body=table.createTBody();for(let d=0;d<state.days.length;d++){const row=body.insertRow();row.append(el('th',state.days[d],{scope:'row'}));for(let s=0;s<state.periods;s++){
        const before=state.lessons.find(l=>l.teacherId===id&&l.day===d&&l.slot===s),after=proposedLessons.find(l=>l.teacherId===id&&l.day===d&&l.slot===s),cell=row.insertCell();
        const changed=before?.id!==after?.id;cell.append(el('span',after?describe(after):changed?'ستصبح فارغة':E.available(teacher,d)?'—':'مفرغ'));
        if(changed){cell.className=after?'tt-swap-in':'tt-swap-out';cell.append(el('small',`قبل: ${describe(before)}`));cell.setAttribute('aria-label',`${state.days[d]}، الحصة ${s+1}: بعد ${describe(after)}، قبل ${describe(before)}`);}
      }}wrap.append(table);content.append(wrap);
    }
    const baseline=new Set(E.issues(state,state.lessons,new Set(ids)).filter(i=>i.type==='warning').map(i=>i.text));
    const notices=[...p.errors.slice(1).map(i=>i.text),...p.warnings.filter(i=>!i.text.includes('يوم ذهبي')&&!baseline.has(i.text)).map(i=>i.text)];
    if(notices.length){const details=el('details',null,{class:'tt-review-details'});details.append(el('summary',`ملاحظات التعديل (${notices.length})`));const list=el('ul');for(const text of [...new Set(notices)])list.append(el('li',text));details.append(list);content.append(details);}
    const confirm=command('تأكيد',async()=>{close();await apply();},true);confirm.disabled=p.errors.length>0;footer.append(command('إلغاء',close),confirm);modal.append(head,content,footer);panel.dialog.append(modal);
    modal.addEventListener('close',cleanup,{once:true});panel.dialog.addEventListener('close',close,{once:true});modal.showModal();
    (confirm.disabled?footer.firstChild:confirm).focus({preventScroll:true});
  }
  function download(name,value) {const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=el('a',null,{href:url,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  async function save() {E.validate(state,scope);await chrome.storage.local.set({[storageKey()]:structuredClone(state)});message('تم حفظ مشروع الجدول لهذه المدرسة.');}
  function assignmentView() {
    if(page!=='assignments')return null;
    return {query:main.querySelector('input[type=search]')?.value||'',open:[...main.querySelectorAll('details[open][data-teacher-id]')].map(card=>card.dataset.teacherId),openBlocks:[...main.querySelectorAll('details[open][data-blocked-teacher]')].map(card=>card.dataset.blockedTeacher),scroll:main.scrollTop,dialogScroll:panel.dialog.scrollTop,bodyScroll:panel.body.scrollTop,focus:root.activeElement?.dataset.assignmentField};
  }
  function dirty(action) {const view=assignmentView();const apply=()=>{remember();action();state.lessons=[];render(view);};if(state.lessons.length)confirmAction('تعديل الاحتياج سيحذف توزيع المسودة الحالي فقط، ثم يمكنك إعادة إنشائه. هل تتابع؟',apply);else apply();}
  async function importData(signal,update) {
    update('قراءة المعلمين والفصول من المدرسة الحالية');
    const roster=await school.loadTeachers(signal),teachers=roster.teachers;
    const registry=await dataCheck.listPlanClasses(signal);
    const grids=await dataCheck.listSubjectClasses(signal,registry.records);
    const next=fresh(scope);next.schoolName=state.schoolName||roster.schoolName||next.schoolName;next.effectiveDate=state.effectiveDate;
    next.periods=grids.some(grid=>grid.periodCount===8)?8:state.periods;
    next.rooms=registry.records.map((room,i)=>{const matches=grids.filter(g=>E.key(g.name)===E.key(room.name));return{id:`r${i}`,name:E.short(room.name),fullName:room.name,url:String(room.url?.href||room.url||''),platformId:matches.length===1?String(matches[0].classroomId||''):''};});
    if(!teachers.length||!next.rooms.length)throw Error('تعذّرت قراءة المعلمين أو الفصول. تحقق من المدرسة وصلاحية الحساب.');
    next.teachers=teachers.map((teacher,i)=>{const platformId=globalThis.TaqareeriTeacherAssignments.scopedTeacherId(teacher,scope)||'',previous=state.teachers.filter(t=>platformId&&t.platformId===platformId),saved=previous.length===1?previous[0]:null;return{id:`t${i}`,name:teacher.name,duties:saved?.duties||0,offDays:[...saved?.offDays??[]],blockedSlots:[...saved?.blockedSlots??[]],platformId,read:false};});
    let cursor=0,done=0;const failures=[];
    await Promise.all(Array.from({length:Math.min(3,teachers.length)},async()=>{while(cursor<teachers.length){
      signal.throwIfAborted();const i=cursor++,teacher=next.teachers[i];
      try {
        if(!teacher.platformId)throw Error('معرّف المعلم غير مؤكد');
        const official=await globalThis.TaqareeriTeacherAssignments.read(teacher.platformId,scope,signal);
        for(const assigned of official)for(const room of assigned.classrooms){
          const matches=next.rooms.filter(item=>(room.classroomId&&item.platformId&&String(room.classroomId)===item.platformId)||(!item.platformId&&E.key(item.name)===E.key(E.short(room.name))));
          if(matches.length!==1){failures.push(`تعذّرت مطابقة الفصل ${room.name} للمعلم ${teacher.name}`);continue;}
          const target=matches[0];if(room.classroomId&&!target.platformId)target.platformId=String(room.classroomId);
          const oldTeachers=state.teachers.filter(t=>t.platformId&&t.platformId===teacher.platformId);
          const previous=state.courses.filter(c=>oldTeachers.some(t=>t.id===c.teacherId)&&state.rooms.some(r=>r.id===c.roomId&&(r.platformId&&target.platformId?r.platformId===target.platformId:E.key(r.fullName||r.name)===E.key(target.fullName||target.name)))&&(c.subjectId&&room.subjectId?String(c.subjectId)===String(room.subjectId):E.key(c.subject)===E.key(E.short(assigned.subject))));
          const count=previous.length===1?previous[0].count:0;
          if(!next.courses.some(c=>c.teacherId===teacher.id&&c.roomId===target.id&&E.key(c.subject)===E.key(assigned.subject)))next.courses.push({id:`c${next.courses.length}`,teacherId:teacher.id,roomId:target.id,subject:E.short(assigned.subject),subjectId:String(room.subjectId||''),count,enabled:true,source:'official'});
        }
        teacher.read=true;
      }catch(error){signal.throwIfAborted();failures.push(`${teacher.name}: ${error.message}`);}
      update('قراءة الإسنادات الرسمية',++done,teachers.length);
    }}));
    signal.throwIfAborted();if(school.selectedSchoolId()!==scope)throw Error('تغيّرت المدرسة أثناء القراءة.');
    const allowUnlabelled=next.teachers.every(teacher=>teacher.read)&&!failures.length;
    E.importActivities(next,grids);
    let counts=E.weeklyCounts(next,grids,[],allowUnlabelled);
    const incompleteGrids=grids.length<next.rooms.length||grids.some(grid=>grid.daysRead?.size!==next.days.length||[...grid.slots.values()].some(lesson=>E.isActivity(lesson.subject)&&!lesson.teacher));
    const pending=next.teachers.flatMap((teacher,index)=>incompleteGrids||!next.courses.some(c=>c.teacherId===teacher.id)||next.courses.some(c=>c.teacherId===teacher.id&&!E.isActivity(c.subject)&&!counts.has(c.id))?[{teacher,index}]:[]);
    let calendarRows=[];
    if(pending.length){
      const sunday=school.shiftDate(school.localDate(),-school.weekday(school.localDate()));
      const dates=next.days.map((_,day)=>school.shiftDate(sunday,day));let completed=0;
      try{
        const rows=await school.readWeek(pending.map(item=>teachers[item.index]),dates,AbortSignal.any([signal,AbortSignal.timeout(60000)]),()=>update('قراءة عدد الحصص من جداول المعلمين',++completed,pending.length*next.days.length),()=>update('إعادة التحقق من أيام الجداول المتعذرة'),{includeSubjects:true,verifySelectedDate:true,directCalendar:true,maxOpenSchedules:3});
        school.applySubjectNames(rows,dates,grids);
        calendarRows=rows.map((row,index)=>({...row,teacherId:pending[index].teacher.id}));
        E.importActivities(next,grids,calendarRows);
        counts=E.weeklyCounts(next,grids,calendarRows,allowUnlabelled);
      }catch(error){signal.throwIfAborted();failures.push('تعذّرت قراءة بعض أعداد الحصص؛ تم الاحتفاظ بالأعداد الحالية.');}
    }
    signal.throwIfAborted();if(school.selectedSchoolId()!==scope)throw Error('تغيّرت المدرسة أثناء قراءة أعداد الحصص.');
    for(const course of next.courses)if(counts.has(course.id))course.count=counts.get(course.id);
    const activityCount=E.importActivities(next,grids,calendarRows);
    remember();state=next;render();
    message(`تمت قراءة ${next.teachers.length} معلمًا و${next.rooms.length} فصلًا و${next.courses.length} إسنادًا، واستيراد عدد الحصص لـ ${counts.size} إسنادًا من المنصة.${activityCount?` النشاط: ${activityCount} إسنادًا، بحصة أسبوعية واحدة لكل معلم وفصل.`:''} ما لم يتوفر له عدد مؤكد بقي كما هو؛ الصفر يحتاج تحديدًا يدويًا.${registry.incomplete||roster.incomplete?' قائمة المعلمين أو الفصول غير مكتملة.':''}${failures.length?' تعذّرت قراءة أو مطابقة بعض البيانات: '+failures.join(' · '):''}`,registry.incomplete||roster.incomplete||failures.length>0);
  }
  function settings() {
    actions().append(command('مطابقة جدول نور',async()=>{
      const current=state,schoolName=school.currentSchoolName(scope);
      const report=(await globalThis.TaqareeriInsights.summaries(schoolName,scope)).timetable;
      if(!report||state!==current||school.selectedSchoolId()!==scope)throw Error('أتح الجدول من نور للمدرسة الحالية.');
      const draft=globalThis.TaqareeriInsights.transfer(state,report.data,school);
      const preview=ui.table(['اليوم','الحصة','الفصل','المادة','المعلم','الصف'],report.data);
      main.append(preview);
      const snapshot=JSON.stringify(state);
      confirmAction('تمت مطابقة '+report.data.length+' حصة. راجع المعاينة أدناه. استبدال توزيع الحصص في المسودة مع إبقاء الانتظار دون النشر؟',()=>{
        if(school.selectedSchoolId()!==scope||JSON.stringify(state)!==snapshot)throw Error('تغيرت المسودة. أعد المطابقة.');
        remember();state=draft;prepared=null;page='review';render();message('تم تحميل المسودة، والنقل للمنصة يحتاج تأكيدًا مستقلًا.');
      });
    }));
    note('مشروع مستقل للمدرسة الحالية. الجلب يقرأ البيانات الحالية والإسنادات المحددة دون تعديلها في المنصة.');
    const form=el('div',null,{class:'tt-form'});main.append(form);
    const name=field(form,'اسم المدرسة',state.schoolName);name.onchange=()=>{remember();state.schoolName=name.value;};
    const date=field(form,'بداية الأسبوع (الأحد)',state.effectiveDate,'date');date.onchange=()=>{if(!date.value||new Date(date.value+'T12:00:00').getDay()!==0){message('اختر تاريخ يوم الأحد.',true);date.value=state.effectiveDate;return;}remember();state.effectiveDate=date.value;};
    const periods=choice(form,'عدد الحصص يوميًا',[[7,'سبع حصص'],[8,'ثماني حصص']],state.periods);periods.onchange=()=>dirty(()=>state.periods=Number(periods.value));
    actions().append(command('جلب المعلمين والفصول والإسنادات',()=>{const start=()=>run(importData);if(state.teachers.length)confirmAction('سيتم استبدال بيانات المشروع بالجلب الجديد. احفظ نسخة احتياطية إذا أردت الاحتفاظ بالتعديلات.',start);else return start();},true));
    note(`المعلمون: ${state.teachers.length} · الفصول: ${state.rooms.length} · الإسنادات: ${state.courses.length}`);
  }
  function assignments(view) {
    note('الإسنادات الرسمية المحددة مسبقًا تبقى محددة. حصص الأسبوع تستورد من جدول الفصل أو جدول المعلم المكتمل متى توفرت، وإلا يبقى العدد الحالي كما هو. يمكنك تعديل العدد يدويًا. فتح صفحة الإسناد لا يغير المسودة تلقائيًا؛ أعد الجلب بعد تعديل المنصة.');
    const focusedCourse=state.courses.find(c=>c.id===assignmentFocus),focusedTeacher=state.teachers.find(t=>t.id===focusedCourse?.teacherId||t.id===assignmentFocus);
    const search=field(main,'بحث باسم المعلم',view?.query??focusedTeacher?.name??'','search'),list=el('div');main.append(list);
    const draw=()=>{list.replaceChildren();for(const teacher of state.teachers.filter(t=>E.key(t.name).includes(E.key(search.value)))){
      const card=el('details',null,{class:'tt-card'});card.append(el('summary',`${teacher.name} · ${state.courses.filter(c=>c.teacherId===teacher.id&&c.enabled).reduce((sum,c)=>sum+c.count,0)} حصة${teacher.read?'':' · تعذّرت قراءة الإسناد'}`));
      card.dataset.teacherId=teacher.id;
      card.open=view?view.open.includes(teacher.id):teacher.id===focusedTeacher?.id;
      actions(card).append(command('حذف المعلم من الجدول',()=>confirmAction(`حذف ${teacher.name} وإسناداته وحصصه من مسودة الجدول فقط؟ يمكنك التراجع من قسم الحفظ.`,()=>{
        remember();state.teachers=state.teachers.filter(t=>t.id!==teacher.id);state.courses=state.courses.filter(c=>c.teacherId!==teacher.id);state.lessons=state.lessons.filter(l=>l.teacherId!==teacher.id);state.transferLog=[];selected='';if(teacherFilter===teacher.id)teacherFilter='';render();message(`تم حذف ${teacher.name} من المسودة. لم يتغير حسابه في المنصة.`);
      })));
      note('حدد أيام تفريغ المعلم؛ لن توزع له حصص دراسية أو انتظار خلالها.',card);
      const offDays=el('div',null,{class:'tt-off-days',role:'group','aria-label':`أيام تفريغ ${teacher.name}`});
      state.days.forEach((name,day)=>{const label=el('label',name),input=el('input',null,{type:'checkbox','aria-label':`تفريغ ${teacher.name} يوم ${name}`});input.checked=(teacher.offDays??[]).includes(day);label.prepend(input);offDays.append(label);input.onchange=()=>{const checked=input.checked;input.checked=(teacher.offDays??[]).includes(day);dirty(()=>{teacher.offDays=checked?[...teacher.offDays??[],day].sort(): (teacher.offDays??[]).filter(d=>d!==day);});};});card.append(offDays);
      const blocks=el('details',null,{class:'tt-blocks'});blocks.dataset.blockedTeacher=teacher.id;blocks.open=Boolean(view?.openBlocks?.includes(teacher.id));blocks.append(el('summary',`منع حصص دراسية محددة (${teacher.blockedSlots?.length||0})`));note('حدد الخانات التي لا تريد أن تُسند للمعلم فيها حصة دراسية. الانتظار لا يشمله هذا المنع.',blocks);
      const blockTable=ui.table(['اليوم',...school.ordinals.slice(0,state.periods)],[]);
      state.days.forEach((name,day)=>{const row=blockTable.tBodies[0].insertRow();row.append(el('th',name,{scope:'row'}));for(let slot=0;slot<state.periods;slot++){const position=`${day}:${slot}`,input=el('input',null,{type:'checkbox','aria-label':`منع ${teacher.name} يوم ${name} الحصة ${slot+1}`});input.checked=(teacher.blockedSlots??[]).includes(position);input.dataset.assignmentField=`${teacher.id}:block:${position}`;row.insertCell().append(input);input.onchange=()=>{const checked=input.checked;input.checked=(teacher.blockedSlots??[]).includes(position);dirty(()=>teacher.blockedSlots=checked?[...teacher.blockedSlots??[],position]:(teacher.blockedSlots??[]).filter(p=>p!==position));};}});blocks.append(blockTable);card.append(blocks);
      if(teacher.platformId){const url=new URL('/SchoolManagment/Teachers/ManageTeacherCourses','https://schools.madrasati.sa');url.search=new URLSearchParams({Teacherid:teacher.platformId,Schoolid:scope});card.append(el('a','فتح إسنادات المعلم في مدرستي',{href:url.href,target:'_blank',rel:'noopener noreferrer',class:'admin-assignment-link'}));}
      const table=ui.table(['استخدام','المادة','الفصل','حصص الأسبوع'],[]);const body=table.tBodies[0];
      for(const course of state.courses.filter(c=>c.teacherId===teacher.id)){
        const row=body.insertRow(),enabled=el('input',null,{type:'checkbox','aria-label':`استخدام ${course.subject}`});if(course.id===assignmentFocus)row.className='tt-warning';enabled.checked=course.enabled;row.insertCell().append(enabled);row.insertCell().textContent=course.subject;row.insertCell().textContent=state.rooms.find(r=>r.id===course.roomId)?.name;
        enabled.dataset.assignmentField=course.id+':enabled';
        const count=el('input',null,{type:'number',min:0,max:state.periods*5,'aria-label':`عدد حصص ${course.subject}`});count.dataset.assignmentField=course.id+':count';count.value=course.count;row.insertCell().append(count);
        enabled.onchange=()=>{const value=enabled.checked;enabled.checked=course.enabled;dirty(()=>course.enabled=value);};
        count.onchange=()=>{const value=Number(count.value);count.value=course.count;if(!Number.isInteger(value)||value<0||value>state.periods*5)return message('عدد الحصص غير صالح.',true);dirty(()=>course.count=value);};
      }card.append(table);
      const form=el('div',null,{class:'tt-form'}),room=choice(form,'الفصل',state.rooms.map(r=>[r.id,r.name]),state.rooms[0]?.id),subject=field(form,'اسم المادة',''),count=field(form,'حصص الأسبوع',1,'number');count.min=1;count.max=state.periods*5;card.append(form);
      actions(card).append(command('إضافة إسناد للمسودة',()=>{const n=Number(count.value),name=E.short(subject.value);if(!name||!room.value||!Number.isInteger(n)||n<1||n>40)throw Error('أكمل المادة والفصل وعدد الحصص.');if(state.courses.some(c=>c.teacherId===teacher.id&&c.roomId===room.value&&E.key(c.subject)===E.key(name)))throw Error('هذا الإسناد موجود بالفعل.');dirty(()=>state.courses.push({id:crypto.randomUUID(),teacherId:teacher.id,roomId:room.value,subject:name,subjectId:'',count:n,enabled:true,source:'manual'}));}));list.append(card);
    }};search.oninput=draw;draw();
  }
  function missing() {return state.courses.filter(c=>c.enabled&&state.lessons.filter(l=>l.courseId===c.id&&l.kind!=='duty').length!==c.count);}
  function distributionNotice(lessons) {
    const summary=E.distributionSummary(state,lessons).filter(t=>t.daily.some(d=>d.count)),pending=summary.filter(t=>t.notes.length),seventh=summary.map(t=>t.seventh),gap=seventh.length?Math.max(...seventh)-Math.min(...seventh):0;
    if(!pending.length&&gap<=1)return 'تحقق يوم الانصراف المبكر وتوازن السابعة دون تفريغ أيام حضور.';
    return `بقيت ملاحظات جودة: ${pending.length} معلمًا${gap>1?`، وفرق السابعة ${gap} حصص`:''}. الأسماء والأسباب موضحة في المراجعة؛ لم تُحذف حصص أو تُغيّر أيام التفريغ.`;
  }
  function generate() {
    note('يوزع جميع حصص الإسنادات دون تداخل وقت المعلم أو الفصل. الملاحظات التنظيمية تظهر للمراجعة بعد الإنشاء.');
    note('التوزيع: حصة للمادة في الفصل يوميًا، ويُكرر العدد عند الحاجة فقط؛ ست حصص على خمسة أيام = 2،1،1،1،1. يحافظ على أيام الحضور المحددة، ويشترط يوم حضور واحدًا على الأقل ينتهي عند الرابعة أو قبلها، مع تحسين توازن السابعة.');
    const unknown=state.courses.filter(c=>c.enabled&&c.count===0);
    const problems=E.readiness(state);
    note(`الإسنادات المستخدمة: ${state.courses.filter(c=>c.enabled).length} · إجمالي الحصص: ${state.courses.filter(c=>c.enabled).reduce((sum,c)=>sum+c.count,0)} · إسنادات تحتاج تحديد العدد: ${unknown.length}`);
    if(problems.length){
      const box=el('section',null,{class:'tt-card','aria-label':'تفاصيل المشكلات التي تمنع إنشاء الجدول'});box.append(el('h3',`يلزم معالجة ${problems.length} مشكلة قبل التوليد`));note('هذه القائمة توضح المعلم والمادة والفصل والسبب. افتح الإسناد لتحديد العدد أو إلغاء استخدام الإسناد غير المطلوب.',box);
      const table=ui.table(['المعلم','المادة والإسناد','الفصل','عدد الحصص','المشكلة','الإجراء'],problems.map(problem=>[problem.teacher,problem.subject,problem.room,problem.count,problem.reason,problem.teacherId?command('تعديل الإسناد',()=>{assignmentFocus=problem.courseId||problem.teacherId;page='assignments';render();}):'راجع إسنادات الفصل']));table.className='tt-readiness';box.append(table);main.append(box);
    }
    const unread=state.teachers.filter(t=>t.read===false);if(unread.length)note('تنبيه: لم تتأكد قراءة الإسنادات الرسمية لهؤلاء المعلمين؛ راجع اكتمال إسناداتهم: '+unread.map(t=>t.name).join('، '));
    actions().append(command('توليد الجدول الآن',()=>{
      if(!state.courses.some(c=>c.enabled))throw Error('اجلب الإسنادات وحدد أعداد الحصص أولًا.');
      if(problems.length)throw Error(`تعذّر التوليد: ${problems.length} مشكلة موضحة في القائمة، منها ${unknown.length} إسنادًا يحتاج تحديد عدد الحصص. افتح «تعديل الإسناد» أمام المعلم لمعالجتها.`);
      const build=()=>run(async(signal,update)=>{update('بدء إنشاء الجدول وفق الإسنادات وأيام التفريغ',0,100);await new Promise(resolve=>setTimeout(resolve,0));const lessons=await E.generateAsync(state,signal,update);signal.throwIfAborted();update('التحقق من التعارضات واكتمال التوزيع',95,100);await new Promise(resolve=>setTimeout(resolve,0));signal.throwIfAborted();if(E.goldenProblems(state,lessons).length)throw Error('لم يُعتمد الجدول؛ اليوم الذهبي غير متحقق للمعلمين: '+E.goldenProblems(state,lessons).map(t=>t.name).join('، '));if(E.issues(state,lessons).some(i=>i.type==='error'))throw Error('تعذّر إنشاء توزيع خالٍ من التعارضات.');remember();state.lessons=lessons;state.transferLog=[];page='review';render();update(`اكتمل توزيع ${lessons.length} حصة دون تعارضات`,100,100);message(`100% · تم توزيع ${lessons.length} حصة دون تعارضات. ${distributionNotice(lessons)}`);});
      if(state.lessons.length)confirmAction('سيتم استبدال توزيع المسودة الحالي. هل تريد إعادة الإنشاء؟',build);else build();
    },true));
  }
  function editor() {
    if(!state.lessons.length){note('أنشئ الجدول أولًا.');return;}
    note('اسحب الحصة أو حددها لإظهار الوجهات في جميع جداول المعلمين. الخانة الفارغة تفحص أيضًا معلم الفصل في الوقت المطلوب وتقترح التبديل معه. الأخضر: يقبل النقل أو التبديل، الأحمر: متعارض. الملاحظات تظهر في الرسالة وتفاصيل التبديل قبل اعتماده.');
    const filters=actions(),teacher=choice(filters,'المعلم',[['','كل المعلمين'],...state.teachers.map(t=>[t.id,t.name])],teacherFilter);
    teacher.onchange=()=>{teacherFilter=teacher.value;render();};
    function redraw(){const position=main.scrollTop,dialogPosition=panel.dialog.scrollTop;render();main.scrollTop=position;panel.dialog.scrollTop=dialogPosition;}
    filters.append(command('إلغاء تحديد الحصة',()=>{selected='';paint();}),command('تراجع',()=>{if(history.length){state=history.pop();prepared=null;selected='';redraw();}}));
    const selectionInfo=el('p','',{class:'tt-note','aria-live':'polite'}),hint=el('div',null,{'aria-live':'polite',class:'tt-move-hint',hidden:''});main.append(selectionInfo,hint);
    const boards=el('div',null,{class:'tt-weekly-editor'}),cache=new Map();let planner,paintVersion=0;
    const proposed=(id,day,slot)=>{const k=`${id}:${day}:${slot}`;if(!cache.has(k))cache.set(k,(planner||E.movePlanner(state,selected))(id,day,slot));return cache.get(k);};
    function paint(){
      const version=++paintVersion;cache.clear();planner=selected?E.movePlanner(state,selected):null;hint.hidden=!selected;
      const source=state.lessons.find(l=>l.id===selected);selectionInfo.textContent=source?`الحصة المحددة: ${state.teachers.find(t=>t.id===source.teacherId)?.name} · ${source.kind==='duty'?'انتظار':state.courses.find(c=>c.id===source.courseId)?.subject} · ${state.days[source.day]} · الحصة ${source.slot+1} · تظهر الآن جميع جداول المعلمين لاختيار الوجهة`:'';
      for(const wrap of boards.querySelectorAll('[data-editor-teacher]'))wrap.hidden=!selected&&Boolean(teacherFilter)&&wrap.dataset.editorTeacher!==teacherFilter;
      for(const card of boards.querySelectorAll('[data-lesson-id]'))card.classList.toggle('tt-selected',card.dataset.lessonId===selected);
      const cells=[...boards.querySelectorAll('[data-teacher]')];for(const cell of cells){cell.querySelector('.tt-swap-label')?.remove();delete cell.dataset.drop;cell.title='';}
      if(!selected)return;let cursor=0;
      function batch(){if(version!==paintVersion||!boards.isConnected||!selected)return;const start=performance.now();let done=0;
        while(cursor<cells.length&&done++<250&&(done===1||performance.now()-start<8)){
          const cell=cells[cursor++],p=proposed(cell.dataset.teacher,Number(cell.dataset.day),Number(cell.dataset.slot));cell.dataset.drop=p.errors.length?'error':'ok';
          cell.title=[p.errors.length?'التبديل متعارض':p.target?'التبديل متاح':'النقل متاح',...p.context||[],p.action||'بعد فحص المعلم والفصل',...[...p.errors,...p.warnings].map(i=>i.text)].join('\n');
          if(p.target&&!cell.querySelector('.tt-lesson'))cell.append(el('small',`تبديل مع ${state.teachers.find(t=>t.id===p.target.teacherId)?.name||'معلم آخر'}`,{class:'tt-swap-label'}));
        }
        if(cursor<cells.length)requestAnimationFrame(batch);
      }batch();
    }
    function explain(p){hint.replaceChildren(el('p',[p.errors.length?'التعديل متعارض':p.target?'يمكن التبديل؛ اختر الوجهة لمعاينة الجدولين':'يمكن النقل؛ اختر الوجهة لمعاينة الجدول',p.errors[0]?.text||p.context?.[0]||''].filter(Boolean).join(' · '),{class:`tt-card ${p.errors.length?'tt-error':'tt-note'}`}));}
    function move(id,day,slot){if(!selected)return;const p=proposed(id,day,slot),source=state.lessons.find(l=>l.id===selected);hint.replaceChildren();
      if(p.errors.length){previewMove(source,p,day,slot,()=>{});return;}
      const apply=()=>{remember();state.lessons=p.lessons;selected='';redraw();message('تم تعديل توقيت الحصص دون تغيير إسناد المعلمين.');};
      previewMove(source,p,day,slot,apply);
    }
    for(const teacher of state.teachers){
      const wrap=el('section',null,{class:'tt-week-scroll'}),table=el('table',null,{class:'tt-board tt-week','aria-label':`الجدول الأسبوعي للمعلم ${teacher.name}`});table.createCaption().textContent=teacher.name;
      wrap.dataset.editorTeacher=teacher.id;wrap.hidden=Boolean(teacherFilter)&&teacher.id!==teacherFilter;
      const head=table.createTHead().insertRow();for(const name of ['اليوم',...school.ordinals.slice(0,state.periods)])head.append(el('th',name,{scope:'col'}));const body=table.createTBody();
      for(let day=0;day<state.days.length;day++){
      const row=body.insertRow();row.append(el('th',state.days[day],{scope:'row'}));
      for(let slot=0;slot<state.periods;slot++){
        const cell=row.insertCell();cell.dataset.teacher=teacher.id;cell.dataset.day=day;cell.dataset.slot=slot;cell.tabIndex=0;cell.setAttribute('aria-label',`${teacher.name}، ${state.days[day]}، الحصة ${slot+1}`);
        const lesson=state.lessons.find(l=>l.teacherId===teacher.id&&l.day===day&&l.slot===slot);
        if(lesson){const course=state.courses.find(c=>c.id===lesson.courseId),room=state.rooms.find(r=>r.id===lesson.roomId);const card=el('button',null,{type:'button',draggable:'true',class:`tt-lesson${lesson.kind==='duty'?' tt-duty':''}${selected===lesson.id?' tt-selected':''}`});card.dataset.lessonId=lesson.id;card.append(el('span',lesson.kind==='duty'?'انتظار':course?.subject||'—'));if(room)card.append(el('span',room.name));
          card.onclick=event=>{event.stopPropagation();const top=card.getBoundingClientRect().top;selected=selected===lesson.id?'':lesson.id;paint();main.scrollTop+=card.getBoundingClientRect().top-top;};
          card.ondragstart=event=>{const top=card.getBoundingClientRect().top;selected=lesson.id;event.dataTransfer.setData('text/plain',lesson.id);event.dataTransfer.effectAllowed='move';paint();main.scrollTop+=card.getBoundingClientRect().top-top;};
          card.ondragend=()=>{selected='';paint();};cell.append(card);
        }else cell.textContent=!E.available(teacher,day)?'مفرغ':!E.availableAt(teacher,day,slot)?'ممنوع للتدريس':'—';
        if(!E.available(teacher,day))cell.classList.add('tt-off-day');
        cell.onclick=()=>move(teacher.id,day,slot);cell.onkeydown=event=>{if(event.target===cell&&['Enter',' '].includes(event.key)){event.preventDefault();move(teacher.id,day,slot);}};
        cell.ondragover=event=>{if(selected){event.preventDefault();event.dataTransfer.dropEffect='move';}};
        cell.onmouseenter=()=>{if(selected)explain(proposed(teacher.id,day,slot));};cell.onfocus=event=>{if(selected&&event.target===cell)explain(proposed(teacher.id,day,slot));};
        cell.ondrop=event=>{event.preventDefault();if(event.dataTransfer.getData('text/plain')===selected)move(teacher.id,day,slot);};
      }
      }wrap.append(table);boards.append(wrap);
    }main.append(boards);paint();
  }
  function duties() {
    note('حدد لكل معلم عدد حصص الانتظار الأسبوعية. التوزيع يجري بعد الحصص الرسمية وفي الأوقات الخالية مع احترام أيام التفريغ. يمكنك سحب الانتظار إلى خانة فارغة للمعلم نفسه في تعديل الحصص.');
    actions().append(command('تعديل مواقع الانتظار بالسحب والإفلات',()=>{const lesson=state.lessons.find(l=>l.kind==='duty');if(!lesson)throw Error('وزع حصص الانتظار أولًا.');page='editor';teacherFilter=lesson.teacherId;selected=lesson.id;render();}));
    const table=ui.table(['المعلم','حصص الانتظار الأسبوعية'],[]);for(const teacher of state.teachers){const row=table.tBodies[0].insertRow();row.insertCell().textContent=teacher.name;const input=el('input',null,{type:'number',min:0,max:40,'aria-label':`انتظار ${teacher.name}`});input.value=teacher.duties;row.insertCell().append(input);input.onchange=()=>{const n=Number(input.value);if(!Number.isInteger(n)||n<0||n>40){input.value=teacher.duties;return;}remember();teacher.duties=n;};}main.append(table);
    actions().append(command('توزيع الانتظار تلقائيًا',()=>{if(!state.lessons.some(l=>l.kind==='lesson')||missing().length)throw Error('أنشئ الحصص الرسمية كاملة أولًا.');const result=E.duties(state);remember();state.lessons=result.lessons;render();message(result.missing.length?'لم تتوفر سعة كافية لانتظار: '+result.missing.join('، '):'تم توزيع حصص الانتظار دون تعارض.',result.missing.length>0);},true));
  }
  function review() {
    const issues=E.issues(state),errors=issues.filter(i=>i.type==='error'),warnings=issues.filter(i=>i.type==='warning'&&!i.text.includes('يوم ذهبي')),early=issues.filter(i=>i.text.includes('يوم ذهبي'));
    note(`الحصص الموزعة: ${state.lessons.length}`);
    const stats=el('div',null,{class:'tt-review-stats'});for(const text of [`التعارضات: ${errors.length}`,`ملاحظات تحتاج مراجعة: ${warnings.length}`,`أيام الانصراف المبكر: ${early.length}`])stats.append(el('span',text));main.append(stats);
    for(const course of missing())note(`احتياج غير مكتمل: ${state.teachers.find(t=>t.id===course.teacherId)?.name} · ${course.subject} · ${state.rooms.find(r=>r.id===course.roomId)?.name}`);
    for(const teacher of state.teachers){const n=state.lessons.filter(l=>l.kind==='duty'&&l.teacherId===teacher.id).length;if(n!==teacher.duties)note(`انتظار ${teacher.name}: الموزع ${n} من ${teacher.duties}`);}
    const grouped=new Map();for(const issue of [...errors,...warnings]){const teacherId=issue.teacherId||state.lessons.find(l=>l.id===issue.lessonId)?.teacherId||'',name=state.teachers.find(t=>t.id===teacherId)?.name||'بيانات الجدول';if(!grouped.has(teacherId))grouped.set(teacherId,{name,texts:new Set()});grouped.get(teacherId).texts.add(issue.text);}
    if(grouped.size){const wrap=el('div',null,{class:'tt-review-list'});wrap.append(ui.table(['المعلم','الملاحظات','الإجراء'],[...grouped].map(([id,group])=>[group.name,[...group.texts].join('\n'),id?command('عرض جدول المعلم',()=>{teacherFilter=id;page='editor';selected='';render();}):'راجع البيانات'])));main.append(wrap);}else note('لا توجد تعارضات أو تنبيهات تحتاج إلى معالجة.');
    if(state.lessons.length){
      const balance=el('details',null,{class:'tt-review-details'});balance.append(el('summary','تفاصيل توازن أيام الحضور والحصة السابعة'));main.append(balance);
      const summary=E.distributionSummary(state);
      balance.append(ui.table(['المعلم',...state.days,'أيام الانصراف حتى الرابعة','حصص السابعة','الملاحظات'],summary.map(t=>[t.name,...t.daily.map(d=>d.off?'غير متاح حسب القيود':`${d.count} حصة · آخر حصة ${d.last||'—'}`),t.golden,t.seventh,t.notes.join(' · ')||'—'])));
      const active=summary.filter(t=>t.daily.some(d=>d.count)),counts=active.map(t=>t.seventh);
      if(counts.length&&Math.max(...counts)-Math.min(...counts)>1)note('لم يتحقق فرق حصة واحدة للسابعة بين جميع المعلمين ضمن التوزيع الحالي. راجع الأعداد الموضحة؛ اختلاف الأنصبة وأيام الحضور وتداخل الفصول قد يقيد الموازنة.');
    }
    if(!state.lessons.length)note('لم يُنشأ الجدول بعد.');
  }
  function printing() {
    const form=el('div',null,{class:'tt-form'});main.append(form);
    const mode=choice(form,'نوع الجدول',[['general','الجدول العام للمدرسة'],['teachers','جداول المعلمين'],['rooms','جداول الفصول']],'general');
    const pick=choice(form,'تحديد الطباعة',[['','الكل']],'');const perPage=choice(form,'عدد الجداول في الصفحة',[[1,'1'],[2,'2'],[3,'3'],[4,'4']],2);const preview=el('div',null,{class:'tt-preview'});
    const generalOptions=el('fieldset',null,{class:'tt-general-print-options'});generalOptions.append(el('legend','خيارات طباعة الجدول العام'));
    const format=choice(generalOptions,'محتوى الجدول',[['classes','الفصول فقط'],['material','المواد والفصول']],'material'),removeLabel=el('label','إزالة اسم المدير'),hideManager=el('input',null,{type:'checkbox'});removeLabel.prepend(hideManager);generalOptions.append(removeLabel);main.append(generalOptions);
    function refresh(){const list=mode.value==='rooms'?state.rooms:state.teachers;pick.replaceChildren(el('option','الكل',{value:''}));if(mode.value!=='general')for(const entry of list)pick.append(el('option',entry.name,{value:entry.id}));pick.disabled=perPage.disabled=mode.value==='general';pick.parentElement.hidden=perPage.parentElement.hidden=mode.value==='general';generalOptions.hidden=mode.value!=='general';show();}
    function show(){preview.replaceChildren();if(mode.value==='general'){note('يستخدم الجدول العام تنسيق الجدول العام الحالي نفسه، بما فيه حصص الانتظار.',preview);return;}preview.append(printer.individual(state,mode.value,(mode.value==='teachers'?state.teachers:state.rooms).filter(i=>!pick.value||i.id===pick.value)));}
    mode.onchange=refresh;pick.onchange=show;
    actions().append(command('طباعة أو حفظ PDF',()=>printer.print(state,mode.value,pick.value,Number(perPage.value),{format:format.value,hideManager:hideManager.checked}),true),command('تنزيل Excel',()=>{if(!state.lessons.length)throw Error('أنشئ الجدول أولًا.');const entries=(mode.value==='rooms'?state.rooms:state.teachers).filter(i=>!pick.value||i.id===pick.value);const rows=entries.flatMap(item=>state.days.map((name,day)=>[item.name,name,...Array.from({length:state.periods},(_,slot)=>{const lesson=state.lessons.find(l=>(mode.value==='rooms'?l.roomId===item.id:l.teacherId===item.id)&&l.day===day&&l.slot===slot);if(!lesson)return '—';return lesson.kind==='duty'?'انتظار':[state.courses.find(c=>c.id===lesson.courseId)?.subject,mode.value==='rooms'?state.teachers.find(t=>t.id===lesson.teacherId)?.name:state.rooms.find(r=>r.id===lesson.roomId)?.name].filter(Boolean).join('\n');})]));ui.downloadExcel('الجدول المدرسي',[mode.value==='rooms'?'الفصل':'المعلم','اليوم',...school.ordinals.slice(0,state.periods)],rows,[30,14,...Array(state.periods).fill(24)],'A');}));main.append(preview);refresh();
  }
  function backup() {
    note('الحفظ محلي في المتصفح ومفصول حسب المدرسة. نزّل نسخة احتياطية قبل تغيير الجهاز أو إعادة تثبيت الإضافة.');
    actions().append(command('حفظ المشروع',save,true),command('تحميل المشروع المحفوظ',async()=>{const value=(await chrome.storage.local.get(storageKey()))[storageKey()];const restored=E.validate(value,scope);confirmAction('استبدال المسودة بالمشروع المحفوظ؟',()=>{remember();state=restored;render();message('تم تحميل المشروع.');});}),command('تنزيل نسخة احتياطية',()=>download(`جدول-${school.localDate()}.json`,state)));
    const input=field(main,'استعادة نسخة احتياطية','','file');input.accept='.json';input.onchange=async()=>{try{const file=input.files[0];if(!file)return;if(file.size>6000000)throw Error('حجم النسخة أكبر من المسموح.');const restored=E.validate(JSON.parse(await file.text()),scope);confirmAction('استبدال المسودة بهذه النسخة الاحتياطية؟',()=>{remember();state=restored;render();message('تمت استعادة النسخة.');});}catch(error){message(error.message,true);}finally{input.value='';}};
    actions().append(command('تراجع عن آخر تعديل',()=>{if(history.length){state=history.pop();prepared=null;render();}}));
  }
  function publish() {
    note('اختياري: يستبدل جداول الفصول في مدرستي بالمسودة الحالية. افحص المطابقة أولًا؛ النقل لا يعدّل إسنادات المعلمين ولا ينقل حصص الانتظار.');
    const enabled=el('input',null,{type:'checkbox'});enabled.checked=publishEnabled;const label=el('label',' تفعيل نقل الجدول للمنصة');label.prepend(enabled);main.append(label);enabled.onchange=()=>{publishEnabled=enabled.checked;};
    actions().append(command('فحص الجاهزية والمطابقة',()=>run(async(signal,update)=>{
      if(!enabled.checked)throw Error('فعّل خيار النقل الاختياري أولًا.');
      if(!state.lessons.length||missing().length||E.issues(state).some(i=>i.type==='error'))throw Error('أكمل توزيع الحصص وعالج التعارضات قبل النقل.');
      prepared=await platform.preflight(state,signal,update);render();message(`تم فحص ${prepared.length} فصلًا. يمكنك اعتماد النقل الآن.`);
    }),true));
    if(prepared){note(`جاهز للنقل: ${prepared.map(s=>s.room.name).join('، ')}`);actions().append(command('اعتماد ونقل الجدول',()=>{
      if(!publishEnabled)throw Error('فعّل خيار النقل الاختياري.');
      confirmAction(`سيتم حفظ جداول ${prepared.length} فصلًا في مدرستي. ستُنزّل نسخة من القيم الأصلية قبل النقل. هل تعتمد النقل؟`,()=>run(async(signal,update)=>{
        const original=structuredClone(prepared);download(`جداول-قبل-النقل-${school.localDate()}.json`,{schoolId:scope,date:new Date().toISOString(),snapshots:original});
        state.transferLog=[];await chrome.storage.local.set({[storageKey()+':before-transfer']:original});
        try{await platform.apply(state,prepared,signal,update,async id=>{state.transferLog.push({roomId:id,date:new Date().toISOString()});await save();});message('تم نقل الجدول والتحقق من حفظ جميع الفصول.');}
        finally{prepared=null;render();}
      }));
    },true));}
    if(state.transferLog?.length)note('تم التحقق من حفظ: '+state.transferLog.map(item=>state.rooms.find(r=>r.id===item.roomId)?.name||item.roomId).join('، '));
  }
  function render(view) {
    nav.replaceChildren();main.replaceChildren();
    for(const [id,title] of steps){const button=command(title,()=>{page=id;selected='';assignmentFocus='';render();});if(id===page)button.setAttribute('aria-current','page');nav.append(button);}
    main.append(el('h2',steps.find(([id])=>id===page)[1]));
    ({settings,assignments,generate,editor,duties,review,printing,backup,publish})[page](view);
    if(view&&page==='assignments'){
      const focused=[...main.querySelectorAll('[data-assignment-field]')].find(input=>input.dataset.assignmentField===view.focus);
      focused?.focus({preventScroll:true});main.scrollTop=view.scroll;panel.body.scrollTop=view.bodyScroll;panel.dialog.scrollTop=view.dialogScroll;
    }
  }
  return ()=>{try{const next=school.selectedSchoolId();if(!next)throw Error('اختر المدرسة من حساب يملك صلاحية الإدارة.');if(next!==scope){scope=next;state=fresh(scope);history=[];prepared=null;page='settings';publishEnabled=false;}render();panel.open();}catch(error){message(error.message,true);if(!panel.dialog.open)panel.open();}};
};
