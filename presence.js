globalThis.TaqareeriPresence = (() => {
  const titles={editStudentRoll:'تعديل غياب طالب',byClass:'تقرير الغياب حسب الفصل',byStudent:'تقرير الغياب حسب الطالب',editRoll:'تعديل غياب حصة',copyRoll:'تعميم الحضور والغياب',coverTeacher:'تأمين المعلمين الغائبين',coverReport:'تقرير التأمين اليومي'};
  const root='/SchoolSchedule/AttendStudents/';
  const labels={P:'حاضر',A:'غائب',E:'غائب بعذر',L:'متأخر',LE:'متأخر بعذر',ED:'غائب بعذر يوم كامل'};
  function check(ok,message){if(!ok)throw Error(message);}
  const clean=value=>String(value||'').replace(/[‎‏؜]/g,'').replace(/\s+/g,' ').trim();
  function parse(doc,editable){
    if(!editable){
      const students=new Map();
      for(const row of (doc.querySelector('#attendViewTable')||doc).querySelectorAll('tbody tr')){
        if(row.querySelector('th')||row.cells.length<2)continue;
        const cells=[...row.cells].map(c=>clean(c.textContent));
        const offset=/^[0-9٠-٩]+$/.test(cells[0])?1:0;
        const name=cells[offset],text=cells[offset+1];
        if(!name||/^اسم الطال/.test(name)||row.querySelector('input[type=radio]'))continue;
        check(text,'حالة الرصد فارغة.');
        const code=/بعذر يوم كامل/.test(text)?'ED':/تأخر بعذر/.test(text)?'LE':/^(?:غائب|غياب).*بعذر|^بعذر/.test(text)?'E':/^(?:غائب|غياب)/.test(text)?'A':/^(?:متأخر|تأخر)/.test(text)?'L':/^(?:حاضر|حضور)/.test(text)?'P':'';
        check(code,'تعذر تحديد حالة طالب في الكشف.');
        const id=row.querySelector('input[name$="].StudentId"],input[name="StudentId"]')?.value||row.dataset.studentId;
        const key=id||'name:'+name;
        check(!students.has(key),'تكرّر طالب في كشف الحصة.');
        students.set(key,{name,id,code});
      }
      if(students.size)return {students};
    }
    const students=new Map();
    check(!doc.querySelector('a[rel=next],.pagination li:not(.disabled):not(.active) a'),'الكشف موزّع على صفحات. تعذّر التحقق من اكتماله.');
    const form=doc.querySelector('input[name$="].StudentId"]')?.form;
    const ids=doc.querySelectorAll('input[name$="].StudentId"],tr input[name="StudentId"]');
    for(const input of ids){
      const row=input.closest('tr')||form;
      const index=input.name.match(/\[(\d+)\]/)?.[1]??row?.querySelector('[name^="Attend["]')?.name.match(/\[(\d+)\]/)?.[1];
      check(row&&index!=null&&(!editable||(!form||input.form===form))&&input.value&&!students.has(input.value),'تعذر التحقق من هوية كل طالب.');
      const prefix=form?'List['+index+'].':'';
      const field=k=>row.querySelector('[name="'+prefix+k+'"]');
      const name=clean(field('StudentName')?.value||row.cells?.[0]?.textContent);
      const options=k=>Array.from(row.querySelectorAll('input[name="'+k+'"]')).filter(i=>i.type==='radio');
      const status=options(prefix+'AttendStatusId'),attend=options('Attend['+index+']');
      const a=status.find(i=>i.checked)?.value,b=attend.find(i=>i.checked)?.value;
      const code=a!=null?({'0':'P','2':'A','1':'E','3':'L'})[a]:({'0':'P','12':'A','34':'L'})[b];
      students.set(input.value,{id:input.value,name,code,row,status,attend});
    }
    check(students.size&&[...students.values()].every(s=>s.name),'تعذرت قراءة أسماء الطلاب من الكشف.');
    return {form,students,doc};
  }
  function plan(sheet,wanted,all,reason){
    const {form,students,token}=sheet;
    check(reason&&reason.trim().length<=160,'اكتب سبب الرصد أو التعديل بحد أقصى 160 حرفًا.');
    check(!all||students.size===wanted.size,'عدد الطلاب مختلف بين الحصتين.');
    const update=form.id==='UpdateAttendStudents';
    const action=form.getAttribute('action');
    check(action,'نموذج الرصد بلا رابط حفظ.');
    const url=new URL(action,location.origin);
    check(url.origin===location.origin&&/^\/SchoolSchedule\/AttendStudents\/(Save|Update)AttendStudents?\/?$/i.test(url.pathname),'رابط حفظ غير مطابق.');
    const body=update?new URLSearchParams():new URLSearchParams(new FormData(form));
    if(update)for(const f of form.querySelectorAll('input[type=hidden][name]:not(:disabled)')){
      if(!/^(?:List|Attend)\[/i.test(f.name)&&!f.closest('tr.attend-row'))body.append(f.name,f.value);
    }
    let n=0;
    for(const [id,item] of wanted){
      const s=students.get(id);
      check(s&&s.name===item.name,'قائمة الطلاب مختلفة. أعد الجلب.');
      const code=update?({P:'0',A:'2',E:'1',L:'3',LE:'4',ED:'6'})[item.code]:item.code==='P'?'0':item.code==='A'?'2':null;
      check(code,'حالة غير معتمدة.');
      if(update&&s.code===item.code)continue;
      const index=update?n:s.index;
      const key='List['+index+'].';
      if(update){
        body.set(key+'StudentId',id);
        body.set(key+'IsTalented',s.talent);
        body.set(key+'Stars',s.stars);
      }else body.set('Attend['+index+']',code==='0'?'0':'12');
      body.set(key+'AttendStatusId',code);
      n++;
    }
    body.set(update?'editReason':'DirectorRecordReason',reason.trim());
    return n?[{url,body,token}]:[];
  }
  async function pool(items,signal,fn){
    let index=0;
    await Promise.all(Array.from({length:Math.min(5,items.length)},async()=>{
      while(index<items.length){signal.throwIfAborted();await fn(items[index++]);}
    }));
  }
  return function open(ui,school,mode){
    const title=titles[mode],p=ui.panel(title),{controls,status,results,dialog}=p;
    const el=ui.element,btn=ui.button,scope=school.selectedSchoolId(),report=mode.startsWith('by'),copy=mode==='copyRoll';
    const verify=()=>check(scope&&scope===school.selectedSchoolId()&&dialog.open,'تحقق من المدرسة المحددة وأعد فتح الخدمة.');
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    p.open();
    const select=(label,parent=controls)=>ui.field(parent,label,'select');
    const option=(box,name,value)=>box.add(new Option(name,value));
    const today=school.localDate();
    if(mode==='coverTeacher'||mode==='coverReport')return globalThis.TaqareeriCover(ui,school,p,scope,verify,mode);
    const from=ui.field(controls,report?'من':'التاريخ','input',{type:'date',value:today,max:today});
    const until=report?ui.field(controls,'إلى','input',{type:'date',value:today,max:today}):from;
    const studentMode=mode==='editStudentRoll';
    const room=select('الفصل'),period=report||studentMode?null:select(copy?'حصة المصدر':'الحصة');
    const layout=globalThis.TaqareeriInsightPrint,settings=report?layout.options(p.body):null;
    if(settings)p.body.insertBefore(settings.element,status);
    let list=[],note='',direct=false;
    let allClasses,coverageBox;
    if(copy){
      dialog.classList.add('roll-copy');
      const style=el('style',`
        dialog.roll-copy[open]{display:flex;flex-direction:column;max-height:95dvh;overflow:hidden}
        .roll-copy>header{flex:none;padding-block:10px}
        .roll-copy .body{background:#f4f8f7;min-height:0;overflow:auto;overscroll-behavior:contain;padding:14px 18px 26px}
        .roll-copy .rc-scope{display:flex;align-items:center;gap:8px;padding:8px 14px;border-radius:9px;background:#def3ef;color:#095b53;cursor:pointer;font-weight:bold}
        .roll-copy .rc-scope input{width:18px;height:18px;accent-color:#087669}
        .roll-copy .rc-line,.roll-copy .rc-tools,.roll-copy .rc-slot{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
        .roll-copy .rc-line{justify-content:space-between;margin:0 0 12px}
        .roll-copy .rc-box,.roll-copy .body>.toolbar{background:white;border:1px solid #d2e4df;border-radius:14px;padding:16px;margin:0 0 12px}
        .roll-copy .body>.toolbar{align-items:end;gap:12px}
        .roll-copy .body>.toolbar label,.roll-copy .rc-tools>label{display:grid;gap:6px;flex:1;min-width:145px;font-weight:600;font-size:14px}
        .roll-copy .body>.toolbar :is(select,input),.roll-copy .rc-tools input{width:100%;box-sizing:border-box;height:42px}
        .roll-copy .rc-tools>label{flex:2;min-width:min(260px,100%)}
        .roll-copy .rc-tools{align-items:end}
        dialog.roll-copy .admin-results{padding:0 2px 6px;max-height:none;overflow:visible;container-type:inline-size}
        .roll-copy .rc-tools+.rc-tools{margin-top:10px}
        dialog.roll-copy .admin-results button{padding:9px 15px}
        .roll-copy .rc-tag{background:#e1f4ed;color:#0b6253;border-radius:8px;padding:5px 10px;font-size:14px}
        .roll-copy .rc-warn{background:#fff3d9;color:#844509;border-radius:8px;padding:7px 11px;margin-block:6px}
        .roll-copy .rc-slot{cursor:pointer;border:1px solid #d3e4e0;border-radius:10px;padding:10px;flex-wrap:nowrap}
        .roll-copy .rc-slot:has(:checked){border-color:#098173;background:#effbf7}
        .roll-copy .rc-slot:has(:disabled){cursor:default}
        .roll-copy .rc-slot input{accent-color:#087669;width:18px;height:18px;flex:none}
        .roll-copy .rc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(205px,100%),1fr));gap:8px}
        .roll-copy .rc-grid .rc-slot{min-width:0;overflow-wrap:anywhere;gap:6px;padding:9px}
        .roll-copy .rc-grid .rc-slot strong{font-size:14px;white-space:normal}
        .roll-copy .rc-grid .rc-source{background:#e9f1ff;border-color:#86a9de;color:#194782;cursor:default}
        .roll-copy .rc-source small{font-weight:700;color:#194782}
        @container (min-width:1100px){
          .roll-copy .rc-grid:has(>:nth-child(7)):not(:has(>:nth-child(8))){grid-template-columns:repeat(7,minmax(0,1fr))}
        }
        @container (min-width:760px) and (max-width:1099px){
          .roll-copy .rc-grid:has(>:nth-child(4)){grid-template-columns:repeat(4,minmax(0,1fr))}
        }
        .roll-copy .rc-slot small{display:block;line-height:1.7;color:#486368;white-space:normal}
        .roll-copy .rc-slot small.rc-old{color:#9a4d09}
        .roll-copy details{margin-top:10px}
        .roll-copy summary{cursor:pointer;color:#10645e}
        .roll-copy .rc-box table{margin-block:12px;min-width:0;table-layout:fixed}
        .roll-copy .rc-box :is(td,th){text-align:center;overflow-wrap:anywhere}
        @container (max-width:540px){
          .roll-copy .rc-box :is(td,th){padding:5px 3px;font-size:12px}
        }
        .roll-copy .rc-box h3{margin:0;font-size:17px}
      `);
      const intro=el('div',null,{class:'rc-line'});
      const scopeLabel=el('label',null,{class:'rc-scope'});
      allClasses=el('input',null,{type:'checkbox'});
      scopeLabel.append(allClasses,'تعميم على كل الفصول');
      allClasses.onchange=()=>{
        if(!room.options.length)return;
        const previous=period.value;
        room.selectedIndex=allClasses.checked?0:1;
        room.onchange();
        if([...period.options].some(o=>o.value===previous))period.value=previous;
      };
      intro.append(el('strong','١  اختيار المصدر   ←   ٢  تحديد الحصص   ←   ٣  المراجعة والاعتماد'),scopeLabel);
      p.body.insertBefore(intro,controls);dialog.append(style);
      coverageBox=el('details',null,{class:'rc-warn'});
      coverageBox.style.cssText='margin-bottom:12px';
    }
    function clear(){
      results.replaceChildren();status.textContent='';
    }
    function reset(){
      if(coverageBox){coverageBox.remove();coverageBox.open=false;coverageBox.replaceChildren();}
      clear();list=[];note='';direct=false;room.replaceChildren();period?.replaceChildren();
    }
    from.onchange=until.onchange=reset;
    function filtered(){return list.filter(l=>l.roll.classRoomId===room.value);}
    room.onchange=event=>{
      clear();
      if(copy)allClasses.checked=room.value==='all';
      if(period){
        period.replaceChildren();
        if(copy){
          option(period,'اختر حصة المصدر','');
          const scoped=room.value==='all'?list:filtered();
          for(const id of [...new Set(list.map(l=>l.roll.lectureId))].sort((a,b)=>a-b)){
            const recorded=scoped.filter(l=>l.roll.lectureId===id&&l.attendance===true);
            const label=room.value==='all'?'مرصودة في '+recorded.length+' فصل':recorded.length?recorded[0].subject||recorded[0].teacher:'التحقق من جدول الفصل';
            option(period,'الحصة '+id+' · '+label,id);
          }
          period.value='';
        }else for(const l of filtered())option(period,'الحصة '+l.roll.lectureId+' · '+(l.subject||l.teacher),l.roll.lectureId);
      }
      if(event&&report&&room.value){p.run(direct?readClassDates:showReport);return;}
      if(copy&&room.value==='all'){status.textContent='اختر حصة المصدر ثم اضغط عرض الكشف. يُستخدم كشف كل فصل لطلابه فقط.';return;}
      if(room.value)status.textContent ||= report?note:'اختر الحصة ثم اضغط عرض الكشف. '+(copy?'':note);
    };
    if(period)period.onchange=()=>{clear();if(copy)status.textContent='اضغط عرض الكشف لتحديد الحصص المستهدفة.';};
    async function classrooms(signal){
      const page=await responseData('/SchoolStructure/ClassRooms?'+new URLSearchParams({schoolId:scope}),signal);
      const stages=new Set([...asDoc(page.html).querySelectorAll('#SelectedStageId option')].map(o=>o.value).filter(v=>/^[1-9]\d*$/.test(v)));
      const rooms=new Map();
      for(const treeId of stages){
        const res=await fetch('/SchoolManagmentReports/StudentStatistics/GetClassRooms',{method:'POST',headers:headers(),redirect:'error',
          body:new URLSearchParams({schoolId:scope,treeId}),signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])});
        const rows=await res.json();
        check(Array.isArray(rows),'لم تكتمل قائمة الفصول.');
        for(const row of rows){
          if(row.IsDeleted)continue;
          const name=clean(row.Title||row.Name).split(/مقررات العام الدراسي\s*[-–—]\s*|\s+[-–—]\s+/).pop();
          check(name&&/^[1-9]\d*$/.test(row.Id),'لا يوجد معرّف رقمي للفصل.');
          rooms.set(String(row.Id),name);
        }
      }
      return rooms;
    }
    async function classRow(date,signal,id,adjustment=0){
      const sunday=d=>school.shiftDate(d,-school.weekday(d));
      const week=Math.round((Date.parse(sunday(date))-Date.parse(sunday(today)))/604800000)+adjustment;
      const query=new URLSearchParams({SchoolId:scope,classRoomId:id,week,ScheduleDate:sunday(date).replaceAll('-','/')});
      const data=await responseData('/SchoolSchedule/Schedule/GetClassRoomSchedule?'+query,signal,true);
      const table=asDoc(data.html).querySelector('table.schedule-table,table');
      const rows=[...table.rows].filter(r=>clean(r.cells[0]?.textContent).includes(school.weekdays[school.weekday(date)]));
      check(rows.length===1,'لم يتأكد يوم الدراسة.');
      const offsets=new Set();
      for(const anchor of rows[0].querySelectorAll('a[href*="/AttendStudents/" i]')){
        const ticks=[...new URL(anchor.getAttribute('href'),location.origin).searchParams].find(([key])=>key.toLowerCase()==='dateattend')?.[1];
        if(!/^\d{18}$/.test(ticks))continue;
        const ms=Number(BigInt(ticks)-621355968000000000n)/10000-Date.parse(date);
        offsets.add(Math.round(ms/86400000)/7);
      }
      if(!adjustment&&offsets.size===1){
        const [delta]=offsets;
        if(Number.isInteger(delta)&&delta&&Math.abs(delta)<=52)return classRow(date,signal,id,-delta);
      }
      return rows[0];
    }
    async function classDay(date,signal){
      const rows=[await classRow(date,signal,room.value)];
      const lessons=[];
      for(const c of [...rows[0].cells].slice(1)){
        const text=clean(c.textContent);
        if(!text||text.includes('(راحة)'))continue;
        const link=c.querySelector('a[href*="/AttendStudents/View" i]');
        const pending=/بانتظار/.test(text)||c.querySelector('.btn-review-request');
        const recorded=pending?null:/لم يتم الرصد|رصد الحضور/.test(text)?false:link?true:null;
        const l={date,attendance:recorded,pending:!!pending,teacher:'—',subject:attendanceSubject(c)||clean(c.querySelector('select option:checked,a:not([href*="AttendStudents" i])')?.textContent)||'—',
          roll:{classRoomId:room.value,lectureId:String(lessons.length+1)}};
        if(recorded){
          l.view=nativeUrl(link.getAttribute('href'),'View');
          const tick=[...l.view.searchParams].find(([k])=>k.toLowerCase()==='dateattend')?.[1];
          check(validTicks(tick,date),'تاريخ جدول الفصل غير مؤكد.');
          l.roll.studentAttendDateTicks=tick;
        }
        lessons.push(l);
      }
      return lessons;
    }
    function validTicks(value,date){
      if(!/^\d{17,19}$/.test(value))return false;
      // School dates use Riyadh time. Midnight UTC and midnight Riyadh can denote the same day.
      const elapsed=Number(BigInt(value)-621355968000000000n)/10000+3*3600000-Date.parse(date);
      return elapsed>=0&&elapsed<86400000;
    }
    async function readClassDates(signal,update){
      list=[];note='';
      const dates=[];
      for(let d=from.value;d<=until.value;d=school.shiftDate(d,1))if(school.weekday(d)<5)dates.push(d);
      let missed=0,done=0;
      await pool(dates,signal,async date=>{
        try{list.push(...await classDay(date,signal));}catch{missed++;}
        update('جلب جدول الفصل',++done,dates.length);
      });
      signal.throwIfAborted();verify();
      if(missed||!list.some(l=>l.attendance===true)){
        const selected=room.value;
        await load(signal,update,selected);
        return;
      }
      await showReport(signal,update);
    }
    // The dated classroom schedule is authoritative for the attendance link.
    function attendanceSubject(root,fields){
      const label=/^(?:اسم\s+)?(?:المقرر|المادة)(?:\s+الدراسي[ةه]?)?\s*[:：]?\s*/;
      const valid=v=>{
        const s=clean(v).replace(label,'').trim();
        return s.length<=120&&/\p{L}/u.test(s)&&!/^(?:null|undefined|اختر|عرض الحضور|رصد الحضور|تم الرصد|لم يتم الرصد|بانتظار|الحصة|الفصل|التاريخ|اليوم|اسم الطالب)/i.test(s)?s:'';
      };
      for(const k of ['subjectname','subjecttitle','coursename','coursetitle']){
        const name=valid(fields?.get(k));if(name)return name;
      }
      for(const node of root.querySelectorAll('[data-subject-name],[data-course-name],.subject-name,.course-name,.subjectName,.courseName,[name="SubjectName" i],#SubjectName')){
        const name=valid(node.dataset.subjectName||node.dataset.courseName||node.value||node.textContent);
        if(name)return name;
      }
      for(const node of root.querySelectorAll('label,strong,b,span,div,p,dt,th,h5,h6')){
        const text=clean(node.textContent);
        if(!label.test(text)||node.childElementCount>1)continue;
        const name=valid(text)||valid(node.nextElementSibling?.textContent)||valid(node.nextSibling?.nodeValue);
        if(name)return name;
      }
      return '';
    }
    // Never derive a period from the position of a cell (breaks and gaps vary).
    function classLinks(row,date,onApproval,onStatus){
      const links=new Map();
      const normalizeTitle=s=>clean(s).replace(/^الحصة\s*/,'').replace(/[أإآ]/g,'ا').replace(/(?:من\s*)?[٠-٩\d]{1,2}:.*$/,'').trim();
      const clock=node=>{
        const text=clean(node?.textContent).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\u200e\u200f]/g,'');
        const match=text.match(/(\d{1,2}:\d{2}(?::\d{2})?\s*(?:ص|م|am|pm)?)(?=\s*(?:[-–—]|إلى|الى|$))/i);
        if(match&&text.slice(0,match.index).includes(':')&&/\d:\d/.test(text.slice(0,match.index)))return null;
        return match?school.startMinutes(match[1].trim()):null;
      };
      const headings=[...row.closest('table').rows].find(r=>r.cells.length===row.cells.length&&
        [...r.cells].filter(c=>school.ordinals?.some(n=>normalizeTitle(n)===normalizeTitle(c.textContent))).length>=2);
      let position=0;
      for(const cell of row.cells){
        if(!cell.cellIndex||/\(راحة\)/.test(clean(cell.textContent)))continue;
        if(clean(cell.textContent)||cell.querySelector('a[href*="AttendStudents" i]'))position++;
        const title=normalizeTitle(headings?.cells[cell.cellIndex]?.textContent);
        const index=school.ordinals?.findIndex(n=>normalizeTitle(n)===title)??-1;
        if(onStatus&&(clean(cell.textContent)||cell.querySelector('a[href*="AttendStudents" i]'))){
          const text=clean(cell.textContent);
          const slot=String(index<0?position:index+1);
          if(/بانتظار\s*(?:ال)?موافق/.test(text)||cell.querySelector('.btn-review-request'))onStatus(slot,'رصد الحصة بانتظار الموافقة.');
          else if(/لم تبدأ|لم يح[ِن]+ وقت|حصة قادمة/.test(text))onStatus(slot,'لم يبدأ وقت الحصة بعد.');
          else if(/لم يتم الرصد|لم تُ?رصد/.test(text))onStatus(slot,'لم يتم رصد حضور الحصة بعد.');
          else if(!/تم الرصد|عرض الحضور/.test(text)&&!cell.querySelector('.attend-student,.bg-success,.text-success')){
            if(text.includes('رصد الحضور')||cell.querySelector('a[href*="/AttendStudents/IndexDirector" i],.absent-student,.bg-danger,.text-danger'))
              onStatus(slot,'لم يتم رصد حضور الحصة بعد.');
            else onStatus(slot,'لم تظهر حالة الرصد في جدول مدرستي.');
          }
          const start=clock(headings?.cells[cell.cellIndex])??clock(cell);
          if(start!=null&&!/بانتظار/.test(text)&&!cell.querySelector('.btn-review-request')){
            const time=String(Math.floor(start/60)).padStart(2,'0')+':'+String(start%60).padStart(2,'0');
            if(Date.now()<Date.parse(date+'T'+time+':00+03:00'))
              onStatus(slot,'لم يبدأ وقت الحصة بعد. تبدأ الساعة '+time+' بتوقيت الرياض.');
          }
        }
        if(cell.querySelector('.btn-review-request')||/بانتظار/.test(clean(cell.textContent))){
          if(cell.querySelector('.btn-review-request')||/بانتظار\s*(?:ال)?موافق/.test(clean(cell.textContent)))
            onApproval?.(String(index<0?position:index+1),cell);
          continue;
        }
        for(const anchor of cell.querySelectorAll('a[href*="/AttendStudents/" i]')){
          const href=anchor.getAttribute('href');
          const action=href.match(/\/AttendStudents\/(View|IndexDirector)(?:[/?]|$)/i)?.[1];
          if(!action)continue;
          const url=nativeUrl(href,action);
          const q=Object.fromEntries([...url.searchParams].map(([k,v])=>[k.toLowerCase(),v]));
          if(!validTicks(q.dateattend||'',date))continue;
          const recorded=action.toLowerCase()==='view';
          if(recorded&&/لم يتم الرصد/.test(cell.textContent))continue;
          const selected=cell.querySelector('select option:checked,a:not([href*="AttendStudents" i])');
          links.set(url.href,{url,recorded,ticks:q.dateattend,id:q.idschedule||'',slot:index<0?'':String(index+1),position:String(position),
            subject:(studentMode&&attendanceSubject(cell))||clean(selected?.textContent),teacher:clean(cell.querySelector('[data-teacher-name]')?.dataset.teacherName)});
        }
      }
      return [...links.values()];
    }
    function attendanceFields(html){
      const fields=new Map();
      for(const m of String(html).matchAll(/\b(?:var|let|const)\s+(\w+)\s*=\s*(?:['"]([^'"]*)['"]|(\d+)(?=\s*[,;\r\n]|$))/gi))
        fields.set(m[1].toLowerCase(),m[2]??m[3]);
      return fields;
    }
    // Preserve opaque identifiers supplied by the timetable.
    function validSubjectId(value){
      return typeof value==='string'&&/^[\w+\/=.~-]{1,160}$/.test(value)&&
        /[a-z1-9]/i.test(value)&&!/^([-+]\d+|null|undefined|false|true|nan|none|n\/a)$/i.test(value);
    }
    // A missing course is not a missing lesson. View accepts an empty filter;
    // the director form expects the platform's own value, including placeholders.
    const unspecifiedSubject=value=>value==null||/^(?:0*|-\d+|null|undefined)$/i.test(value)&&!validSubjectId(value);
    const sameSubject=(a,b)=>a===b||unspecifiedSubject(a)&&unspecifiedSubject(b);
    async function classLesson(link,id,name,date,signal){
      let page=await responseData(link.url,signal,false,'',!link.recorded);
      let fields=attendanceFields(page.html);
      const names={classroomid:'معرّف الفصل',lectureid:'رقم الحصة',dateattendticks:'تاريخ الحصة',subjectid:'معرّف المادة'};
      const missing=()=>Object.keys(names).filter(k=>k!=='subjectid').filter(k=>!fields.get(k)||fields.get(k)==='0');
      const requireField=(ok,reason)=>{
        if(!ok)throw Object.assign(new Error(reason),{slotReason:reason});
      };
      if(missing().length){
        const first=fields;
        page=await responseData(link.url,signal,false,'',link.recorded);
        fields=attendanceFields(page.html);
        for(const k of Object.keys(names)){
          if(k==='subjectid'&&!validSubjectId(first.get(k)))continue;
          if(!first.get(k)||first.get(k)==='0'||!fields.get(k))continue;
          const sameDay=k==='dateattendticks'&&validTicks(first.get(k),date)&&validTicks(fields.get(k),date);
          requireField(sameDay||first.get(k)===fields.get(k),'تعارض '+names[k]+' بين نسختي الكشف.');
        }
      }
      requireField(!missing().length,'لم تُرجع صفحة الحصة '+missing().map(k=>names[k]).join(' و')+'.');
      const slot=fields.get('lectureid'),subjectId=fields.get('subjectid'),ticks=fields.get('dateattendticks');
      requireField(fields.get('classroomid')===id,'معرّف الفصل في الكشف يختلف عن معرّف الفصل في الجدول.');
      requireField(/^[1-9]\d?$/.test(slot)&&Number(slot)<=24,'رقم الحصة في الكشف غير صالح.');
      requireField(!link.slot||slot===link.slot,'الجدول يشير للحصة '+link.slot+' والكشف للحصة '+slot+'.');
      requireField(validTicks(link.ticks,date)&&validTicks(ticks,date),'تاريخ الكشف لا يوافق اليوم المحدد '+date+'.');
      requireField(validSubjectId(subjectId)||unspecifiedSubject(subjectId),'معرّف المادة في الكشف بصيغة غير مدعومة.');
      if(unspecifiedSubject(subjectId))requireField(link.slot===slot||link.position===slot||!!link.id,'تعذّر تحديد الحصة دون معرّف المادة.');
      const roll={classRoomId:id,subjectId:subjectId??'',lectureId:slot,studentAttendDateTicks:ticks,IdSchedule:link.id};
      return {roll,classLink:link.url.href,attendance:link.recorded,classroom:name,date,
        teacher:link.teacher||'جدول الفصل',subject:(studentMode&&attendanceSubject(asDoc(page.html),fields))||link.subject||fields.get('subjectname')||''};
    }
    async function recoverClasses(lessons,date,signal,update,issues,scanSchool){
      const rooms=new Map();
      for(const issue of issues)if(issue.key)rooms.set(issue.key.split('/')[1],issue.cells[1]);
      for(const l of lessons.values())if(l&&(scanSchool||l.attendance==null))rooms.set(l.roll.classRoomId,l.classroom);
      if(scanSchool){
        try{for(const [id,name] of await classrooms(signal))rooms.set(id,name);}
        catch{signal.throwIfAborted();}
      }
      const recovered=new Map(),blocked=new Set(),jobs=[],diagnostics=new Map();
      let done=0;
      await pool([...rooms],signal,async([id,name])=>{
        try{
          const row=await classRow(date,signal,id);
          const known=new Set([...lessons.values()].filter(l=>l&&l.roll.classRoomId===id&&l.attendance!=null)
            .map(l=>[l.roll.IdSchedule,l.roll.studentAttendDateTicks,l.attendance].join('/')));
          const links=classLinks(row,date);
          for(const issue of issues)if(issue.key?.startsWith(date+'/'+id+'/')){
            const slot=issue.key.split('/')[2];
            if(!links.some(link=>(link.slot||link.position)===slot))diagnostics.set(issue.key,'لم يظهر رابط كشف مؤكد لهذه الحصة في جدول الفصل.');
          }
          for(const link of links){
            if(link.slot&&lessons.get([date,id,link.slot].join('/'))?.attendance!=null)continue;
            if(link.id&&known.has([link.id,link.ticks,link.recorded].join('/')))continue;
            jobs.push({link,id,name});
          }
        }catch{
          signal.throwIfAborted();
          for(const issue of issues)if(issue.key?.startsWith(date+'/'+id+'/'))diagnostics.set(issue.key,'تعذّرت قراءة جدول الفصل لهذا اليوم.');
        }
        update('استكمال البيانات من جداول الفصول',++done,rooms.size);
      });
      done=0;
      await pool(jobs,signal,async({link,id,name})=>{
        try{
          const l=await classLesson(link,id,name,date,signal);
          const key=[date,id,l.roll.lectureId].join('/');
          const previous=lessons.get(key);
          if(previous?.attendance!=null)return;
          if(recovered.has(key))blocked.add(key);
          else recovered.set(key,l);
        }catch(error){
          signal.throwIfAborted();
          const key=[date,id,link.slot||link.position].join('/');
          diagnostics.set(key,error.slotReason||'تعذّر فتح كشف الحصة من جدول الفصل.');
        }
        finally{update('مطابقة كشوف الحضور',++done,jobs.length);}
      });
      verify();signal.throwIfAborted();
      for(const key of blocked){
        recovered.delete(key);
        diagnostics.set(key,'وُجد أكثر من كشف للحصة نفسها.');
      }
      for(const [key,l] of recovered)lessons.set(key,l);
      return {recovered,rooms,diagnostics};
    }
    async function load(signal,update,fallbackRoom='',roomsOnly=false){
      reset();verify();
      check(from.value&&until.value&&from.value<=until.value&&until.value<=today,'حدّد تاريخًا صحيحًا حتى اليوم.');
      if(studentMode){
        const rooms=await classrooms(signal);
        verify();signal.throwIfAborted();
        check(rooms.size,'لم تتوفر فصول في مدرستي.');
        option(room,'اختر الفصل','');
        for(const [id,name] of rooms)option(room,name,id);
        status.textContent='اختر الفصل ثم اضغط جلب الطلاب.';
        return;
      }
      const dates=[];
      for(let d=from.value;d<=until.value;d=school.shiftDate(d,1))dates.push(d);
      if(report&&!fallbackRoom&&!roomsOnly){
        let rooms;
        try{rooms=await classrooms(signal);}catch{signal.throwIfAborted();}
        if(rooms?.size){
          verify();direct=true;
          settings.auto(school.currentSchoolName(scope));
          for(const [id,name] of rooms)option(room,name,id);
          return readClassDates(signal,update);
        }
      }
      const roster=await school.loadTeachers(signal,{temporary:true});
      settings?.auto(roster.schoolName||school.currentSchoolName(scope));
      const jobs=dates.flatMap(date=>roster.teachers.map(t=>({date,t})));
      let done=0,fail=0,skipped=0;
      const lessons=new Map(),issues=[],conflicts=new Set(),missing=[];
      const recordIssue=(teacher,room,slot,why,key,lesson)=>{
        const prep=lesson?.state==='unprepared'?'غير محضّرة':
          ['sync','async','prepared'].includes(lesson?.state)?'محضّرة':'غير مؤكدة';
        issues.push({cells:[teacher,room||'—',slot||'—',prep,why],key});
      };
      await pool(jobs,signal,async({date,t})=>{
        verify();
        let day=await school.readRollDay(t,date,signal);
        if(!day||day.periods.some(l=>l&&!l.roll)){
          signal.throwIfAborted();
          const retry=await school.readRollDay(t,date,signal);
          if(retry&&(!day||retry.periods.filter(l=>l?.roll).length>=day.periods.filter(l=>l?.roll).length))day=retry;
        }
        if(!day){
          fail++;
          if(copy)missing.push(t);
        }
        for(const [index,l] of (day?.periods||[]).entries()){
          if(!l)continue;
          if(!l.roll){
            skipped++;
            if(copy)recordIssue(t.name,l.classroom,index+1,'لم تتأكد بيانات ربط الحصة بكشف الحضور',l.rollRoomId?[date,l.rollRoomId,index+1].join('/'):null,l);
            continue;
          }
          const key=[date,l.roll.classRoomId,l.roll.lectureId].join('/');
          if(lessons.has(key)){
            const previous=lessons.get(key);
            if(!conflicts.has(key)){
              conflicts.add(key);skipped++;
              if(copy)recordIssue(previous.teacher+' / '+t.name,l.classroom,l.roll.lectureId,'تكرّر الفصل والحصة في أكثر من جدول',key);
            }
            lessons.set(key,null);continue;
          }
          lessons.set(key,{...l,date,teacher:t.name,owner:t});
        }
        update('قراءة جداول المعلمين',++done,jobs.length);
      });
      verify();signal.throwIfAborted();
      if(missing.length){
        update('التحقق من صفحة جدول المعلم',0,missing.length);
        let checked=0;
        await school.retryDay(missing,from.value,signal,(row,i)=>{
          const teacher=missing[i].name;
          if(!row||row.error||!row.periods?.some(Boolean)&&!row.empty&&!row.coveredAbsence)
            recordIssue(teacher,'','','تعذّرت قراءة جدول اليوم من التقويم وصفحة المعلم');
          else{
            fail--;
            row.periods?.forEach((lesson,index)=>{
              if(!lesson||school.breakPeriod(row,index,lesson))return;
              skipped++;
              recordIssue(teacher,lesson.classroom,index+1,'لم يتأكد كشف الحصة من جدول الفصل',null,lesson);
            });
          }
          update('التحقق من صفحة جدول المعلم',++checked,missing.length);
        });
      }
      let restored=0;
      if(copy&&(missing.length||skipped||roster.incomplete||[...lessons.values()].some(l=>l?.attendance==null))){
        const {recovered,rooms,diagnostics}=await recoverClasses(lessons,from.value,signal,update,issues,
          missing.length>0||roster.incomplete||issues.some(issue=>!issue.key));
        restored=recovered.size;
        // Name matching reconciles diagnostics only. Never create a writable slot by name.
        const roomKey=name=>clean(name).split(/\s+[-–]\s+/).pop().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[أإآ]/g,'ا').replace(/\s+/g,'');
        const ids=new Map();
        for(const [id,name] of rooms){
          const k=roomKey(name);
          if(!ids.has(k))ids.set(k,new Set());
          ids.get(k).add(id);
        }
        for(let i=issues.length-1;i>=0;i--){
          const {cells,key}=issues[i],matches=ids.get(roomKey(cells[1]));
          const resolved=key||(!key&&cells[1]!=='—'&&matches?.size===1?[from.value,...matches,cells[2]].join('/'):'');
          if(recovered.has(resolved)){issues.splice(i,1);skipped--;}
          else if(diagnostics.has(resolved))cells[4]=diagnostics.get(resolved);
          else if(!key&&lessons.get(resolved)?.attendance!=null)cells[4]='يوجد كشف للفصل في هذه الحصة. تعذّرت مطابقة المعلم.';
        }
      }
      list=[...lessons.values()].filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date)||a.roll.lectureId-b.roll.lectureId);
      note=[roster.incomplete?'قائمة المعلمين جزئية':'',fail?'جداول تعذرت قراءتها على مستوى المدرسة '+fail:'',skipped?'حصص لم تتأكد بياناتها في المدرسة '+skipped:''].filter(Boolean).join(' · ');
      if(copy&&(note||restored)){
        const summary=el('summary',[restored?'حصص استُكملت من جداول الفصول ('+restored+')':'',roster.incomplete?'قائمة المعلمين جزئية':'',fail?'جداول لم تُقرأ ('+fail+')':'',skipped?'حصص مستبعدة ('+skipped+')':'','عرض التفاصيل'].filter(Boolean).join('  ·  '));
        coverageBox.append(summary,el('p','تشمل الملاحظات المدرسة كاملة. لا تدخل الحصص غير المؤكدة في التعميم.'));
        if(issues.length){
          const table=ui.table(['المعلم','الفصل','الحصة','التحضير','سبب الاستبعاد'],issues.map(issue=>issue.cells));
          table.style.cssText='min-width:0;table-layout:fixed;width:100%;overflow-wrap:anywhere';
          coverageBox.append(table);
        }
        p.body.insertBefore(coverageBox,results);
      }
      check(list.length,'لم تتوفر حصص قابلة للقراءة. '+(copy?'':note));
      for(const [id,name] of new Map(list.map(l=>[l.roll.classRoomId,l.classroom])))option(room,name,id);
      if(copy){room.insertBefore(new Option('كل الفصول', 'all'),room.firstChild);room.selectedIndex=allClasses.checked?0:1;}
      if(fallbackRoom){room.value=fallbackRoom;check(room.value,'تعذرت مطابقة الفصل في جداول المعلمين.');}
      room.onchange();
      if(roomsOnly)return;
      if(report)return showReport(signal,update);
      status.textContent ||= 'اختر الفصل ثم اعرض الكشف.';
    }
    const headers=()=>({'X-Requested-With':'XMLHttpRequest',RequestVerificationToken:document.querySelector('#csrfid')?.value||document.querySelector('[name="__RequestVerificationToken"]')?.value||''});
    const responseData=async(url,signal,post=false,token='',fullPage=false)=>{
      verify();
      const h=fullPage?{}:headers();
      if(token)h.RequestVerificationToken=token;
      if(post)h['Content-Type']='application/x-www-form-urlencoded; charset=UTF-8';
      const res=await fetch(url,{method:post?'POST':'GET',headers:h,redirect:'error',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
      check(res.ok,'تعذر جلب الكشف من مدرستي.');
      const raw=await res.text();
      try{return JSON.parse(raw);}catch{return {html:raw};}
    };
    const asDoc=html=>new DOMParser().parseFromString(html||'','text/html');
    const nativeUrl=(href,action)=>{
      check(href,'لم توفر مدرستي رابط الرصد.');
      const u=new URL(href.replaceAll('&amp;','&'),location.origin);
      check(u.origin===location.origin&&u.pathname.toLowerCase().startsWith(root.toLowerCase())&&u.pathname.split('/')[3].toLowerCase()===action.toLowerCase(),'رابط رصد غير مطابق.');
      return u;
    };
    function viewPath(l){
      return root+'View/'+encodeURIComponent(scope)+'?'+new URLSearchParams({IdSchedule:l.roll.IdSchedule,dateAttend:l.roll.studentAttendDateTicks});
    }
    // Keep the platform's full URLs, including teacherId and lectureClassId.
    async function directorPath(l,signal){
      if(l.classLink&&!l.attendance)return l.classLink;
      const views=new Set();
      let needsApproval=false;
      const {classRoomId,lectureId,IdSchedule}=l.roll;
      try{
        const row=await classRow(l.date,signal,classRoomId);
        const available=classLinks(row,l.date,(slot,cell)=>{
          const ids=[...cell.querySelectorAll('a[href*="/AttendStudents/" i]')].map(a=>
            [...new URL(a.getAttribute('href'),location.origin).searchParams].find(([k])=>k.toLowerCase()==='idschedule')?.[1]).filter(Boolean);
          if(ids.length&&IdSchedule?ids.includes(String(IdSchedule)):slot===lectureId)needsApproval=true;
        });
        const exact=available.filter(link=>
          (!link.slot||link.slot===lectureId)&&
          (link.slot===lectureId||link.id&&link.id===IdSchedule));
        // Position only locates a candidate. director() validates all four fields.
        const links=exact.length?exact:available.filter(link=>!link.slot&&link.position===lectureId&&link.recorded===l.attendance);
        const direct=links.filter(link=>!link.recorded);
        if(direct.length===1)return direct[0].url.href;
        if(links.length===1&&links[0].recorded)views.add(links[0].url.href);
      }catch(error){signal.throwIfAborted();verify();}
      if(l.attendance){
        if(l.classLink)views.add(l.classLink);
        else if(IdSchedule&&!views.size)views.add(viewPath(l));
      }
      for(const href of views){
        const view=await responseData(href,signal,false,"",true);
        const links=new Set([...asDoc(view.html).querySelectorAll('a[href*="/AttendStudents/IndexDirector" i]')]
          .map(a=>a.getAttribute('href')));
        if(links.size===1)return [...links][0];
      }
      if(needsApproval)throw new Error('تحتاج موافقة');
      return null;
    }
    async function director(l,signal){
      const path=await directorPath(l,signal);
      check(path,'لم يظهر رابط '+(l.attendance?'التعديل':'الرصد')+' لهذه الحصة في مدرستي.');
      const page=await responseData(nativeUrl(path,'IndexDirector'),signal,false,'',true);
      const vars=attendanceFields(page.html);
      const url=nativeUrl(vars.get('getattendstudentsurl'),'GetAttendStudents');
      for(const key of ['classRoomId','subjectId','lectureId','studentAttendDateTicks','lectureClassId']){
        const value=vars.get(({studentAttendDateTicks:'dateattendticks',lectureClassId:'lectureclassidval'})[key]||key.toLowerCase());
        if(key!=='lectureClassId'){
          const label={classRoomId:'الفصل',subjectId:'المادة',lectureId:'رقم الحصة',studentAttendDateTicks:'تاريخ الحصة'}[key];
          const matches=key==='studentAttendDateTicks'
            ?validTicks(value,l.date)&&validTicks(l.roll[key],l.date)
            :key==='subjectId'?sameSubject(value,l.roll.subjectId):value&&value===String(l.roll[key]);
          check(matches,'تعذّرت مطابقة '+label+' بين نموذج المدير والجدول.');
        }
        url.searchParams.set(key,value||'');
      }
      url.searchParams.set('sortBy','asc');
      const directorDoc=asDoc(page.html);
      if(!copy)l.subject=attendanceSubject(directorDoc,vars)||l.subject;
      const token=directorDoc.querySelector('[name="__RequestVerificationToken"],#csrfid')?.value;
      const data=await responseData(url,signal,true,token);
      const doc=asDoc(data.html);
      const form=doc.querySelector('form#SaveAttendStudents,form#UpdateAttendStudents');
      if(mode==='editRoll')l.subject=attendanceSubject(doc)||l.subject;
      check(form&&!(Number(data.totalPages)>1),'لم توفر مدرستي نموذج مدير كاملًا.');
      check((form.id==='UpdateAttendStudents')===(l.attendance===true),'تغيّر رصد الحصة. أعد الجلب.');
      const students=new Map();
      for(const row of form.querySelectorAll('tr.attend-row')){
        const field=key=>row.querySelector('input[name$=".'+key+'"]')?.value;
        const id=row.dataset.studentId||field('StudentId'),name=clean(row.dataset.studentName||field('StudentName'));
        const radio=row.querySelector('input[name$=".AttendStatusId"]');
        const index=radio?.name.match(/^List\[(\d+)\]/)?.[1];
        const selected=row.querySelector('input[name$=".AttendStatusId"]:checked')?.value;
        const code=['P','E','A','L','LE',null,'ED'][form.id==='UpdateAttendStudents'&&row.dataset.oldStatus?row.dataset.oldStatus:selected];
        check(id&&name&&index!=null&&!students.has(id),'تعذّر تحديد هوية طالب في نموذج المدير.');
        students.set(id,{id,name,index,code,talent:row.dataset.isTalented||field('IsTalented')||'False',stars:row.dataset.oldStars||field('Stars')||'0'});
      }
      check(new Set([...students.values()].map(s=>s.index)).size===students.size,'ترقيم الطلاب غير متطابق.');
      const hidden=form.querySelectorAll('input[name$=".StudentId"]').length;
      check(students.size&&(!hidden||hidden===students.size),'تعذرت قراءة أسماء الطلاب من الكشف.');
      return {students,form,token};
    }
    async function read(l,signal,edit){
      if(edit)return director(l,signal);
      if(l.view){
        const view=await responseData(l.view,signal);
        const fields=attendanceFields(view.html);
        check(fields.get('classroomid')===l.roll.classRoomId&&validTicks(fields.get('dateattendticks'),l.date)&&(validSubjectId(fields.get('subjectid'))||unspecifiedSubject(fields.get('subjectid')))&&/^[1-9]\d?$/.test(fields.get('lectureid')),'تعذّرت مطابقة بيانات كشف الفصل.');
        l.roll.subjectId=fields.get('subjectid');
        if(report)l.subject=attendanceSubject(asDoc(view.html),fields)||l.subject;
        l.roll.lectureId=fields.get('lectureid');
        l.roll.studentAttendDateTicks=fields.get('dateattendticks');
      }
      const {classRoomId,subjectId,lectureId,studentAttendDateTicks}=l.roll;
      const params=new URLSearchParams({classRoomId,subjectId:unspecifiedSubject(subjectId)?'':subjectId,lectureId,studentAttendDateTicks,attendStatusId:'',studentName:''});
      const students=new Map();
      let pages=1;
      for(let page=1;page<=pages;page++){
        params.set('pageNumber',page);
        const data=await responseData(root+'GetAttendStudentsForView?'+params,signal,true);
        check(data.html,'لم توفر مدرستي كشفًا لهذه الحصة.');
        const doc=new DOMParser().parseFromString(data.html,'text/html');
        pages=Math.max(pages,Number(data.totalPages)||1,...[...doc.querySelectorAll('#attendViewPager [data-page],.pagination [data-page]')].map(n=>Number(n.dataset.page)||0));
        check(Number.isSafeInteger(pages)&&pages<=40,'عدد صفحات الكشف غير مؤكد.');
        for(const [key,s] of parse(doc,false).students){
          check(!students.has(key),'تكررت أسماء أو صفحات في كشف الحصة.');
          students.set(key,s);
        }
      }
      return {students};
    }
    async function sourceSheet(l,signal){
      if(!copy)return read(l,signal,true);
      try{return await read(l,signal,false);}
      catch(error){
        signal.throwIfAborted();
        if(!/تعذر جلب الكشف|لم توفر مدرستي|تعذرت قراءة أسماء/.test(error.message))throw error;
        // A recorded source needs only a verified view, not editing privileges.
        const row=await classRow(l.date,signal,l.roll.classRoomId);
        const views=classLinks(row,l.date).filter(a=>a.recorded&&
          (a.slot?a.slot===l.roll.lectureId:a.id&&a.id===l.roll.IdSchedule||a.position===l.roll.lectureId));
        if(views.length===1){
          const view=await responseData(views[0].url,signal);
          const fields=attendanceFields(view.html);
          if(fields.get('classroomid')===l.roll.classRoomId&&fields.get('lectureid')===l.roll.lectureId&&
             sameSubject(fields.get('subjectid'),l.roll.subjectId)&&validTicks(fields.get('dateattendticks'),l.date)){
            const doc=asDoc(view.html);
            if(doc.querySelector('#attendViewTable tbody tr')&&!doc.querySelector('#attendViewPager,.pagination,[rel=next]')&&!(view.totalPages>1))
              return parse(doc,false);
            const roll={...l.roll,studentAttendDateTicks:fields.get('dateattendticks')};
            try{return await read({...l,roll,view:null},signal,false);}
            catch(e){
              signal.throwIfAborted();
              if(!/تعذر جلب الكشف|لم توفر مدرستي|تعذرت قراءة أسماء/.test(e.message))throw e;
            }
          }
        }
        return read(l,signal,true);
      }
    }
    function matchTarget(target,wanted){
      const matched=new Map();
      for(const [key,item] of wanted){
        const ids=key.startsWith('name:')?[...target.students].filter(([,s])=>s.name===item.name).map(([id])=>id):[key];
        check(ids.length===1&&!matched.has(ids[0]),'قائمة الطلاب مختلفة أو الاسم مكرر. أوقف التعميم.');
        matched.set(ids[0],item);
      }
      return matched;
    }
    async function confirmSlot(l,signal){
      verify();
      if(l.classLink){
        const row=await classRow(l.date,signal,l.roll.classRoomId);
        const links=classLinks(row,l.date).filter(link=>link.url.href===l.classLink&&link.recorded===l.attendance);
        check(links.length===1,'تغيّر رابط الحصة في جدول الفصل. أعد الجلب.');
        const fresh=await classLesson(links[0],l.roll.classRoomId,l.classroom,l.date,signal);
        check(JSON.stringify(fresh.roll)===JSON.stringify(l.roll),'تغيّر كشف الفصل بعد المراجعة.');
        return;
      }
      const day=await school.readRollDay(l.owner,l.date,signal);
      const current=day?.periods?.[Number(l.roll.lectureId)-1];
      check(current?.roll&&JSON.stringify(current.roll)===JSON.stringify(l.roll)&&current.attendance===l.attendance,'تغيّر جدول الحصة أو حالة رصدها. أعد الجلب.');
    }
    async function showReport(signal,update){
      const all=filtered(),recorded=all.filter(l=>l.attendance===true);
      const unknown=all.filter(l=>l.attendance==null).length;
      let failed=0,done=0;
      const people=new Map();
      await pool(recorded,signal,async l=>{
        try{
          let sheet;
          try{sheet=await read(l,signal,false);}
          catch(e){
            signal.throwIfAborted();
            if(!/تعذر جلب الكشف|لم توفر مدرستي|تعذرت قراءة أسماء/.test(e.message))throw e;
            sheet=await read(l,signal,true);
          }
          const names=new Map();
          for(const s of sheet.students.values()){
            check(s.code&&(!names.has(s.name)||(names.get(s.name)&&s.id)),'قراءة جزئية');
            names.set(s.name,s.id);
          }
          for(const s of sheet.students.values()){
            const key=s.id?'id:'+s.id:'name:'+s.name;
            if(!people.has(key))people.set(key,{name:s.name,id:s.id,rows:[],marks:new Map()});
            people.get(key).marks.set(l,s.code);
            if(['A','E','ED'].includes(s.code))people.get(key).rows.push([s.name,l.date,l.roll.lectureId,l.subject||'—',l.teacher,labels[s.code]]);
          }
        }catch{failed++;}
        update('قراءة كشوف الرصد',++done,recorded.length);
      });
      verify();signal.throwIfAborted();
      const coverage=['كشوف مؤكدة للفصل '+(done-failed)+' من '+all.length,'غير مرصودة '+(all.length-recorded.length-unknown),'غير مؤكدة أو متعذرة '+(unknown+failed)].filter(Boolean).join(' · ');
      check(people.size,'لا تتوفر كشوف مؤكدة. '+coverage+' '+note);
      const students=[...people.values()].sort((a,b)=>a.name.localeCompare(b.name,'ar'));
      const filters=el('div',null,{class:'toolbar'}),output=el('div');
      const pick=mode==='byStudent'?select('الطالب',filters):null;
      if(pick)students.forEach((s,i)=>{
        const repeated=students.some(other=>other!==s&&other.name===s.name);
        const extra=repeated?(s.id?' · …'+s.id.slice(-4):' · غير متحقق'):'';
        option(pick,s.name+' · '+room.selectedOptions[0].text+extra+' ('+s.rows.length+')',i);
      });
      const draw=()=>{
        const selected=pick?[students[Number(pick.value)]]:students;
        const rows=selected.flatMap(s=>s.rows.sort((a,b)=>a[1].localeCompare(b[1])||a[2]-b[2]));
        const caption=[room.selectedOptions[0].text,pick?selected[0].name:'',from.value+' — '+until.value].filter(Boolean).join(' · ');
        output.replaceChildren(el('h2',caption),el('p',coverage),el('p','الطلاب الغائبون '+selected.filter(s=>s.rows.length).length+' · حالات الغياب في الحصص المقروءة '+rows.length));
        if(!pick){
          for(const date of [...new Set(all.map(l=>l.date))].sort()){
            const day=all.filter(l=>l.date===date).sort((a,b)=>a.roll.lectureId-b.roll.lectureId);
            const headers=['الطالب',...day.map(l=>'الحصة '+l.roll.lectureId)];
            const grid=ui.table(headers,selected.map(s=>[s.name,...day.map(l=>{
              const code=s.marks.get(l);
              return labels[code]||(l.pending?'بانتظار الموافقة':l.attendance===false?'غير مرصودة':'غير مؤكدة');
            })]));
            for(const tr of grid.querySelectorAll('tbody tr')){
              for(const cell of [...tr.cells].slice(1)){
                const text=cell.textContent;
                cell.style.cssText='text-align:center;font-weight:600;color:'+
                  (text==='حاضر'?'#116747':text.startsWith('غائب')?'#b42318':text.startsWith('متأخر')?'#945000':'#526575');
              }
            }
            output.append(el('h3',school.weekdays[school.weekday(date)]+' · '+date),grid);
          }
        }else{
          const student=selected[0],days=new Map(),slots=new Set();
          for(let d=from.value;d<=until.value;d=school.shiftDate(d,1)){
            if(school.weekday(d)<5)days.set(d,new Map());
          }
          for(const lesson of all){
            const slot=Number(lesson.roll.lectureId);
            if(!days.has(lesson.date))days.set(lesson.date,new Map());
            const day=days.get(lesson.date);
            day.set(slot,[...(day.get(slot)||[]),lesson]);
            slots.add(slot);
          }
          const order=[...slots].sort((a,b)=>a-b);
          const daily=[...days.keys()].sort().map(date=>[
            school.weekdays[school.weekday(date)]+' · '+date+(days.get(date).size?'':' · لا تتوفر بيانات'),
            ...order.map(slot=>{
              const box=el('div',null,{style:'text-align:center'});
              for(const lesson of days.get(date).get(slot)||[]){
                const code=student.marks.get(lesson);
                const state=labels[code]||(lesson.pending?'بانتظار الموافقة':lesson.attendance===false?'غير مرصودة':'غير مؤكدة');
                const color=code==='P'?'#116747':state.startsWith('غائب')?'#b42318':state.startsWith('متأخر')?'#945000':'#526575';
                box.append(el('div',lesson.subject||lesson.subjectTitle||'—'),el('strong',state,{style:'color:'+color}));
              }
              return box.childElementCount?box:'—';
            })
          ]);
          output.append(ui.table(['اليوم والتاريخ',...order.map(n=>'الحصة '+n)],daily));
        }
        if(note)output.append(el('small',note));
      };
      if(pick)pick.onchange=draw;
      filters.append(btn('طباعة أو حفظ PDF',()=>{try{verify();layout.print(ui,title,output,mode,settings);}catch(e){status.textContent=globalThis.TaqareeriAlertText(e.message);}}));
      results.append(filters,output);draw();status.textContent='';
      
    }
    const snapshot=sheet=>JSON.stringify([...sheet.students.values()].map(s=>[s.id||'name:'+s.name,s.name,s.code]).sort((a,b)=>a[0].localeCompare(b[0])));
    async function verifySaved(l,fresh,wanted,stop){
      const expected=matchTarget(fresh,wanted);
      for(let attempt=0;attempt<3;attempt++){
        try{
          if(attempt)await new Promise(resolve=>setTimeout(resolve,attempt*500));
          stop.throwIfAborted();verify();
          let after;
          if((studentMode||mode==='editRoll')&&attempt===1)after=await director({...l,attendance:true},stop);
          else if(attempt<2)after=await read(studentMode?{...l,roll:{...l.roll}}:l,stop,false);
          else{
            // Saving can replace the original schedule link and its date representation.
            let recorded;
            if(l.owner){
              const day=await school.readRollDay(l.owner,l.date,stop);
              const current=day?.periods?.[Number(l.roll.lectureId)-1];
              if(current?.attendance===true&&current.roll&&validTicks(current.roll.studentAttendDateTicks,l.date))
                recorded={...current,date:l.date,owner:l.owner};
            }
            if(!recorded){
              const row=await classRow(l.date,stop,l.roll.classRoomId);
              const links=classLinks(row,l.date).filter(a=>a.recorded&&
                (a.slot?a.slot===l.roll.lectureId:a.position===l.roll.lectureId||a.id&&a.id===l.roll.IdSchedule));
              check(links.length===1,'لم يظهر رابط وحيد للكشف المرصود في جدول الفصل.');
              recorded=await classLesson(links[0],l.roll.classRoomId,l.classroom,l.date,stop);
            }
            check(['classRoomId','lectureId'].every(k=>recorded.roll[k]===l.roll[k])&&sameSubject(recorded.roll.subjectId,l.roll.subjectId),'تغيّرت بيانات الفصل أو الحصة أو المادة.');
            if(mode==='editRoll'){
              try{after=await read(recorded,stop,false);}
              catch(error){
                stop.throwIfAborted();
                const url=recorded.view||l.view;
                if(!url)throw error;
                const view=await responseData(url,stop);
                const fields=attendanceFields(view.html),doc=asDoc(view.html);
                if(fields.get('classroomid')!==l.roll.classRoomId||fields.get('lectureid')!==l.roll.lectureId||
                  !validTicks(fields.get('dateattendticks'),l.date)||!sameSubject(fields.get('subjectid'),l.roll.subjectId)||
                  !doc.querySelector('#attendViewTable tbody td'))throw error;
                after=parse(doc,false);
              }
            }else after=copy?await sourceSheet(recorded,stop):await read(recorded,stop,false);
          }
          check(after.students.size===fresh.students.size,'كشف غير مكتمل');
          for(const [id,item] of expected){
            const sameName=[...after.students.values()].filter(s=>!s.id&&s.name===item.name);
            const unique=[...fresh.students.values()].filter(s=>s.name===item.name).length===1;
            const found=after.students.get(id)??(unique&&sameName.length===1?sameName[0]:null);
            check(found?.name===item.name&&found.code===item.code,'لم تتطابق الحالات.');
          }
          return;
        }catch(error){
          stop.throwIfAborted();verify();
          if(attempt===2)throw new Error('تعذّر تأكيد الرصد من الكشف المحدّث. '+(globalThis.TaqareeriAlertText(error.message)||'راجع الحصة في مدرستي.'));
        }
      }
    }
    async function commit(l,before,wanted,why,stop,all,entry){
      await confirmSlot(l,stop);
      const fresh=await read(l,stop,true);
      check(snapshot(fresh)===before,'تغير الكشف بعد المعاينة.');
      for(const {url,body,token} of plan(fresh,matchTarget(fresh,wanted),all,why)){
        verify();stop.throwIfAborted();
        const h=headers();
        if(token)h.RequestVerificationToken=token;
        if(entry)entry.pending={students:fresh.students};
        const res=await fetch(url,{method:'POST',body,headers:h,redirect:'error',signal:AbortSignal.any([stop,AbortSignal.timeout(15000)])});
        check(res.ok,'لم تقبل المنصة الطلب.');
        const reply=await res.json();
        if(entry&&reply?.result?.status===false)entry.pending=null;
        if(entry&&reply?.result?.status===true)entry.pending.accepted=true;
        check(reply?.result?.status===true,reply?.result?.msg||'لم تؤكد المنصة الحفظ.');
      }
      await verifySaved(l,fresh,wanted,stop);
    }
    async function copySheets(signal,update){
      check(list.length&&period.value,'اختر حصة مصدر مرصودة أولًا.');
      const day=from.value,slot=period.value;
      const groups=new Map();
      for(const l of list){
        const id=l.roll.classRoomId;
        if(room.value!=='all'&&room.value!==id)continue;
        check(l.date===day,'تغيّر التاريخ. أعد جلب الفصول.');
        if(!groups.has(id))groups.set(id,{name:l.classroom,lessons:[]});
        groups.get(id).lessons.push(l);
      }
      const all=[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true}));
      const box=()=>el('div',null,{class:'rc-box'});
      const line=()=>el('div',null,{class:'rc-line'});
      const tag=text=>el('span',text,{class:'rc-tag'});
      const warning=text=>el('div',text,{class:'rc-warn'});
      const reasonCell=text=>text==='تحتاج موافقة'?warning(text):text;
      const message=e=>globalThis.TaqareeriAlertText(e.message)||'تعذرت القراءة';
      let done=0;
      async function loadSource(g,source,signal){
        const sheet=await sourceSheet(source,signal);
        const wanted=new Map();
        for(const [id,s] of sheet.students){
          check(['P','A'].includes(s.code),'توجد حالة خاصة أو غير مؤكدة في المصدر');
          wanted.set(id,{name:s.name,code:s.code});
        }
        check(wanted.size,'الكشف فارغ');
        Object.assign(g,{source,wanted,original:snapshot(sheet)});
        g.error=null;
      }
      await pool(all,signal,async g=>{
        try{
          let source=g.lessons.find(l=>l.roll.lectureId===slot);
          if(source?.attendance!==true){
            const id=g.lessons[0].roll.classRoomId;
            const row=await classRow(day,signal,id);
            const links=classLinks(row,day).filter(a=>a.recorded&&(a.slot||a.position)===slot);
            check(links.length===1,'لم يظهر كشف مرصود للحصة المختارة في جدول الفصل.');
            const found=await classLesson(links[0],id,g.name,day,signal);
            check(found.roll.lectureId===slot,'رقم الحصة لا يطابق اختيارك.');
            g.lessons=g.lessons.filter(l=>l!==source);
            g.lessons.push(found);
            source=found;
          }
          check(source?.attendance===true,'حصة المصدر غير مرصودة أو غير متاحة');
          await loadSource(g,source,signal);
        }catch(e){
          signal.throwIfAborted();verify();
          g.error=message(e);
          g.needsAlternative=true;
          g.alternatives=g.lessons.filter(l=>l.attendance===true&&l.roll.lectureId!==slot)
            .sort((a,b)=>Number(a.roll.lectureId)-Number(b.roll.lectureId));
          for(const candidate of g.alternatives){
            try{
              await loadSource(g,candidate,signal);
              g.automatic=true;
              break;
            }catch(error){signal.throwIfAborted();verify();g.error=message(error);}
          }
        }
        update('قراءة حصص المصدر',++done,all.length);
      });
      verify();signal.throwIfAborted();
      const form=el('div'),review=el('div'),tools=box(),top=line(),choices=[];
      const counter=tag(''),bar=el('div',null,{class:'rc-tools'});
      top.append(el('h3','الحصة '+slot+' · '+day),counter);
      const reason=ui.field(bar,'سبب الرصد أو التعديل في مدرستي','input',{maxlength:'160',placeholder:'أدخل سبب التعميم'});
      const refresh=()=>{
        review.replaceChildren();
        const selected=choices.filter(c=>c.input.checked);
        counter.textContent='الفصول المحددة '+new Set(selected.map(c=>c.g)).size+' من '+all.length+' · الحصص '+selected.length+' · استبدال رصد سابق '+selected.filter(c=>c.l.attendance).length;
      };
      let selection='new';
      const selectedByMode=l=>selection==='all'||(selection==='new'&&l.attendance===false)||(selection==='edit'&&l.attendance===true);
      const choose=kind=>{
        selection=kind;
        for(const c of choices)c.input.checked=selectedByMode(c.l);
        refresh();
      };
      const actions=el('div',null,{class:'rc-tools'});
      actions.append(btn('تحديد كل الحصص غير المرصودة',()=>choose('new')),btn('تحديد المرصودة للتعديل فقط',()=>choose('edit')),btn('كل الحصص بما فيها المرصودة',()=>choose('all')),btn('مسح التحديد',()=>choose('none')));
      tools.append(top,actions,el('small','التحديد الافتراضي يحافظ على الرصد السابق. لتعديله، حدّد الحصص المرصودة وراجع الفروقات قبل الحفظ.'),bar);
      form.append(tools);

      function renderGroup(g,card){
        const heading=line();
        card.replaceChildren(heading);
        heading.append(el('h3',g.name));
        if(g.needsAlternative){
          const alternatives=g.alternatives;
          if(alternatives.length){
            const label=el('label','مصدر بديل لهذا الفصل ');
            const picker=el('select',null,{class:'rc-alternative'});
            option(picker,'اختر حصة مرصودة','');
            for(const l of alternatives)option(picker,'الحصة '+l.roll.lectureId+' · '+(l.subject||l.teacher),l.roll.lectureId);
            picker.value=g.source?.roll.lectureId||'';
            label.append(picker);heading.append(label);
            if(g.automatic)heading.append(tag('اختيار تلقائي · الحصة '+picker.value));
            picker.onchange=()=>{
              g.automatic=false;
              const source=alternatives.find(l=>l.roll.lectureId===picker.value);
              for(let i=choices.length-1;i>=0;i--)if(choices[i].g===g)choices.splice(i,1);
              Object.assign(g,{source:null,wanted:null,original:null,error:'اختر حصة مصدر بديلة.'});
              refresh();
              if(!source){renderGroup(g,card);return;}
              p.run(async stop=>{
                try{
                  await loadSource(g,source,stop);
                  stop.throwIfAborted();verify();
                  status.textContent='تم اختيار الحصة '+source.roll.lectureId+' مصدرًا لفصل '+g.name+' فقط.';
                }catch(e){
                  g.source=null;g.error=message(e);
                  stop.throwIfAborted();
                }finally{renderGroup(g,card);refresh();}
              });
            };
          }else card.append(warning('لا توجد حصة بديلة مرصودة لهذا الفصل.'));
        }
        if(g.error){card.append(warning('مستبعد · '+g.error));return;}
        const students=[...g.wanted.values()],absent=students.filter(s=>s.code==='A');
        heading.append(tag('حاضر '+(students.length-absent.length)+' · غائب '+absent.length));
        const grid=el('div',null,{class:'rc-grid'});
        for(const l of g.lessons){
          if(l===g.source){
            const sourceCard=el('div',null,{class:'rc-slot rc-source'});
            const info=el('div');
            info.append(el('strong','الحصة '+l.roll.lectureId+' · '+(l.subject||l.teacher)),el('small','حصة المصدر · لن تتغيّر'));
            sourceCard.append(info);
            grid.append(sourceCard);
            continue;
          }
          const label=el('label',null,{class:'rc-slot'}),input=el('input',null,{type:'checkbox'});
          const desc=el('div');
          desc.append(el('strong','الحصة '+l.roll.lectureId+' · '+(l.subject||l.teacher)),
            el('small',l.attendance===true?'استبدال الرصد الحالي':l.attendance===false?'غير مرصودة':'حالة الرصد غير مؤكدة',{class:l.attendance===false?'':'rc-old'}));
          label.append(input,desc);grid.append(label);
          if(l.attendance==null)input.disabled=true;
          else {input.checked=selectedByMode(l);choices.push({g,l,input});}
        }
        const details=el('details');
        details.append(el('summary','كشف المصدر · '+g.source.teacher+' · '+students.length+' طالب'));
        details.ontoggle=()=>{if(details.open&&!details.querySelector('table'))details.append(ui.table(['الطالب','حالة المصدر'],[...absent,...students.filter(s=>s.code==='P')].map(s=>[s.name,labels[s.code]])));};
        card.append(grid,details);
        if(grid.children.length===1)card.append(warning('لا توجد حصص أخرى في هذا اليوم.'));
      }
      // Keep the review order and avoid moving a card while the user edits it.
      const priority=g=>g.alternatives?.length?(g.error?2:1):0;
      const displayOrder=[...all].sort((a,b)=>priority(b)-priority(a));
      for(const g of displayOrder){
        const card=box();
        form.append(card);
        renderGroup(g,card);
      }
      form.onchange=reason.oninput=refresh;
      choose('new');
      const prepare=(retry=null)=>p.run(async(sig,progress)=>{
        verify();review.replaceChildren();
        const why=reason.value.trim(),selected=retry||choices.filter(c=>c.input.checked);
        check(selected.length,'حدّد الحصص المراد تعميم الرصد عليها.');
        check(why,'اكتب سبب الرصد أو التعديل.');
        let checked=0;
        const plans=[],failed=[];
        await pool(selected,sig,async entry=>{
          const {g,l}=entry;
          try{
            if(entry.pending){
              try{
                await verifySaved(l,entry.pending,g.wanted,sig);
                entry.pending=null;
                return;
              }catch(error){
                sig.throwIfAborted();verify();
                if(entry.pending.accepted)throw error;
                // Only retry a write when the original roster and slot are still unchanged.
                try{await confirmSlot(l,sig);}catch{sig.throwIfAborted();throw error;}
              }
            }
            const target=await read(l,sig,true);
            if(entry.pending){
              check(snapshot(target)===entry.before,'تغيّر الكشف بعد الإرسال. راجع الحصة في مدرستي.');
              entry.pending=null;
            }
            const matched=matchTarget(target,g.wanted);
            if(plan(target,matched,true,why).length){
              const changes=[...matched].filter(([id,s])=>target.students.get(id).code!==s.code);
              check(!l.attendance||changes.every(([id])=>['P','A'].includes(target.students.get(id).code)),'يوجد رصد خاص لا يمكن استبداله تلقائيًا');
              plans.push({g,l,before:snapshot(target),differences:l.attendance?changes.map(([id,s])=>[s.name,labels[target.students.get(id).code],labels[s.code]]):[],count:l.attendance?changes.length:matched.size});
            }
          }catch(e){sig.throwIfAborted();failed.push({...entry,error:message(e)});}
          progress('التحقق من الحصص',++checked,selected.length);
        });
        verify();sig.throwIfAborted();
        const panel=box();review.append(panel);
        panel.append(el('h3','مراجعة التعميم · '+day+' · المصدر الرئيسي '+slot),el('p','السبب · '+why));
        const showFailures=(container,items)=>{
          for(const pending of [false,true]){
            const rows=items.filter(x=>!!x.pending===pending);
            if(rows.length)container.append(warning((pending?'تعذّر تأكيد الرصد':'لم يتم الحفظ')+' · '+rows.length),
              ui.table(['الفصل','الحصة','المادة أو المعلم','السبب'],rows.map(({g,l,error})=>[g.name,l.roll.lectureId,l.subject||l.teacher,reasonCell(error)])));
          }
          if(items.some(x=>x.pending?.accepted))container.append(el('p','الحصص التي قبلت مدرستي طلب حفظها ستُراجع من الكشف المحدّث دون إعادة إرسالها.'));
          if(items.length)container.append(btn('إعادة المحاولة للحصص المتعثرة فقط',()=>{
            results.replaceChildren(review);
            prepare(items);
          },true));
        };
        if(failed.length&&plans.length)panel.append(warning('حصص مستبعدة من الحفظ · '+failed.length),ui.table(['الفصل','الحصة','السبب'],failed.map(x=>[x.g.name,x.l.roll.lectureId,reasonCell(x.error)])));
        else if(failed.length)showFailures(panel,failed);
        const same=selected.length-failed.length-plans.length;
        if(same)panel.append(el('p','حصص مطابقة دون تغيير · '+same));
        panel.scrollIntoView({block:'start'});
        if(!plans.length){
          status.textContent=failed[0]?.error||'لا يوجد اختلاف عن الرصد الحالي.';
          if(retry&&!failed.length)panel.append(tag('✓ تم التحقق من جميع الحصص المتعثرة دون إعادة الحفظ.'));
          return;
        }
        plans.sort((a,b)=>all.indexOf(a.g)-all.indexOf(b.g)||a.l.roll.lectureId-b.l.roll.lectureId);
        const existing=plans.filter(x=>x.l.attendance).length;
        panel.append(tag('عدد الفصول '+new Set(plans.map(x=>x.g)).size+' · عدد الحصص '+plans.length));
        if(existing)panel.append(warning('سيتم استبدال الرصد السابق في '+existing+' حصة. راجع الاختلافات قبل التأكيد.'));
        panel.append(ui.table(['الفصل','المصدر','الحصة المستهدفة','المقرر','الإجراء','عدد الطلاب المتأثرين'],plans.map(({g,l,count})=>[g.name,g.source.roll.lectureId,l.roll.lectureId,l.subject||l.teacher,l.attendance?'استبدال رصد':'رصد جديد',count])));
        for(const {g,l,differences} of plans){
          if(!differences.length)continue;
          const detail=el('details');
          detail.append(el('summary',g.name+' · الحصة '+l.roll.lectureId+' · عرض تغييرات الطلاب ('+differences.length+')'));
          detail.ontoggle=()=>{if(detail.open&&!detail.querySelector('table'))detail.append(ui.table(['الطالب','السابق','الجديد'],differences));};
          panel.append(detail);
        }
        const save=()=>p.run(async(stop,step)=>{
          verify();review.replaceChildren();
          const log=[],seen=new Set(),remaining=[...failed];
          let done=0;
          try{
            for(const entry of plans){
              stop.throwIfAborted();verify();
              const {g,l,before}=entry;
              step('حفظ '+g.name+' · الحصة '+l.roll.lectureId,done,plans.length);
              try{
                check(g.source.roll.classRoomId===l.roll.classRoomId&&l.date===day&&l.roll.lectureId!==g.source.roll.lectureId&&g.source.date===day,'تعارض بيانات الفصل أو الحصة');
                if(!seen.has(g)){
                  await confirmSlot(g.source,stop);
                  check(snapshot(await sourceSheet(g.source,stop))===g.original,'تغيّر كشف المصدر. أعد الجلب.');
                  seen.add(g);
                }
                await commit(l,before,g.wanted,why,stop,true,entry);
                entry.pending=null;
                log.push([g.name,g.source.roll.lectureId,l.roll.lectureId,el('strong','✓ تم التحقق',{style:'color:#15803d'})]);
              }catch(error){
                remaining.push({...entry,error:message(error)});
                done++;
                stop.throwIfAborted();verify();
                continue;
              }
              done++;
            }
          }finally{
            for(const entry of plans.slice(done))remaining.push({...entry,error:'لم يبدأ التنفيذ'});
            reset();
            const out=box();results.append(out);
            out.append(el('h3','نتيجة التعميم · '+day+' · المصدر الرئيسي '+slot),tag('تم التحقق من رصد '+log.length+' من '+(plans.length+failed.length)+' حصة'));
            showFailures(out,remaining);
            if(log.length)out.append(ui.table(['الفصل','المصدر','الحصة المستهدفة','النتيجة'],log));
            out.scrollIntoView({block:'start'});
          }
          status.textContent=remaining.length?'انتهى التنفيذ. راجع الحصص المتعثرة أدناه.':'تم التحقق من رصد '+log.length+' حصة. أعد الجلب لعرض أحدث البيانات.';
        });
        panel.append(btn('تأكيد الحفظ في مدرستي',save,true),...(retry?[btn('إعادة فحص الحصص المتعثرة',()=>prepare(retry))]:[btn('العودة للتحديد',()=>review.replaceChildren())]));
        status.textContent='راجع الحصص قبل اعتمادها في مدرستي.';
      });
      bar.append(btn('مراجعة قبل الحفظ',()=>prepare(),true));
      results.append(review,form);
      status.textContent='اختر الحصص المستهدفة. تبقى حصة المصدر دون تغيير في كل فصل.';
    }
    function studentError(e){
      const text=String(e?.message||'');
      if(e?.name==='TimeoutError'||/timeout|timed out/i.test(text))return 'انتهت مهلة الاتصال بمدرستي. أعد المحاولة.';
      if(/failed to fetch|networkerror|network request failed|load failed/i.test(text))return 'تعذّر الاتصال بمنصة مدرستي. أعد المحاولة.';
      if(text.startsWith('تغيّر رصد الحصة'))return 'لم يتم رصد حضور الحصة بعد.';
      return /[ء-ي]/.test(text)?globalThis.TaqareeriAlertText(text):'تعذّر قراءة بيانات الحصة من مدرستي.';
    }
    async function editStudent(signal,progress){
      const day=from.value,id=room.value,name=room.selectedOptions[0]?.text;
      check(day&&day<=today&&id,'حدّد التاريخ والفصل أولًا.');
      const row=await classRow(day,signal,id);
      const states=new Map();
      const links=classLinks(row,day,null,(n,text)=>states.set(n,text))
        .filter(link=>link.recorded&&!states.has(link.slot||link.position));
      check(links.length||states.size,'لم تظهر حصص مرصودة لهذا الفصل في اليوم المحدد.');
      const lessons=[],errors=[],students=new Map();
      let done=0;
      await pool(links,signal,async link=>{
        try{
          const lesson=await classLesson(link,id,name,day,signal);
          const sheet=await director(lesson,signal);
          lessons.push({lesson,sheet,before:snapshot(sheet)});
        }catch(e){signal.throwIfAborted();const n=link.slot||link.position;errors.push([n,states.get(n)||studentError(e)]);}
        progress('قراءة كشوف الحضور',++done,links.length);
      });
      verify();signal.throwIfAborted();
      const counts=new Map();
      for(const {lesson} of lessons){
        const n=lesson.roll.lectureId;
        counts.set(n,(counts.get(n)||0)+1);
      }
      const usable=lessons.filter(({lesson})=>counts.get(lesson.roll.lectureId)===1)
        .sort((a,b)=>a.lesson.roll.lectureId-b.lesson.roll.lectureId);
      for(const [n,count] of counts)if(count>1)errors.push([n,'تكرر كشف الحصة']);
      for(const [n,text] of states)if(!counts.has(n)&&!errors.some(([slot])=>slot===n))errors.push([n,text]);
      if(errors.length)results.append(ui.table(['الحصة','سبب عدم إتاحة التعديل'],errors.sort((a,b)=>a[0]-b[0])));
      for(const {sheet} of usable)for(const [key,s] of sheet.students){
        if(!students.has(key))students.set(key,s.name);
        if(students.get(key)!==s.name)students.set(key,null);
      }
      const names=[...students].filter(([,n])=>n).sort((a,b)=>a[1].localeCompare(b[1],'ar'));
      check(names.length,'لم يتوفر كشف قابل للتعديل بهويات مؤكدة.');
      const tools=el('div',null,{class:'toolbar'}),body=el('div');
      results.append(tools,body);
      const search=ui.field(tools,'بحث بالاسم','input',{type:'search',placeholder:'اكتب جزءًا من الاسم'});
      const pick=select('الطالب',tools);
      const fill=()=>{
        body.replaceChildren();pick.replaceChildren();option(pick,'اختر الطالب','');
        for(const [key,n] of names)if(n.includes(search.value.trim()))
          option(pick,n+' · '+name+(names.some(([k,v])=>v===n&&k!==key)?' · …'+key.slice(-4):''),key);
      };
      search.oninput=fill;fill();
      status.textContent=name+' · '+day+' · الحصص المرصودة القابلة للتعديل '+usable.length+' من '+links.length;
      pick.onchange=()=>{
        body.replaceChildren();
        const key=pick.value,student=students.get(key);
        if(!student)return;
        const changes=[],review=el('div'),bar=el('div',null,{class:'toolbar'});
        const rows=usable.map(entry=>{
          const {lesson,sheet}=entry,s=sheet.students.get(key);
          const info=[lesson.roll.lectureId,lesson.subject||'—'];
          if(!s||s.name!==student||!labels[s.code])return [...info,'غير مؤكد','غير متاح'];
          const input=el('select',null,{'aria-label':'حالة الحصة '+lesson.roll.lectureId});
          for(const [code,title] of Object.entries(labels))option(input,title,code);
          input.value=s.code;input.onchange=()=>review.replaceChildren();
          changes.push({...entry,input,old:s.code});
          return [...info,labels[s.code],input];
        });
        const reason=ui.field(bar,'سبب التعديل','input',{maxlength:'160',placeholder:'اكتب سبب التعديل'});
        reason.oninput=()=>review.replaceChildren();
        const prepare=()=>{
          review.replaceChildren();
          const why=reason.value.trim();
          const edits=changes.filter(x=>x.input.value!==x.old).map(x=>({...x,code:x.input.value}));
          if(!edits.length||!why){status.textContent=!edits.length?'لم تغيّر أي حالة.':'اكتب سبب التعديل.';return;}
          review.append(el('h3',student+' · '+name+' · '+day),el('p','السبب · '+why),
            ui.table(['الحصة','المادة','السابق','الجديد'],edits.map(x=>[x.lesson.roll.lectureId,x.lesson.subject||'—',labels[x.old],labels[x.code]])));
          const save=()=>p.run(async(stop,step)=>{
            verify();check(pick.value===key&&room.value===id&&from.value===day,'تغيّر الاختيار. أعد الجلب.');
            review.replaceChildren();
            const log=[];
            for(const x of edits){
              verify();stop.throwIfAborted();
              const n=x.lesson.roll.lectureId;
              step('تعديل الحصة '+n,log.length,edits.length);
              const attempt={};
              try{
                await commit(x.lesson,x.before,new Map([[key,{name:student,code:x.code}]]),why,stop,false,attempt);
                log.push([n,el('strong','✓ تم التعديل بنجاح وتم التحقق من الرصد في مدرستي',{style:'color:#15803d'})]);
              }catch(e){
                stop.throwIfAborted();
                log.push([n,attempt.pending?'تعذّر تأكيد الحفظ. راجع مدرستي قبل إعادة المحاولة.':studentError(e)]);
              }
            }
            results.replaceChildren(el('h3',student+' · '+name+' · '+day),ui.table(['الحصة','نتيجة التعديل'],log));
            const confirmed=log.filter(([,result])=>typeof result!=='string').length;
            status.replaceChildren(el('strong',confirmed===edits.length?'✓ تم تعديل غياب الطالب بنجاح':'تم تأكيد تعديل '+confirmed+' من '+edits.length+' حصص. راجع التفاصيل أدناه.',
              {style:confirmed===edits.length?'color:#15803d;background:#dcfce7;padding:6px 12px;border-radius:8px':'color:#92400e'}));
          });
          review.append(btn('تأكيد الحفظ في مدرستي',save,true),btn('إلغاء',()=>review.replaceChildren()));
          review.scrollIntoView({block:'nearest'});
        };
        bar.append(btn('مراجعة التعديل',prepare,true));
        body.append(el('h3',student+' · '+name),ui.table(['الحصة','المادة','الرصد الحالي','الحالة المطلوبة'],rows),bar,review);
      };
    }
    async function editSheet(signal){
      const source=filtered().find(l=>l.roll.lectureId===period.value);
      check(source,'اختر حصة صالحة.');
      let sheet;
      try{sheet=await sourceSheet(source,signal);}
      catch(error){
        signal.throwIfAborted();
        if(source.attendance!==true)throw error;
        const view=await read(source,signal,false);
        verify();signal.throwIfAborted();
        results.append(ui.table(['الطالب','حالة الرصد'],[...view.students.values()].map(s=>[s.name,labels[s.code]||'غير مؤكدة'])));
        status.textContent='الكشف للعرض فقط. تعذّر الحصول على نموذج تعديل من مدرستي. '+error.message;
        return;
      }
      verify();signal.throwIfAborted();
      const subjectOf=l=>[l.subjectTitle,l.subject].map(clean).find(v=>v&&v!=='—'&&v!=='-'&&v!==l.teacher);
      if(!subjectOf(source)&&source.owner){
        try{
          const day=await school.readRollDay(source.owner,source.date,signal,'cover');
          const slot=day?.periods?.[Number(source.roll.lectureId)-1];
          if(slot&&String(slot.classRoomId)===String(source.roll.classRoomId)&&
            (!validSubjectId(source.roll.subjectId)||!slot.subjectId||String(slot.subjectId)===String(source.roll.subjectId)))
            source.subject=slot.subjectTitle||slot.subject||source.subject;
        }catch{signal.throwIfAborted();}
        verify();signal.throwIfAborted();
      }
      const subject=()=>subjectOf(source)||'اسم المادة غير متاح';
      const original=snapshot(sheet);
      const choices=new Map(),review=el('div');
      const rows=[...sheet.students.values()].map(s=>{
        const input=el('select',null,{'aria-label':s.name});
        if(!['P','A'].includes(s.code))option(input,labels[s.code]||'اختر','');
        option(input,'حاضر','P');option(input,'غائب','A');
        input.value=['P','A'].includes(s.code)?s.code:'';
        choices.set(s.id||'name:'+s.name,input);
        return [s.name,source.attendance===true?labels[s.code]||'غير مؤكد':'لا يوجد رصد مؤكد',input];
      });
      const form=el('div');
      const summary=room.selectedOptions[0].text+' · '+source.date+' · الحصة '+source.roll.lectureId;
      const grid=ui.table(['الطالب','الرصد السابق','الحالة المطلوبة'],rows);
      const subjectLabel=el('div',subject(),{style:'font-weight:500;color:#15635b;margin-top:5px'});
      grid.querySelector('th:nth-child(2)').append(subjectLabel);
      for(const th of grid.querySelectorAll('th'))th.style.verticalAlign='middle';
      const bulk=el('select',null,{'aria-label':'تغيير حالة جميع الطلاب',style:'display:block;margin:0 auto 6px;max-width:100%'});
      option(bulk,'تغيير حالة الكل','');
      option(bulk,'الكل حاضر','P');option(bulk,'الكل غائب','A');
      option(bulk,'استعادة الرصد السابق','reset');
      const initial=new Map([...choices].map(([id,input])=>[id,input.value]));
      bulk.onchange=()=>{
        if(!bulk.value)return;
        for(const [id,input] of choices)input.value=bulk.value==='reset'?initial.get(id):bulk.value;
        if(bulk.value==='reset')bulk.value='';
      };
      grid.querySelector('th:last-child').prepend(bulk);
      form.append(grid);
      form.onchange=e=>{review.replaceChildren();if(e.target!==bulk)bulk.value='';};
      const reason=ui.field(form,'سبب الرصد أو التعديل في مدرستي','input',{maxlength:'160',placeholder:'اكتب السبب قبل المراجعة'});
      reason.style.cssText='width:100%;min-width:0;box-sizing:border-box';
      reason.oninput=()=>review.replaceChildren();
      const card='box-sizing:border-box;background:white;border:1px solid #cfe2df;border-radius:14px;padding:18px;display:grid;gap:16px;min-width:0;overflow-wrap:anywhere';
      const bar=el('div',null,{style:'display:flex;align-items:end;gap:14px;flex-wrap:wrap'});
      reason.parentElement.style.cssText='display:grid;gap:7px;flex:1 1 280px;min-width:0';
      bar.append(reason.parentElement);
      form.prepend(bar);
      form.style.cssText=review.style.cssText=card;
      const info=()=>el('div',summary+' · '+subject()+' · '+source.teacher,{style:'padding:12px 16px;background:#edf7f5;color:#124e49;border-radius:10px;font-weight:700;line-height:1.8'});
      form.prepend(info());
      const prepare=()=>p.run(async(sig,update)=>{
        review.replaceChildren();verify();
        const why=reason.value.trim();
        check(why,'اكتب سبب الرصد أو التعديل.');
        const wanted=new Map();
        for(const [id,s] of sheet.students){
          const code=choices.get(id).value;
          if(source.attendance===true&&(!code||code===s.code))continue;
          check(code,'توجد حالة غير مؤكدة أو خاصة لا يمكن نقلها.');
          wanted.set(id,{name:s.name,code});
        }
        const dest=[source];
        check(dest.length&&wanted.size,'حدّد التعديلات أو الحصص أولًا.');
        const plans=[],details=[];
        for(const l of dest){
          update('فحص الحصة '+l.roll.lectureId,plans.length,dest.length);
          const target=await read(l,sig,true);
          const before=snapshot(target);
          check(before===original,'تغيّر الكشف. أعد الجلب.');
          const matched=matchTarget(target,wanted);
          if(!plan(target,matched,l.attendance!==true,why).length)continue;
          plans.push({l,before});
          const changed=[...matched].filter(([id,item])=>target.students.get(id).code!==item.code).length;
          details.push([l.roll.lectureId,subject(),l.teacher,l.attendance===true?'استبدال رصد سابق':l.attendance===false?'رصد جديد':'غير مؤكد',l.attendance===true?changed:wanted.size]);
        }
        verify();sig.throwIfAborted();
        check(plans.length,'لا يوجد اختلاف عن الرصد الحالي.');
        review.append(el('h3','مراجعة تعديل الحضور والغياب',{style:'margin:0'}),info(),
          el('div','سبب التعديل · '+why,{style:'line-height:1.8'}),
          el('div',source.attendance?'سيُستبدل الرصد السابق للطلاب المدرجين أدناه فقط.':'سيُرسل رصد الطلاب المدرجين أدناه إلى مدرستي.',
            {style:'background:#fff6df;color:#804508;padding:12px 16px;border-radius:10px;line-height:1.7'}));
        review.append(ui.table(['الحصة','المادة','المعلم','الإجراء','عدد التغييرات'],details));
        const save=()=>p.run(async(stop,progress)=>{
          verify();review.replaceChildren();
          const attempt={};
          const success=()=>{
            clear();
            results.append(info(),el('strong','✓ تم التحقق من حفظ الرصد في مدرستي · عدد الطلاب '+wanted.size,
              {style:'display:block;background:#e8f7ee;color:#12633e;padding:14px 18px;border-radius:10px;margin-top:12px;line-height:1.8'}));
          };
          try{
            for(const {l,before} of plans){
              progress('جارٍ حفظ الحصة '+l.roll.lectureId,0,plans.length);
              await commit(l,before,wanted,why,stop,l.attendance!==true,attempt);
            }
            success();
          }catch(e){
            stop.throwIfAborted();clear();
            if(!attempt.pending)throw e;
            const waiting=el('p','جارٍ التحقق من الرصد في مدرستي…',{role:'status',style:'background:#edf7f5;color:#124e49;padding:14px 18px;border-radius:10px'});
            results.append(info(),waiting);
            const delays=[800,1800,3500];
            for(const [index,delay] of delays.entries()){
              verify();stop.throwIfAborted();
              waiting.textContent='جارٍ انتظار تحديث الكشف والتحقق تلقائيًا · المحاولة '+(index+1)+' من '+delays.length;
              progress('التحقق من الرصد دون إعادة الحفظ',index,delays.length);
              await new Promise(resolve=>setTimeout(resolve,delay));
              stop.throwIfAborted();verify();
              try{
                await verifySaved(source,attempt.pending,wanted,stop);
                stop.throwIfAborted();verify();
                success();return;
              }catch(error){stop.throwIfAborted();verify();}
            }
            clear();
            const msg=el('p',attempt.pending.accepted?'قبلت مدرستي طلب التعديل، وتعذّرت مطابقة الكشف المحدّث.':'لم يصل تأكيد الحفظ من مدرستي.',
              {style:'background:#fff6df;color:#804508;padding:14px 18px;border-radius:10px;line-height:1.8'});
            const retry=btn('إعادة التحقق فقط',()=>p.run(async signal=>{
              verify();
              try{await verifySaved(source,attempt.pending,wanted,signal);success();}
              catch(error){signal.throwIfAborted();msg.textContent='لم تتأكد مطابقة الرصد بعد. لم يُرسل التعديل مرة أخرى.';}
            }),true);
            results.append(info(),msg,retry);
          }
        });
        const actions=el('div',null,{style:'display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:4px 0'});
        actions.append(btn('تأكيد الحفظ في مدرستي',save,true),btn('إلغاء والعودة للتعديل',()=>{
          subjectLabel.textContent=subject();results.replaceChildren(form);results.scrollTop=0;status.textContent='لم تُحفظ التغييرات بعد.';
        }));
        review.append(actions,ui.table(['الطالب','الرصد السابق','الحالة الجديدة'],[...wanted].map(([id,item])=>[
          item.name,source.attendance?labels[sheet.students.get(id).code]||'غير مؤكد':'غير مرصود',labels[item.code]
        ])));
        results.replaceChildren(review);status.textContent='';results.scrollTop=0;
      });
      bar.append(btn('مراجعة قبل الحفظ',prepare,true));
      results.append(form);
      status.textContent='عدد الطلاب في الكشف · '+sheet.students.size;
    }
    const runStudent=action=>p.run(async(signal,progress)=>{
      try{await action(signal,progress);}
      catch(e){signal.throwIfAborted();throw Error(studentError(e));}
    });
    if(studentMode){
      const students=btn('جلب الطلاب',()=>{
        if(!room.options.length)return loadRooms();
        clear();
        return runStudent(editStudent);
      },true);
      controls.append(students);
      room.onchange=from.onchange=()=>{
        if(!room.options.length)return;
        clear();
        students.disabled=!room.value;
        status.textContent=room.value?'اضغط جلب الطلاب لعرض الحصص المرصودة.':'اختر الفصل ثم اضغط جلب الطلاب.';
      };
      async function loadRooms(){
        students.disabled=true;
        students.textContent='جلب الطلاب';
        await runStudent(load);
        if(!room.options.length){
          students.textContent='إعادة محاولة جلب الفصول';
          students.disabled=false;
        }else room.onchange();
      }
      return loadRooms();
    }
    if(report){
      const show=btn('عرض التقرير',()=>p.run(async(signal,update)=>{
        if(!room.options.length)return populate(signal,update);
        clear();verify();
        check(from.value&&until.value&&from.value<=until.value&&until.value<=today,'حدّد تاريخًا صحيحًا حتى اليوم.');
        const selected=room.value,options=[...room.options];
        check(selected,'اختر الفصل أولًا.');
        try{await readClassDates(signal,update);}
        finally{
          room.replaceChildren(...options);
          room.value=selected;
        }
      }),true);
      controls.append(show);
      room.onchange=from.onchange=until.onchange=()=>{
        clear();
        status.textContent='حدّد الفترة والفصل ثم اضغط عرض التقرير.';
      };
      async function populate(signal,update){
        status.textContent='جارٍ جلب الفصول…';
        try{
          const rooms=await classrooms(signal);
          signal.throwIfAborted();verify();
          check(rooms.size,'لم تتوفر فصول في مدرستي.');
          settings.auto(school.currentSchoolName(scope));
          for(const [id,name] of rooms)option(room,name,id);
          room.onchange();
        }catch(e){
          signal.throwIfAborted();
          await load(signal,update,'',true);
        }finally{
          show.textContent=room.options.length?'عرض التقرير':'إعادة محاولة جلب الفصول';
        }
      }
      return p.run(populate);
    }
    if(copy||mode==='editRoll'){
      const display=btn('عرض الكشف',()=>room.options.length?p.run(async(signal,update)=>{
        clear();verify();
        if(copy)return copySheets(signal,update);
        await editSheet(signal);
      }):refresh(),true);
      controls.append(display);
      const refresh=()=>p.run(async(signal,update)=>{
        const previous=room.value;
        try{
          await load(signal,update);
          if(previous&&[...room.options].some(o=>o.value===previous)){room.value=previous;room.onchange();}
        }finally{display.textContent=room.options.length?'عرض الكشف':'إعادة محاولة جلب الفصول';}
      });
      from.onchange=refresh;
      return refresh();
    }
  };
})();
