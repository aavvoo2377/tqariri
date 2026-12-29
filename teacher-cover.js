globalThis.TaqareeriCover = (() => {
  const norm=s=>String(s||'').normalize('NFKD').replace(/[\p{M}\sـ\u200f\u200e]/gu,'').replace(/[٠-٩]/g,n=>'٠١٢٣٤٥٦٧٨٩'.indexOf(n));
  const requireMatch=(ok,msg)=>{if(!ok)throw Error(msg);};
  const base='/SchoolManagment/Lessons/';
  function service(scope,teacher,date,verify,school){
    const teacherId=TaqareeriTeacherAssignments.scopedTeacherId(teacher,scope);
    requireMatch(teacherId,'لم يتأكد معرّف المعلم.');
    const ids={schoolId:scope,teacherId};
    async function request(path,signal,body,json=false){
      verify();signal.throwIfAborted();
      const url=new URL(path,location.origin);
      requireMatch(url.origin===location.origin&&url.pathname.startsWith(base),'رابط جدول غير معتمد.');
      const headers={Accept:'application/json, text/javascript, */*; q=0.01','X-Requested-With':'XMLHttpRequest',RequestVerificationToken:document.querySelector('#csrfid,input[name="__RequestVerificationToken"]')?.value||''};
      if(json)headers['Content-Type']='application/json';
      const response=await fetch(url,{method:body===undefined?'GET':'POST',headers,cache:'no-store',redirect:'error',credentials:'same-origin',
        body:body===undefined?undefined:json?JSON.stringify(body):new URLSearchParams(body),signal:AbortSignal.any([signal,AbortSignal.timeout(18000)])});
      requireMatch(response.ok,'تعذر الاتصال بخدمة عدم التوافر.');
      const raw=await response.text();
      try{return JSON.parse(raw);}catch{return raw;}
    }
    const doc=result=>new DOMParser().parseFromString(result?.html||result?.Html||String(result),'text/html');
    const endpoint=(name,extra={})=>base+name+'?'+new URLSearchParams({...ids,...extra});
    const period={startDate:date,endDate:date};
    async function lessons(signal){
      const response=await request(endpoint('GetTeacherLectureCount',period),signal);
      const invalid='تعذّر قراءة عدد حصص المعلم من مدرستي. حدّث الصفحة وأعد الجلب.';
      requireMatch(response&&typeof response==='object'&&!Array.isArray(response),invalid);
      const layers=[response,response.data,response.result].filter(v=>v&&typeof v==='object'&&!Array.isArray(v));
      const counts=[];
      for(const data of layers){
        for(const [key,value] of Object.entries(data)){
          const field=key.toLowerCase(),raw=String(value).trim().toLowerCase();
          if(field==='overlapped'){
            if(raw==='true'||raw==='1')throw Error('أكدت مدرستي وجود فترة عدم توافر مسجلة للمعلم '+teacher.name+' تشمل '+date+'. راجع فترات عدم التوافر قبل إنشاء توزيع آخر.');
            requireMatch(raw==='false'||raw==='0','تعذّر تفسير حالة عدم التوافر من مدرستي. أعد الجلب.');
          }
          if(field==='lectures'){
            requireMatch(/^\d+$/.test(raw),invalid);
            counts.push(Number(raw));
          }
          if(field==='success'||field==='status'&&typeof value==='boolean')requireMatch(raw!=='false'&&raw!=='0',invalid);
        }
      }
      // Some responses omit the false flag. Require an exact match with the dated slots below.
      requireMatch(new Set(counts).size===1,invalid);
      const total=counts[0];
      if(total===0){
        const dated=await scheduleSlots(signal,0);
        if(dated.size)return dated;
        const [day,history]=await Promise.all([
          school?.readRollDay(teacher,date,signal,'cover').catch(()=>{signal.throwIfAborted();}),
          records(signal).catch(()=>{signal.throwIfAborted();})
        ]);
        const details=day?.periods?.flatMap((p,i)=>{
          if(!p)return [];
          const time=Number.isInteger(p.startMinutes)?String(Math.floor(p.startMinutes/60)).padStart(2,'0')+':'+String(p.startMinutes%60).padStart(2,'0'):'';
          const timing=time?(Date.now()>=Date.parse(date+'T'+time+':00+03:00')?'بدأت الساعة ':'تبدأ الساعة ')+time:'';
          return [['الحصة '+(i+1),p.subjectTitle||p.subject,p.classroom,timing].filter(Boolean).join(' · ')];
        })||[];
        const prior=history?.filter(r=>norm(r.values[5])==='انتظار').map(r=>r.values[2]+' · '+r.values[1]);
        throw Error('لم تعرض مدرستي خيار تعيين بديل لهذا اليوم (صفر حصص متاحة للتأمين). '+details.join('، ')+
          (prior?.length?' | تكليفات الانتظار المسجلة اليوم · '+prior.join('، '):''));
      }
      return scheduleSlots(signal,total);
    }
    async function scheduleSlots(signal,total){
      const page=await request(endpoint('TeacherSchedule'),signal,{...ids,...period});
      const path=(page.html||page.Html||String(page)).match(/\bgetTeacherScheduleUrl\s*=\s*['"]([^'"]+)/i)?.[1];
      requireMatch(path,'لم توفر مدرستي رابط جدول الغياب.');
      const source=doc(page),url=new URL(path.replaceAll('&amp;','&'),location.origin);
      requireMatch(/schedule/i.test(url.pathname),'رابط الجدول غير متوقع.');
      for(const [key,field] of Object.entries({week:'ScheduleWeek',scheduleDate:'StartDateSchedule',startDate:'CurrentStartDate',endDate:'CurrentEndDate'})){
        url.searchParams.set(key,source.getElementById(field)?.value||'');
      }
      const grid=doc(await request(url,signal,{})),slots=new Map();
      let calendar;
      const datedNodes=root=>[...root.querySelectorAll('select.alternative-teacher')].filter(node=>node.dataset.startTime?.slice(0,10)===date);
      const loaded=datedNodes(grid);
      for(const node of loaded.length?loaded:datedNodes(source)){
        const d=node.dataset;
        const assignments=Object.entries(d).filter(([k])=>/^class(?:room|romm)teacherid$/i.test(k)).map(([,v])=>norm(v).replace(/^−/,'-')).filter(Boolean);
        let assignment=new Set(assignments).size===1?assignments[0]:undefined;
        const item={OriginalTeacherId:+d.originalTeacherId,LectureId:+d.lectureId,ClassRoomId:+d.classroomId,
          ClassrommTeacherID:+assignment,SubjectId:d.subjectId?.trim()?Number(norm(d.subjectId)):NaN};
        const positive=n=>Number.isSafeInteger(n)&&n>0;
        let subject=d.subjectName?.trim()||'';
        if(school&&(!positive(item.ClassrommTeacherID)||!positive(item.SubjectId))){
          calendar??=await Promise.resolve(school.readRollDay(teacher,date,signal,'cover')).catch(()=>{signal.throwIfAborted();})||{};
          const period=calendar.periods?.[item.LectureId-1];
          if(period?.classRoomId===String(item.ClassRoomId)&&(!positive(item.SubjectId)||String(period.subjectId)===String(item.SubjectId))){
            if(!subject)subject=period.subjectTitle||period.subject||'';
            const explicitActivity=(/نشاط/.test(subject)||/^(1|true)$/i.test(d.isActivity)||node.closest('td')?.textContent.includes('(نشاط)'))&&Number.isSafeInteger(item.ClassrommTeacherID);
            if(!explicitActivity&&!positive(item.ClassrommTeacherID)&&positive(+period.assignmentId))item.ClassrommTeacherID=+period.assignmentId;
            if(/نشاط/.test(subject)&&/نشاط/.test(period.subjectTitle||period.subject||'')&&
              !Number.isSafeInteger(item.ClassrommTeacherID)&&/^-?\d+$/.test(String(period.assignmentId))){
              item.ClassrommTeacherID=Number(period.assignmentId);
              assignment=String(period.assignmentId);
            }
          }
        }
        const activity=/^(?:حصة)?(?:ال)?نشاط(?:الطلابي|طلابي|المدرسي|مدرسي)?$/.test(norm(subject).replace(/[()]/g,''))||
          /^(?:1|true)$/i.test(d.isActivity||'')||!!node.closest('td')?.textContent.match(/\(\s*نشاط\s*\)/);
        const where=positive(item.LectureId)?'الحصة '+item.LectureId+' · ':'';
        requireMatch(positive(item.LectureId),'رقم الحصة غير صالح في جدول التأمين.');
        requireMatch(positive(item.OriginalTeacherId),where+'تعذّر تحديد المعلم الغائب.');
        requireMatch(positive(item.ClassRoomId),where+'معرّف الفصل غير متاح.');
        requireMatch(d.dayNumber?.trim()&&+d.dayNumber===new Date(date+'T00:00Z').getUTCDay(),where+'اليوم لا يوافق تاريخ الغياب.');
        // Preserve explicit activity placeholders from the dated platform slot.
        const activityValue=value=>activity&&/^-?\d+$/.test(norm(value))&&Number.isSafeInteger(Number(norm(value)));
        const issue=!positive(item.ClassrommTeacherID)&&!activityValue(assignment)
          ?(assignment?.trim()?'لم يتأكد معرّف إسناد المعلم للفصل':'لم توفر مدرستي معرّف الإسناد')
          :!positive(item.SubjectId)&&!activityValue(d.subjectId)?'لم يتأكد معرّف المادة':'';
        requireMatch(!d.lectureClassId||Number.isSafeInteger(+d.lectureClassId),where+'معرّف الدرس غير صالح.');
        const lesson={...item,DayNumber:+d.dayNumber,LectureStartTime:d.startTime,LectureClassId:d.lectureClassId?+d.lectureClassId:null,
          ClassRoomName:d.classroomName?.trim()||'',SubjectName:subject||(activity?'نشاط':''),PeriodStartDate:date,PeriodEndDate:date,ActionType:2};
        if(issue)lesson.issue=issue;
        if(total===0&&!activity)lesson.issue='تظهر في الجدول، لكن عدّاد مدرستي يعرض صفر حصص متاحة للتأمين.';
        if(activity&&(node.matches(':disabled')||node.closest('[aria-disabled="true"]')||Number(node.value)>0))
          lesson.issue='اختيار البديل مغلق أو سبق إسناد حصة النشاط في مدرستي.';
        const previous=slots.get(item.LectureId);
        requireMatch(!previous||JSON.stringify(previous)===JSON.stringify(lesson),where+'ظهرت بيانات مختلفة لنفس الحصة في جدول التأمين.');
        slots.set(item.LectureId,lesson);
      }
      if(total===0&&!slots.size)return slots;
      requireMatch((total===undefined||total===0||slots.size===total)&&new Set([...slots.values()].map(s=>s.OriginalTeacherId)).size===1,'لم تكتمل مطابقة حصص المعلم. أعد الجلب.');
      return slots;
    }
    async function candidates(signal){
      const names=new Map();
      let pages=1;
      for(let page=1;page<=pages;page++){
        const response=await request(endpoint('GetTeachersWithCourses',{page}),signal,{...ids,page,pageNumber:page,PeriodStartDate:date,PeriodEndDate:date,sort:1});
        pages=Math.max(pages,Number(response.totalPages)||1);
        requireMatch(pages<=50,'قائمة المعلمين غير مكتملة.');
        for(const field of doc(response).querySelectorAll('select.selectaction')){
          const id=Number(field.dataset.teacherid),name=norm(field.dataset.teachername);
          if(!name||!Number.isSafeInteger(id)||id<=0||![...field.options].some(o=>o.value==='2'&&!o.disabled))continue;
          names.set(name,names.has(name)&&names.get(name)!==id?null:id);
        }
      }
      return names;
    }
    async function prepare(signal){
      const [slots,names]=await Promise.all([lessons(signal),candidates(signal)]);
      return {slots,names};
    }
    async function validate(signal,entries,original){
      const {slots,names}=await prepare(signal);
      requireMatch(entries.length===slots.size,'تغيّر عدد الحصص.');
      return Promise.all(entries.map(async e=>{
        const item=slots.get(e.slot+1),id=names.get(norm(e.name));
        requireMatch(!item?.issue,item?.issue);
        requireMatch(item&&id&&id!==item.OriginalTeacherId&&id===original.names.get(norm(e.name))&&JSON.stringify(item)===JSON.stringify(original.slots.get(e.slot+1)),'تغيّر الجدول أو توفر المعلم. أعد الجلب.');
        const result=await request(base+'IsTeacherBusyForSlotByTeacherId',signal,{day:item.DayNumber,slot:item.LectureId,teacherId:String(id),classRoomId:item.ClassRoomId},true);
        requireMatch(result.success===true,'تعذّر تأمين الحصة '+item.LectureId+' مع '+e.name+' · '+(result.message||'لم تتأكد الإتاحة'));
        return {...item,AlternativeTeacherId:id};
      }));
    }
    async function publish(signal,entries,original){
      const payload=await validate(signal,entries,original);
      let result;
      try{result=await request(base+'InsertAlternativeTeacherSettings',signal,payload,true);}
      catch{throw Error('لم يصل رد النشر. راجع سجل عدم التوافر قبل إعادة المحاولة.');}
      requireMatch(result?.success===true,result?.message||'لم تؤكد مدرستي النشر.');
    }
    async function records(signal,requested=[date],onlyWaiting=false,onPartial=()=>{}){
      const confirmed=new Set();
      const found=new Map();
      let pages=1;
      const calendar=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
      const key=parts=>parts.map(Number).join('-');
      const dates=new Map();
      for(const day of requested){
        const hijri=calendar.formatToParts(new Date(day+'T12:00Z'));
        dates.set(key(day.split('-')),day);
        dates.set(key(['year','month','day'].map(k=>hijri.find(p=>p.type===k).value)),day);
      }
      for(let page=1;page<=pages;page++){
        const res=await request(endpoint('GetTeacherStatus',{page}),signal,{...ids,page,pageNumber:page});
        const table=doc(res?.Html??res);
        requireMatch(typeof (res?.html??res?.Html)==='string'||table.querySelector('table'),'تعذرت قراءة سجل التأمين.');
        pages=Math.max(pages,Number(res.totalPages)||1,...[...table.querySelectorAll('[data-page]')].map(n=>Number(n.dataset.page)||1));
        requireMatch(Number.isInteger(pages)&&pages<=50,'سجل التأمين غير مكتمل.');
        for(const row of table.querySelectorAll('tbody tr')){
          const cells=[...row.cells].map(c=>c.textContent.trim().replace(/\s+/g,' '));
          if(cells.length<4||!row.querySelector('td'))continue;
          // Completed assignments can omit the action column or its button.
          if(cells.length===4)cells.unshift('');
          if(/ملغى|ملغي|تم إلغاء/.test(cells[2]))continue;
          const id=row.getAttribute('row-id-enc')||row.querySelector('[row-id-enc]')?.getAttribute('row-id-enc');
          const raw=cells[4].replace(/[٠-٩]/g,n=>'٠١٢٣٤٥٦٧٨٩'.indexOf(n)).replace(/[\u200e\u200f\u061c]/g,'');
          const stamp=raw.match(/(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})/);
          if(!stamp){onPartial();continue;}
          const parts=stamp.slice(1);
          const recordDay=dates.get(key(parts[0].length===4?parts:parts.reverse()));
          if(!recordDay)continue;
          const time=raw.replace(stamp[0],'').trim();
          const alt=cells[1];
          if(!alt||!/[\p{L}]/u.test(alt)){onPartial();continue;}
          if(onlyWaiting){
            if(norm(cells[2])==='انتظار'&&/\p{L}/u.test(alt))confirmed.add(recordDay);
            if(confirmed.size===requested.length)return confirmed;
            continue;
          }
          const slot=row.dataset.lectureId||time||'—';
          const room=row.dataset.classroomName||row.querySelector('[data-classroom-name]')?.dataset.classroomName||'—';
          const values=[teacher.name,alt,slot,room,cells[3],cells[2]||'—',''];
          const recordKey=JSON.stringify([recordDay,id||null,...values]);
          found.set(recordKey,{recordDay,values});
        }
      }
      return onlyWaiting?confirmed:[...found.values()];
    }
    return {prepare,validate,publish,records,scheduleSlots};
  }
  function report(ui,school,p,scope,verify){
    const {controls,body,status,results}=p,layout=globalThis.TaqareeriInsightPrint;
    const date=ui.field(controls,'تاريخ التأمين','input',{type:'date',value:school.localDate()});
    const settings=layout.options(body);
    body.insertBefore(settings.element,status);
    const columns=['المعلم الغائب','المعلم البديل','رقم الحصة','الفصل','المادة','التكليف','توقيع البديل','ملاحظات'];
    const title='سجل تأمين الانتظار في منصة مدرستي';
    function currentPage(error){
      try{
        if(!/extension context invalidated/i.test(error?.message||'')&&
          (!location.hostname.endsWith('.madrasati.sa')||globalThis.chrome?.runtime?.id))return true;
      }catch{/* Chrome may have already detached this page. */}
      const notice=ui.element('div','انقطع اتصال الصفحة بالإضافة. حدّث صفحة مدرستي ثم افتح تقرير التأمين واجلبه من جديد. ');
      notice.style.cssText='background:#fff4d4;color:#754600;padding:10px;border-radius:8px';
      notice.setAttribute('role','alert');
      notice.append(ui.button('تحديث صفحة مدرستي',()=>location.reload()));
      status.replaceChildren(notice);
      notice.scrollIntoView({block:'nearest'});
      return false;
    }
    date.onchange=()=>{results.replaceChildren();status.textContent='';};
    controls.append(ui.button('جلب تقرير التأمين',()=>p.run(async(signal,update)=>{
      if(!currentPage())return;
      verify();date.onchange();
      const day=date.value;
      requireMatch(day,'اختر التاريخ.');
      const roster=await school.loadTeachers(signal,{temporary:true});
      settings.auto(roster.schoolName||school.currentSchoolName(scope));
      const rows=[],failed=[],days=new Map();
      let partial=false;
      function calendar(teacher){
        if(!days.has(teacher))days.set(teacher,Promise.resolve().then(()=>school.readRollDay(teacher,day,signal,'cover')).catch(()=>{signal.throwIfAborted();}));
        return days.get(teacher);
      }
      let next=0,done=0;
      async function worker(){
        while(next<roster.teachers.length){
          const t=roster.teachers[next++];
          verify();signal.throwIfAborted();
          try{
            const api=service(scope,t,day,verify);
            const records=(await api.records(signal,[day],false,()=>{partial=true;})).map(item=>item.values);
            for(const record of records){record.teacher=t;rows.push(record);}
            const needs=r=>r[3]==='—'||!/^\d+$/.test(r[2]);
            if(records.some(needs)){
              function resolve(periods,alternate=null){
                for(const r of records.filter(needs)){
                  if(alternate&&alternate!==r)continue;
                  const slot=/^\d+$/.test(r[2])?Number(r[2]):0;
                  const clock=r[2].match(/\d{1,2}:\d{2}(?::\d{2})?\s*(?:ص|م|am|pm)?/i);
                  const minute=clock?school.startMinutes(clock[0]):null;
                  const matches=periods.filter((lesson,i)=>lesson&&
                    (slot?i+1===slot:minute!=null&&lesson.startMinutes===minute));
                  if(matches.length!==1)continue;
                  const lesson=matches[0];
                  if(alternate&&![lesson.subject,lesson.subjectTitle].some(v=>v&&norm(v)===norm(r[4])))continue;
                  if(r[3]!=='—'&&lesson.classroom&&norm(r[3])!==norm(lesson.classroom))continue;
                  if(r[3]==='—'&&lesson.classroom)r[3]=lesson.classroom;
                  r[2]=String(periods.indexOf(lesson)+1);
                }
              }

              resolve((await calendar(t))?.periods||[]);
              if(records.some(needs)){
                try{
                  const grid=[];
                  for(const [number,item] of await api.scheduleSlots(signal)){
                    if(number<=24)grid[number-1]={classroom:item.ClassRoomName,startMinutes:school.startMinutes(item.LectureStartTime.slice(11,16))};
                  }
                  resolve(grid);
                }catch{signal.throwIfAborted();}
              }
              for(const r of records.filter(needs)){
                const candidates=roster.teachers.filter(other=>other!==t&&norm(other.name)===norm(r[1]));
                if(candidates.length===1)resolve((await calendar(candidates[0]))?.periods||[],r);
              }
            }
          }
          catch{signal.throwIfAborted();failed.push(t.name);}
          update('قراءة سجلات التأمين',++done,roster.teachers.length);
        }
      }
      await Promise.all(Array.from({length:4},worker));verify();signal.throwIfAborted();
      const unresolved=rows.filter(r=>r[3]==='—').length;
      const unknownSlots=rows.filter(r=>!/^\d+$/.test(r[2])).length;
      const warning=[partial?'تعذرت قراءة بعض صفوف التأمين. يظهر ما أمكن تأكيده.':'',unknownSlots?'رقم الحصة غير مؤكد في '+unknownSlots+' من التكليفات. يظهر الوقت المتاح في الملاحظات.':'',unresolved?'تعذّر تحديد الفصل لـ '+unresolved+' من التكليفات':'',roster.incomplete?'قائمة المعلمين جزئية':'',failed.length?'تعذرت قراءة سجلات '+failed.length+' من المعلمين':''].filter(Boolean).join(' · ');
      status.textContent=warning;
      if(!rows.length){
        results.append(ui.element('p',warning?'لم تتوفر سجلات مؤكدة ضمن البيانات المقروءة.':'لا توجد تأمينات مسجلة في هذا اليوم.'));
        return;
      }
      rows.sort((a,b)=>a[0].localeCompare(b[0],'ar')||a[2].localeCompare(b[2],'ar',{numeric:true}));
      const output=ui.element('div'),actions=ui.element('div',null,{class:'toolbar'});
      const hijri=new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{dateStyle:'long',timeZone:'Asia/Riyadh'}).format(new Date(day+'T12:00Z'));
      const groups=new Map();
      for(const row of rows){
        const time=/^\d+$/.test(row[2])?'':row[2];
        row.push(time&&time!=='—'?time:'');
        if(time)row[2]='—';
        if(!groups.has(row.teacher))groups.set(row.teacher,[]);
        groups.get(row.teacher).push([row[2],row[3],row[4],row[1],'',[row[7],row[5]==='انتظار'?'':row[5]].filter(Boolean).join(' · ')]);
      }
      function render(printing=false){
        output.replaceChildren();
        let sheet;
        for(const [{name},items] of groups){
          if(!sheet){
            sheet=ui.element('section');
            output.append(sheet);
            const meta=ui.element('div','رمز النموذج ( و.ت.ع.ن - 01 - 01 )');
            meta.style.cssText='display:flex;justify-content:space-between;font-size:90%;margin-bottom:2mm';
            sheet.append(meta);
            const footer=ui.element('div','وكيل الشؤون التعليمية / ………………………');
            footer.style.cssText='display:flex;justify-content:space-between;break-inside:avoid;break-before:avoid';
            footer.append(ui.element('span','التوقيع ………………………'));
            sheet.append(footer);
          }
          const block=ui.element('article');
          block.style.cssText='break-inside:avoid;margin-bottom:3mm';
          const intro=ui.element('div','زملائي المعلمين / نظراً لغياب الأخ الزميل ');
          intro.style.cssText='text-align:right;line-height:1.45;margin-bottom:1mm';
          const absent=ui.element('strong',name);
          absent.style.fontSize='92%';
          intro.append(absent,' لهذا اليوم '+school.weekdays[school.weekday(day)],ui.element('br'),'الموافق '+hijri+' آمل تسديد مكانه حسب الجدول الموضح والتوقيع بالعلم، ولكم جزيل الشكر.');
          const table=ui.table(['رقم الحصة','الفصل','المادة','المعلم المنتظر','التوقيع','ملحوظات'],items);
          const caption=ui.element('div',null,{class:'cover-name'});
          caption.append(ui.element('span','المعلم الغائب'),ui.element('strong',name),ui.element('span','عدد التكليفات '+items.length));
          intro.className='cover-intro';
          table.style.cssText='table-layout:fixed;margin:0';
          [...table.rows[0].cells].forEach((c,i)=>c.style.width=[10,13,18,27,17,15][i]+'%');
          for(const row of table.rows){
            for(const cell of row.cells)cell.style.cssText+=';height:7mm;padding:1px 3px;line-height:1.2;box-sizing:border-box';
            row.cells[3].style.setProperty('font-size','90%','important');
          }
          if(!printing)block.append(caption);
          block.append(intro,table);
          sheet.insertBefore(block,sheet.lastElementChild);
        }
      }
      render();
      const preview=ui.element('div',null,{class:'cover-preview'});
      const style=ui.element('style',`
        .cover-preview{max-width:1140px;margin:auto;padding:8px}
        .cover-preview .cover-bar,.cover-preview .cover-name{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
        .cover-preview .cover-bar{margin-bottom:18px;color:#123e40}
        .cover-preview .toolbar{margin-inline-start:auto}
        .cover-preview article{background:white;border:1px solid #c7dfda;border-radius:12px;overflow:auto}
        .cover-preview .cover-name{background:#e2f2ef;padding:12px 16px;color:#135c54;font-size:14px}
        .cover-preview .cover-name strong{color:#113e41;font-size:16px}
        .cover-preview .cover-name span:last-child{margin-inline-start:auto;border-radius:20px;background:white;padding:3px 12px}
        .cover-preview section>div,.cover-preview .cover-intro{display:none!important}
        .cover-preview article table{width:100%;min-width:690px;border-collapse:collapse}
        .cover-preview article table :is(th,td){text-align:center!important;vertical-align:middle;height:40px!important;line-height:1.5!important;padding:5px!important;font-size:14px!important}
        .cover-preview article table th{background:#164d50;color:white;position:static}
        .cover-preview article td:first-child{font-weight:700;color:#096b60}
      `);
      const bar=ui.element('div',null,{class:'cover-bar'});
      bar.append(ui.element('strong',title),ui.element('span',hijri),ui.element('span','الغائبون '+groups.size+' · التكليفات '+rows.length),actions);
      preview.append(style,bar,output);
      const run=fn=>async()=>{try{if(!currentPage())return;verify();await fn();}catch(e){if(currentPage(e))status.textContent=globalThis.TaqareeriAlertText(e.message);}};
      actions.append(ui.button('طباعة أو حفظ PDF',run(()=>{render(true);try{layout.print(ui,title,output,'duty',settings,fitCoverPages);}finally{render();}}),true),
        ui.button('تنزيل Excel',run(()=>ui.downloadExcel(title+' - '+day+(warning?' - جزئي':''),columns,rows,[30,30,14,16,26,18,25,22],'A'))));
      results.append(preview);
    }),true));
  }
  function fitCoverPages(copy,options){
    const portrait=options.direction==='portrait';
    // A4 with 9 mm margins on each side, plus 2 mm for print rounding.
    const maxHeight=(portrait?277:190)*96/25.4;
    copy.style.cssText='width:'+(portrait?192:279)+'mm;margin:auto';
    const template=copy.querySelector('section');
    const blocks=[...template.querySelectorAll('article')];
    blocks.forEach(block=>block.remove());
    template.style.display='flow-root';
    const footer=template.querySelector('.ins-sign').previousElementSibling;
    footer.classList.add('cover-footer');
    template.remove();
    let sheet;
    function nextPage(){
      sheet=template.cloneNode(true);
      copy.append(sheet);
    }
    nextPage();
    for(const block of blocks){
      const end=sheet.querySelector('.cover-footer');
      const hasTeacher=!!sheet.querySelector('article');
      sheet.insertBefore(block,end);
      if(hasTeacher&&sheet.getBoundingClientRect().height>maxHeight){
        nextPage();
        sheet.insertBefore(block,sheet.querySelector('.cover-footer'));
      }
    }
  }
  async function waitingDays(scope,teacher,dates,signal,verify){
    return service(scope,teacher,dates[0],verify).records(signal,dates,true);
  }
  // Keep only date flags for this run. Never share them across schools or refreshes.
  function absenceLookup(school,scope,signal){
    if(!scope)return;
    const checked=new Map();
    function verify(){
      signal.throwIfAborted();
      requireMatch(scope===school.selectedSchoolId(),'تغيّرت المدرسة. أعد جلب التقرير.');
    }
    return async (teacher,dates)=>{
      verify();
      if(!checked.has(teacher))checked.set(teacher,new Map());
      const known=checked.get(teacher);
      const pending=dates.filter(date=>!known.has(date));
      if(pending.length){
        const found=await waitingDays(scope,teacher,pending,signal,verify).catch(()=>new Set());
        verify();
        for(const date of pending)known.set(date,found.has(date));
      }
      return new Set(dates.filter(date=>known.get(date)));
    };
  }
  async function hasWaitingCover(scope,teacher,date,signal,verify){
    return (await waitingDays(scope,teacher,[date],signal,verify)).has(date);
  }
  async function markWeek(school,teachers,rows,dates,signal,lookup){
    const scope=school.selectedSchoolId();
    if(!scope)return;
    const verify=()=>{
      signal.throwIfAborted();
      requireMatch(scope===school.selectedSchoolId(),'تغيّرت المدرسة. أعد جلب التقرير.');
    };
    let cursor=0;
    async function worker(){
      while(cursor<rows.length){
        const index=cursor++,row=rows[index];
        const pending=row.days.flatMap((day,i)=>!day.coveredAbsence&&!day.holiday&&(day.empty||day.scheduleMissing)&&!day.periods.some(Boolean)?[i]:[]);
        if(!pending.length)continue;
        verify();
        let confirmed;
        try{confirmed=await (lookup||absenceLookup(school,scope,signal))(teachers[index],pending.map(i=>dates[i]));}
        catch{verify();continue;}
        verify();
        for(const i of pending)if(confirmed.has(dates[i])){
          row.days[i]={...row.days[i],coveredAbsence:true,empty:true,error:'',dateUnconfirmed:false};
        }
      }
    }
    await Promise.all(Array.from({length:Math.min(4,rows.length)},worker));
  }
  function cover(ui,school,p,scope,verify,mode){
    if(mode==='coverReport')return report(ui,school,p,scope,verify);
    const {controls,status,results}=p,{element:el,button:btn}=ui;
    function published(target,message){
      const mark=el('span','✓ '+message);
      mark.style.cssText='display:inline-block;background:#dcfce7;color:#146534;border:1px solid #86dbac;border-radius:8px;padding:5px 12px;font-weight:700';
      mark.setAttribute('role','status');
      target.replaceChildren(mark);
    }
    const date=ui.field(controls,'تاريخ الغياب','input',{type:'date',value:school.localDate()});
    const picker=ui.field(controls,'إضافة معلم غائب','select');
    const absent=new Set(),chips=el('div',null,{class:'toolbar'});
    p.body.insertBefore(chips,status);
    function draw(){
      reset();chips.replaceChildren();
      for(const [i,t] of roster.teachers.entries()){
        picker.options[i+1].disabled=absent.has(i);
        if(absent.has(i)){
          const remove=btn(t.name+'  ×',()=>{absent.delete(i);draw();});
          remove.title='إزالة من الغائبين';
          remove.style.cssText='background:#fff0eb;color:#953e26;border-color:#ecc5b7';
          chips.append(remove);
        }
      }
      status.textContent=absent.size?'المعلمون الغائبون '+absent.size+' · اختر اسمًا آخر لإضافته أو اضغط الاسم لإزالته.':'اختر معلمًا أو أكثر.';
    }

    let roster;
    const reset=()=>{results.replaceChildren();status.textContent='';};
    date.onchange=reset;
    picker.onchange=()=>{
      if(!picker.value)return;
      absent.add(Number(picker.value));picker.value='';draw();
    };
    const load=async(signal,update)=>{
      reset();verify();
      requireMatch(absent.size&&date.value&&school.weekday(date.value)<5,'اختر المعلمين ويومًا دراسيًا من الأحد إلى الخميس.');
      const day=date.value,staff=roster.teachers,groups=[],skipped=[];
      for(const index of absent){
        const teacher=staff[index];
        update('جلب حصص '+teacher.name);
        try{
          const api=service(scope,teacher,day,verify,school);
          const original=await api.prepare(signal);
          groups.push({index,teacher,api,original});
        }catch(e){signal.throwIfAborted();skipped.push(teacher.name+' · '+globalThis.TaqareeriAlertText(e.message));}
      }
      requireMatch(groups.length,skipped.join(' / '));
      const absentIds=new Set(groups.map(g=>g.original.slots.values().next().value.OriginalTeacherId));
      requireMatch(absentIds.size===groups.length,'تكرر معرّف معلم غائب. راجع الأسماء.');
      const absentNames=new Set([...absent].map(i=>norm(staff[i].name)));
      let count=0;
      const rows=await school.readWeek(staff,[day],signal,()=>update('فحص جداول المعلمين',++count,staff.length),()=>update('إعادة فحص الجداول'),{
        directCalendar:true,verifySelectedDate:true,includeSubjects:true,requirePreparation:false,maxOpenSchedules:4
      });
      verify();signal.throwIfAborted();
      const days=staff.map((_,i)=>rows[i]?.days?.[0]);
      const verified=days.map(d=>Boolean(d&&!d.error&&!d.holiday&&Array.isArray(d.periods)&&(d.empty||d.periods.some(Boolean))));
      const counts=days.map((d,i)=>verified[i]?d.periods.filter((lesson,k)=>lesson&&!school.breakPeriod(d,k)).length:0);
      const missing=verified.filter(v=>!v).length;
      const nameCounts=new Map();
      for(const t of staff)nameCounts.set(norm(t.name),(nameCounts.get(norm(t.name))||0)+1);
      const lessons=groups.flatMap(group=>{
      const {original,index}=group;
      const reasons=staff.map(t=>{
        const name=norm(t.name),id=original.names.get(name);
        if(nameCounts.get(name)>1||id===null)return 'تعذّرت مطابقة الاسم المتكرر';
        if(!id)return 'لم يتأكد خيار انتظار في مدرستي';
        return '';
      });
      return [...original.slots].sort(([a],[b])=>a-b).map(([number,lesson])=>{
        const slot=number-1;
        const candidates=staff.map((_,i)=>i).filter(i=>{
          const d=days[i];
          return !absent.has(i)&&!absentNames.has(norm(staff[i].name))&&!absentIds.has(original.names.get(norm(staff[i].name)))
            &&verified[i]&&(d.empty||slot<d.periods.length)&&!d.periods[slot]&&!school.breakPeriod(d,slot);
        }).sort((a,b)=>Number(!!reasons[a])-Number(!!reasons[b])||counts[a]-counts[b]||staff[a].name.localeCompare(staff[b].name,'ar'));
        const fallback=days[index]?.periods?.[slot];
        return {group,reasons,slot,number,issue:lesson.issue,room:lesson.ClassRoomName||fallback?.classroom||'—',subject:lesson.SubjectName||fallback?.subject||'—',candidates};
      });
      });
      const heading=el('h2','توزيع الانتظار'+'  ·  '+school.weekdays[school.weekday(day)]+'  ·  '+day);
      const badge=el('p'),summary=el('div'),actions=el('div',null,{class:'toolbar'});
      const choices=lessons.map(x=>{
        const input=el('select',null,{'aria-label':x.group.teacher.name+' · الحصة '+x.number});
        input.style.width='100%';
        if(x.issue)return {x,input:el('span','غير متاح'),note:el('span'),available:el('span')};
        input.add(new Option(x.candidates.length?'اختر معلم الانتظار':'لا يوجد بديل متاح',''));
        for(const i of x.candidates){
          const after=counts[i]>0&&!days[i].periods.some((l,k)=>k>x.slot&&l&&!school.breakPeriod(days[i],k));
          const label=[staff[i].name,counts[i]+' حصص',after?'بعد آخر حصة':'',counts[i]>=5?'⚠ يتجاوز خمس حصص':'',x.reasons[i]].filter(Boolean).join(' · ');
          input.add(new Option(label,i));
        }
        return {x,input,note:el('span'),available:el('span')};
      });
      const table=ui.table(['المعلم الغائب','الحصة','الفصل','المادة','المتاحون','المعلم البديل','الحالة'],
        choices.map(({x,input,note,available})=>[x.group.teacher.name,x.number,x.room,x.subject,available,input,note]));
      const identity=(x,i)=>x.group.original.names.get(norm(staff[i].name));
      const review=btn('مراجعة التوزيع',()=>{
        if(!refresh())return;
        const entries=choices.map(({x,input,note})=>({group:x.group,slot:x.slot,name:staff[Number(input.value)].name,room:x.room,subject:x.subject,warning:note.textContent,state:el('span','مسودة')}));
        const batches=groups.map(group=>({...group,items:entries.filter(e=>e.group===group)}));
        summary.replaceChildren(el('h3','مراجعة توزيع الانتظار ليوم واحد'),ui.table(['المعلم الغائب','المعلم البديل','الحصة','الفصل','المادة','الحمل اليومي','حالة النشر'],entries.map(e=>[e.group.teacher.name,e.name,e.slot+1,e.room,e.subject,e.warning,e.state])));
        async function preflight(signal,update){
          for(const group of batches){
            update('فحص تعارضات '+group.teacher.name);
            await group.api.validate(signal,group.items,group.original);
            verify();signal.throwIfAborted();
          }
        }
        const validate=btn('التحقق من الإسناد في مدرستي',()=>p.run(async(signal,update)=>{
          await preflight(signal,update);
          status.textContent='تأكد توفر البدلاء. سيُنشر توزيع كل معلم بالتتابع بعد اعتمادك.';
          const approve=btn('اعتماد التوزيع ونشره في مدرستي',()=>p.run(async(stop,progress)=>{
            approve.remove();
            let done=0;
            try{
              await preflight(stop,progress);
              for(const g of batches){
                progress('اعتماد توزيع '+g.teacher.name,done,batches.length);
                g.items.forEach(e=>e.state.textContent='جارٍ التحقق والنشر');
                try{await g.api.publish(stop,g.items,g.original);}
                catch(error){g.items.forEach(e=>e.state.textContent='لم يتأكد الاعتماد');throw error;}
                done++;
                g.items.forEach(e=>published(e.state,'معتمد'));
              }
              published(status,'تم نشر توزيع الانتظار بنجاح في مدرستي');
              status.append(' · عدد المعلمين الغائبين '+done+' · التقرير متاح في «تقرير التأمين اليومي».');
            }finally{
              if(done<batches.length)summary.append(el('p','تأكد اعتماد '+done+' من '+batches.length+'. توقف التنفيذ. راجع سجل اليوم قبل إعادة الجلب.'));
              actions.remove();table.remove();badge.remove();
            }
          }),true);
          validate.replaceWith(approve);
        }),true);
        summary.append(validate);summary.scrollIntoView({block:'nearest'});
      },true);
      function refresh(){
        summary.replaceChildren();
        const selected=choices.filter(c=>!c.x.issue&&c.input.value!=='');
        let valid=selected.length===choices.length;
        for(const {input,note,x,available} of choices){
          if(x.issue){note.textContent=x.issue;note.style.color='#ad251c';available.textContent='—';continue;}
          const taken=new Set(selected.filter(c=>c.input!==input&&c.x.slot===x.slot).map(c=>identity(c.x,Number(c.input.value))));
          let free=0;
          for(const o of [...input.options].slice(1)){
            const i=Number(o.value);
            o.disabled=!!x.reasons[i]||taken.has(identity(x,i));
            if(!o.disabled)free++;
          }
          available.textContent=String(free);
          const conflict=input.value!==''&&input.selectedOptions[0].disabled;
          if(conflict)valid=false;
          const times=input.value===''?0:selected.filter(c=>identity(c.x,Number(c.input.value))===identity(x,Number(input.value))).length;
          const total=times?counts[Number(input.value)]+times:0;
          const warning=total>5;
          note.textContent=conflict?'تعارض في الحصة':times?[total+' حصص مع الانتظار',times>1?times+' انتظار':'',warning?'⚠ يتجاوز خمس حصص':''].filter(Boolean).join(' · '):'بانتظار الاختيار';
          note.style.color=conflict?'#ad251c':warning?'#914800':times?'#096659':'#925000';
          note.style.background=warning?'#fff0bf':'transparent';
        }
        badge.textContent='تم اختيار البدلاء لـ '+selected.length+' من '+choices.length+' حصص';
        review.disabled=!valid;
        status.textContent=(choices.some(c=>c.x.issue)?'راجع الحصص غير المؤكدة قبل اعتماد التوزيع. ':'')+(missing?'تعذّر التحقق من '+missing+' من الجداول. ':'')+'المتاحون حسب مدرستي. يُستبعد الغائبون والبديل المكلّف في نفس الحصة.';
        return valid;
      }
      for(const c of choices)c.input.onchange=refresh;
      actions.append(review,btn('مسح الاختيارات',()=>{for(const c of choices)c.input.value='';refresh();}));
      if(skipped.length)results.append(el('p','خارج التوزيع · '+skipped.join(' / ')));
      results.append(heading,badge,table,actions,summary);refresh();
    };
    const go=btn('جلب الجدول والمتاحين',()=>p.run(load),true);
    controls.append(go);
    go.disabled=true;
    p.run(async signal=>{
      roster=await school.loadTeachers(signal,{temporary:true});verify();
      picker.add(new Option('اختر المعلم',''));
      roster.teachers.forEach((t,i)=>picker.add(new Option(t.name,i)));
      go.disabled=false;
      status.textContent=roster.incomplete?'قراءة قائمة المعلمين جزئية.':'اختر التاريخ والمعلم لعرض الحصص.';
    });
  }
  return Object.assign(cover,{hasWaitingCover,markWeek,absenceLookup});
})();
