globalThis.TaqareeriPresence = (() => {
  const titles={byClass:'تقرير الغياب حسب الفصل',byStudent:'تقرير الغياب حسب الطالب',editRoll:'تعديل غياب حصة',copyRoll:'تعميم الحضور والغياب',coverTeacher:'تأمين المعلمين الغائبين',coverReport:'تقرير التأمين اليومي'};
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
    if(update)for(const f of form.querySelectorAll(':scope > input[type=hidden][name]'))body.append(f.name,f.value);
    let n=0;
    for(const [id,item] of wanted){
      const s=students.get(id);
      check(s&&s.name===item.name,'قائمة الطلاب مختلفة. أعد الجلب.');
      const code=item.code==='P'?'0':item.code==='A'?'2':null;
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
    const room=select('الفصل'),period=report?null:select(copy?'حصة المصدر':'الحصة');
    const layout=globalThis.TaqareeriInsightPrint,settings=report?layout.options(p.body):null;
    if(settings)p.body.insertBefore(settings.element,status);
    let list=[],note='',direct=false;
    function clear(){
      results.replaceChildren();status.textContent='';
    }
    function reset(){
      clear();list=[];note='';direct=false;room.replaceChildren();period?.replaceChildren();
    }
    from.onchange=until.onchange=reset;
    function filtered(){return list.filter(l=>l.roll.classRoomId===room.value);}
    room.onchange=event=>{
      clear();
      if(period){
        period.replaceChildren();
        for(const l of filtered())if(!copy||l.attendance===true)option(period,'الحصة '+l.roll.lectureId+' · '+(l.subject||l.teacher),l.roll.lectureId);
        if(!period.value)status.textContent='لا توجد حصة مرصودة مؤكدة لهذا الفصل.';
      }
      if(event&&report&&room.value){p.run(direct?readClassDates:showReport);return;}
      if(room.value)status.textContent ||= report?note:'اختر الحصة ثم اضغط عرض الكشف. '+note;
    };
    if(period)period.onchange=clear;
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
          const name=clean(row.Title||row.Name).split(/\s+[-–]\s+/).pop();
          check(name&&/^[1-9]\d*$/.test(row.Id),'لا يوجد معرّف رقمي للفصل.');
          rooms.set(String(row.Id),name);
        }
      }
      return rooms;
    }
    async function classDay(date,signal){
      const sunday=d=>school.shiftDate(d,-school.weekday(d));
      const week=Math.round((Date.parse(sunday(date))-Date.parse(sunday(today)))/604800000);
      const query=new URLSearchParams({SchoolId:scope,classRoomId:room.value,week,ScheduleDate:sunday(date).replaceAll('-','/')});
      const data=await responseData('/SchoolSchedule/Schedule/GetClassRoomSchedule?'+query,signal,true);
      const table=asDoc(data.html).querySelector('table.schedule-table,table');
      const rows=[...table.rows].filter(r=>clean(r.cells[0]?.textContent).includes(school.weekdays[school.weekday(date)]));
      check(rows.length===1,'لم يتأكد يوم الدراسة.');
      const lessons=[];
      for(const c of [...rows[0].cells].slice(1)){
        const text=clean(c.textContent);
        if(!text||text.includes('(راحة)'))continue;
        const link=c.querySelector('a[href*="/AttendStudents/View" i]');
        const pending=/بانتظار/.test(text)||c.querySelector('.btn-review-request');
        const recorded=pending?null:/لم يتم الرصد|رصد الحضور/.test(text)?false:link?true:null;
        const l={date,attendance:recorded,teacher:'—',subject:clean(c.querySelector('a:not([href*="AttendStudents"])')?.textContent)||'—',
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
      return /^\d{17,19}$/.test(value)&&Math.abs(Number(BigInt(value)-621355968000000000n)/10000-Date.parse(date))<43200000;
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
    async function load(signal,update,fallbackRoom=''){
      reset();verify();
      check(from.value&&until.value&&from.value<=until.value&&until.value<=today,'حدّد تاريخًا صحيحًا حتى اليوم.');
      const dates=[];
      for(let d=from.value;d<=until.value;d=school.shiftDate(d,1))dates.push(d);
      if(report&&!fallbackRoom){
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
      const lessons=new Map();
      await pool(jobs,signal,async({date,t})=>{
        verify();
        let day=await school.readRollDay(t,date,signal);
        if(!day||day.periods.some(l=>l&&!l.roll)){
          signal.throwIfAborted();
          const retry=await school.readRollDay(t,date,signal);
          if(retry&&(!day||retry.periods.filter(l=>l?.roll).length>=day.periods.filter(l=>l?.roll).length))day=retry;
        }
        if(!day)fail++;
        for(const l of day?.periods||[]){
          if(!l)continue;
          if(!l.roll){skipped++;continue;}
          const key=[date,l.roll.classRoomId,l.roll.lectureId].join('/');
          if(lessons.has(key)){lessons.set(key,null);skipped++;continue;}
          lessons.set(key,{...l,date,teacher:t.name,owner:t});
        }
        update('قراءة جداول المعلمين',++done,jobs.length);
      });
      verify();signal.throwIfAborted();
      list=[...lessons.values()].filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date)||a.roll.lectureId-b.roll.lectureId);
      note=[roster.incomplete?'قائمة المعلمين جزئية':'',fail?'جداول تعذرت قراءتها على مستوى المدرسة '+fail:'',skipped?'حصص لم تتأكد بياناتها في المدرسة '+skipped:''].filter(Boolean).join(' · ');
      check(list.length,'لم تتوفر حصص قابلة للقراءة. '+note);
      for(const [id,name] of new Map(list.map(l=>[l.roll.classRoomId,l.classroom])))option(room,name,id);
      if(fallbackRoom){room.value=fallbackRoom;check(room.value,'تعذرت مطابقة الفصل في جداول المعلمين.');}
      room.onchange();
      if(report)return showReport(signal,update);
      status.textContent ||= 'اختر الفصل ثم اعرض الكشف.';
    }
    const headers=()=>({'X-Requested-With':'XMLHttpRequest',RequestVerificationToken:document.querySelector('#csrfid')?.value||document.querySelector('[name="__RequestVerificationToken"]')?.value||''});
    const responseData=async(url,signal,post=false,token='')=>{
      verify();
      const h=headers();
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
    async function director(l,signal){
      let path;
      if(l.attendance===true){
        const view=await responseData(viewPath(l),signal);
        path=asDoc(view.html).querySelector('a[href*="/AttendStudents/IndexDirector" i]')?.getAttribute('href');
      }else{
        const sunday=d=>school.shiftDate(d,-school.weekday(d));
        const week=Math.round((Date.parse(sunday(l.date))-Date.parse(sunday(today)))/604800000);
        const query=new URLSearchParams({SchoolId:scope,classRoomId:l.roll.classRoomId,week,ScheduleDate:sunday(l.date).replaceAll('-','/')});
        const res=await responseData('/SchoolSchedule/Schedule/GetClassRoomSchedule?'+query,signal,true);
        const rows=[...asDoc(res.html).querySelectorAll('tr')].filter(r=>clean(r.cells[0]?.textContent).includes(school.weekdays[school.weekday(l.date)]));
        const links=rows.flatMap(r=>[...r.querySelectorAll('a[href*="/AttendStudents/IndexDirector" i]')]).filter(a=>{
          const u=nativeUrl(a.getAttribute('href'),'IndexDirector');
          const q=Object.fromEntries([...u.searchParams].map(([k,v])=>[k.toLowerCase(),v]));
          return q.idschedule===l.roll.IdSchedule&&q.dateattend===l.roll.studentAttendDateTicks;
        });
        if(links.length===1)path=links[0].getAttribute('href');
      }
      check(path,'لم تتوفر صلاحية رصد هذه الحصة أو انتهت فترة التعديل.');
      const page=await responseData(nativeUrl(path,'IndexDirector'),signal);
      const vars=new Map([...String(page.html).matchAll(/\b(?:var|let|const)\s+(\w+)\s*=\s*['"]([^'"]*)['"]/gi)].map(m=>[m[1].toLowerCase(),m[2]]));
      const url=nativeUrl(vars.get('getattendstudentsurl'),'GetAttendStudents');
      for(const key of ['classRoomId','subjectId','lectureId','studentAttendDateTicks','lectureClassId']){
        const value=vars.get(({studentAttendDateTicks:'dateattendticks',lectureClassId:'lectureclassidval'})[key]||key.toLowerCase());
        if(key!=='lectureClassId')check(value&&value===l.roll[key],'بيانات الحصة في نموذج المدير تختلف عن الجدول. أعد الجلب.');
        url.searchParams.set(key,value||'');
      }
      url.searchParams.set('sortBy','asc');
      const token=asDoc(page.html).querySelector('[name="__RequestVerificationToken"],#csrfid')?.value;
      const data=await responseData(url,signal,true,token);
      const doc=asDoc(data.html);
      const form=doc.querySelector('form#SaveAttendStudents,form#UpdateAttendStudents');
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
        const fields=new Map([...String(view.html).matchAll(/\bvar\s+(\w+)\s*=\s*['"](\d+)['"]/ig)].map(m=>[m[1].toLowerCase(),m[2]]));
        check(fields.get('classroomid')===l.roll.classRoomId&&validTicks(fields.get('dateattendticks'),l.date)&&fields.get('subjectid')&&fields.get('lectureid'),'تعذّرت مطابقة بيانات كشف الفصل.');
        l.roll.subjectId=fields.get('subjectid');
        l.roll.lectureId=fields.get('lectureid');
        l.roll.studentAttendDateTicks=fields.get('dateattendticks');
      }
      const {classRoomId,subjectId,lectureId,studentAttendDateTicks}=l.roll;
      const params=new URLSearchParams({classRoomId,subjectId,lectureId,studentAttendDateTicks,attendStatusId:'',studentName:''});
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
          const names=new Set();
          for(const s of sheet.students.values()){
            check(s.code&&!names.has(s.name),'قراءة جزئية');names.add(s.name);
          }
          for(const s of sheet.students.values()){
            const key=s.id?'id:'+s.id:'name:'+s.name;
            if(!people.has(key))people.set(key,{name:s.name,rows:[]});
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
      if(pick)students.forEach((s,i)=>option(pick,s.name+' ('+s.rows.length+')',i));
      const draw=()=>{
        const selected=pick?[students[Number(pick.value)]]:students;
        const rows=selected.flatMap(s=>s.rows.sort((a,b)=>a[1].localeCompare(b[1])||a[2]-b[2]));
        const caption=[room.selectedOptions[0].text,pick?selected[0].name:'',from.value+' — '+until.value].filter(Boolean).join(' · ');
        const columns=['الطالب','التاريخ','الحصة','المادة','المعلم','الحالة'];
        output.replaceChildren(el('h2',caption),el('p',coverage),el('p','الطلاب الغائبون '+selected.filter(s=>s.rows.length).length+' · حالات الغياب في الحصص المقروءة '+rows.length));
        if(rows.length)output.append(ui.table(columns,rows));
        if(note)output.append(el('small',note));
      };
      if(pick)pick.onchange=draw;
      filters.append(btn('طباعة أو حفظ PDF',()=>{try{verify();layout.print(ui,title,output,mode,settings);}catch(e){status.textContent=globalThis.TaqareeriAlertText(e.message);}}));
      results.append(filters,output);draw();status.textContent='';
      
    }
    const snapshot=sheet=>JSON.stringify([...sheet.students.values()].map(s=>[s.id||'name:'+s.name,s.name,s.code]).sort((a,b)=>a[0].localeCompare(b[0])));
    async function editSheet(signal){
      const source=filtered().find(l=>l.roll.lectureId===period.value);
      check(source&&(!copy||source.attendance===true),'اختر حصة صالحة.');
      let sheet;
      try{sheet=await sourceSheet(source,signal);}
      catch(error){
        signal.throwIfAborted();
        if(copy||source.attendance!==true)throw error;
        const view=await read(source,signal,false);
        verify();signal.throwIfAborted();
        results.append(ui.table(['الطالب','حالة الرصد'],[...view.students.values()].map(s=>[s.name,labels[s.code]||'غير مؤكدة'])));
        status.textContent='الكشف للعرض فقط. تعذّر الحصول على نموذج تعديل من مدرستي. '+error.message;
        return;
      }
      verify();signal.throwIfAborted();
      const original=snapshot(sheet);
      const choices=new Map(),targets=[],review=el('div');
      const rows=[...sheet.students.values()].map(s=>{
        const input=el('select',null,{'aria-label':s.name});
        if(!['P','A'].includes(s.code))option(input,labels[s.code]||'اختر','');
        option(input,'حاضر','P');option(input,'غائب','A');
        input.value=['P','A'].includes(s.code)?s.code:'';
        input.disabled=copy;
        choices.set(s.id||'name:'+s.name,input);
        return [s.name,source.attendance===true?labels[s.code]||'غير مؤكد':'لا يوجد رصد مؤكد',copy?labels[s.code]||'غير مؤكد':input];
      });
      const form=el('div');
      if(copy){
        form.append(el('h3','الحصص المستهدفة في الفصل نفسه'));
        for(const lesson of filtered().filter(l=>l!==source)){
          const input=ui.field(form,'الحصة '+lesson.roll.lectureId+' · '+(lesson.subject||lesson.teacher)+' · '+(lesson.attendance===true?'استبدال الرصد الحالي':lesson.attendance===false?'غير مرصودة':'الرصد غير مؤكد'),'input',{type:'checkbox'});
          input.checked=lesson.attendance===false;
          input.parentElement.style.cssText='display:inline-flex;gap:8px;padding:10px;margin:4px;border:1px solid #bddbd7;border-radius:10px';
          targets.push([lesson,input]);
        }
      }
      const summary=room.selectedOptions[0].text+' · '+source.date+' · الحصة '+source.roll.lectureId;
      form.append(ui.table(['الطالب','الرصد السابق',copy?'الحالة المنقولة':'الحالة المطلوبة'],rows));
      form.onchange=()=>review.replaceChildren();
      const reason=ui.field(form,'سبب الرصد أو التعديل في مدرستي','input',{maxlength:'160',placeholder:'اكتب السبب قبل المراجعة'});
      reason.style.width='min(100%,520px)';
      reason.oninput=()=>review.replaceChildren();
      form.prepend(reason.parentElement);
      const prepare=()=>p.run(async(sig,update)=>{
        review.replaceChildren();verify();
        const why=reason.value.trim();
        check(why,'اكتب سبب الرصد أو التعديل.');
        const wanted=new Map();
        for(const [id,s] of sheet.students){
          const code=choices.get(id).value;
          if(!copy&&source.attendance===true&&(!code||code===s.code))continue;
          check(code,'توجد حالة غير مؤكدة أو خاصة لا يمكن نقلها.');
          wanted.set(id,{name:s.name,code});
        }
        const dest=copy?targets.filter(([,i])=>i.checked).map(([l])=>l):[source];
        check(dest.length&&wanted.size,'حدّد التعديلات أو الحصص أولًا.');
        const plans=[],details=[];
        for(const l of dest){
          update('فحص الحصة '+l.roll.lectureId,plans.length,dest.length);
          const target=await read(l,sig,true);
          const before=snapshot(target);
          check(copy||before===original,'تغيّر الكشف. أعد الجلب.');
          const matched=matchTarget(target,wanted);
          if(!plan(target,matched,copy||l.attendance!==true,why).length)continue;
          plans.push({l,before});
          const changed=[...matched].filter(([id,item])=>target.students.get(id).code!==item.code).length;
          details.push([l.roll.lectureId,l.subject||'—',l.teacher,l.attendance===true?'استبدال رصد سابق':l.attendance===false?'رصد جديد':'غير مؤكد',l.attendance===true?changed:wanted.size]);
        }
        verify();sig.throwIfAborted();
        check(plans.length,'لا يوجد اختلاف عن الرصد الحالي.');
        review.append(el('h3',summary),el('p','السبب · '+why),el('p','سيُحفظ رصد '+wanted.size+' طالب في الحصص '+plans.map(({l})=>l.roll.lectureId).join('، ')+' في مدرستي. سيُستبدل أي رصد سابق للطلاب المحددين.'));
        review.append(ui.table(['الحصة','المادة','المعلم','الإجراء','عدد التغييرات'],details));
        const save=()=>p.run(async(stop,progress)=>{
          verify();review.replaceChildren();
          let saved=0;
          try{
            if(copy){await confirmSlot(source,stop);check(snapshot(await sourceSheet(source,stop))===original,'تغيرت حصة المصدر.');}
            for(const {l,before} of plans){
              progress('جارٍ حفظ الحصة '+l.roll.lectureId,saved,plans.length);
              await confirmSlot(l,stop);
              const fresh=await read(l,stop,true);
              check(snapshot(fresh)===before,'تغير الكشف بعد المعاينة.');
              for(const {url,body,token} of plan(fresh,matchTarget(fresh,wanted),copy||l.attendance!==true,why)){
                verify();stop.throwIfAborted();
                const h=headers();
                if(token)h.RequestVerificationToken=token;
                const res=await fetch(url,{method:'POST',body,headers:h,redirect:'error',signal:AbortSignal.any([stop,AbortSignal.timeout(15000)])});
                check(res.ok,'لم تقبل المنصة الطلب.');
                const reply=await res.json();
                check(reply?.result?.status===true,reply?.result?.msg||'لم تؤكد المنصة الحفظ.');
              }
              const after=await read(l,stop,false);
              for(const [id,item] of matchTarget(fresh,wanted)){
                const sameName=[...after.students.values()].filter(s=>!s.id&&s.name===item.name);
                const unique=[...fresh.students.values()].filter(s=>s.name===item.name).length===1;
                const found=after.students.get(id)??(unique&&sameName.length===1?sameName[0]:null);
                check(found?.name===item.name&&found.code===item.code,'تعذر التحقق من نتيجة الحفظ.');
              }
              saved++;
            }
            reset();status.textContent='تم التحقق من رصد '+saved+' حصة. أعد الجلب لعرض أحدث البيانات.';
          }catch(e){
            reset();results.append(el('p','تأكد حفظ '+saved+' من '+plans.length+' حصة. قد يكون الحفظ جزئيًا. راجع مدرستي قبل إعادة المحاولة.'));
            throw e;
          }
        });
        review.append(btn('تأكيد الحفظ في مدرستي',save,true),btn('إلغاء',()=>review.replaceChildren()));
        status.textContent='راجع التغييرات قبل الاعتماد.';results.scrollTop=0;
      });
      results.append(review,btn('مراجعة قبل الحفظ',prepare,true),form);
      status.textContent=summary+' · '+source.teacher+' · تم جلب '+sheet.students.size+' طالب'+(copy&&note?' · '+note:'');
    }
    controls.append(btn('جلب الفصول',()=>p.run(load),true),btn(report?'عرض التقرير':'عرض الكشف',()=>{
      clear();
      p.run(async(signal,update)=>{
        verify();check(filtered().length,'اجلب الفصول واختر الفصل أولًا.');
        if(report)await (direct?readClassDates:showReport)(signal,update);else await editSheet(signal);
      });
    }));
    status.textContent='حدّد التاريخ ثم اضغط جلب الفصول.';
  };
})();
