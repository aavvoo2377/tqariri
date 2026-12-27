globalThis.TaqareeriInsights=(()=>{
  const titles={ready:'الجاهزية المدرسية',match:'مطابقة الإسنادات مع الجدول',duty:'سجل توزيع الانتظار اليومي',weeklyAudit:'التقرير الأسبوعي الموحد',elements:'فحص عناصر التحضير',awards:'شهادات التميز',manager:'لوحة مدير المدرسة الشاملة',individual:'تقرير المعلم المتكامل'};
  const pct=(n,d)=>d?+(100*n/d).toFixed(1)+'%':'—';
  const key=v=>String(v??'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/[\p{M}ـ]/gu,'').replace(/[٠-٩]/g,n=>String(n.charCodeAt(0)&15)).replace(/\s+/g,' ').trim();
  function managerPrepared(lesson){
    if(['sync','async','prepared'].includes(lesson.state))return true;
    return [lesson.subject,lesson.calendarSubject,lesson.title].some(value=>
      /^(?:(?:حص[ةه] )?(?:ال)?نشاط(?: (?:ال)?(?:طلابي|مدرسي))?|activity)$/i.test(
        key(value).replace(/[()（）\u061c\u200e\u200f]/g,'').trim()));
  }
  const measures={homework:'الواجبات',tests:'الاختبارات',activities:'الأنشطة',objectives:'الأهداف',resources:'الوسائل'};
  function assignmentLookup(teachers){
    const full=new Map(),short=new Map();
    const parts=name=>key(name).replace(/[\u200e\u200f\u061c]/g,'').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/عبد\s+(?=ال)/g,'عبد').trim().split(/\s+/);
    const pair=a=>a[0]+' '+a.at(-1);
    function add(map,k,t){map.set(k,map.has(k)?null:t);}
    for(const t of teachers){
      const a=parts(t.name);
      add(full,a.join(''),t);
      if(a.length>=2)add(short,pair(a),t);
    }
    return name=>{
      const a=parts(name);
      if(a.length===2)return short.get(pair(a));
      return full.get(a.join(''))??(a.length>2?short.get(pair(a)):undefined);
    };
  }
  function allocate(rows,absent,day,project,teachers,school,id,pool=null){
    const assigned=new Map(),load=rows.map(()=>0),output=[];
    const E=globalThis.TaqareeriTimetableEngine,A=globalThis.TaqareeriTeacherAssignments;
    const ids=teachers.map(t=>A.scopedTeacherId(t,id));
    const planned=ids.map(pid=>pid&&project?.teachers.find(t=>t.platformId===pid));
    const obligations=planned.map(t=>t?project.lessons.filter(l=>l.teacherId===t.id&&l.day===day):[]);
    const priority=(i,s)=>obligations[i].some(l=>l.slot===s&&l.kind==='duty');
    const schedule=rows.map(r=>r.days[0]);
    const counts=schedule.map(d=>d?.periods?.filter((l,s)=>l&&!school.breakPeriod(d,s)).length||0);
    for(const a of absent){
      const d=schedule[a];
      if(!d||d.error&&!d.empty){output.push(Object.assign([rows[a].name,'—','—','—','جدول غير متحقق',''],{a}));continue;}
      (d.periods||[]).forEach((l,s)=>{
        if(!l||school.breakPeriod(d,s))return;
        const candidates=schedule.map((_,i)=>i).filter(i=>{
          const v=schedule[i],t=planned[i];
          return (!pool||pool.has(i))&&!absent.has(i)&&v&&!v.error&&Array.isArray(v.periods)&&s<v.periods.length&&!v.periods[s]&&!school.breakPeriod(v,s)
            &&(!project||t&&E.available(t,day))&&!obligations[i].some(x=>x.slot===s&&x.kind!=='duty')
            &&counts[i]<5;
        }).sort((i,j)=>Number(priority(j,s))-Number(priority(i,s))||load[i]-load[j]||counts[i]-counts[j]||i-j);
        const automatic=i=>schedule[i].periods.some((lesson,k)=>k>s&&lesson&&!school.breakPeriod(schedule[i],k));
        const i=candidates.find(j=>automatic(j)&&load[j]===0&&counts[j]<5&&!assigned.has(j+':'+s));
        if(i!==undefined){assigned.set(i+':'+s,true);load[i]++;}
        output.push(Object.assign([rows[a].name,s+1,l.classroom,l.subject,i===undefined?'يحتاج تحديد بديل':rows[i].name,''],{a,s,i,candidates,automatic,counts}));
      });
    }
    return output.sort((a,b)=>a[1]-b[1]);
  }
  function transfer(state,rows,school){
    const E=globalThis.TaqareeriTimetableEngine;
    const next=structuredClone(state);
    if(!rows?.length||!state.courses.length)throw Error('اجلب الإسنادات وجدول نور أولًا.');
    next.lessons=rows.map(([name,period,room,subject,teacher,grade],i)=>{
      const day=state.days.map(key).indexOf(key(name)),label=key(period).replace(/^الحصه |^الحصة /,'');
      const slot=/^\d+$/.test(label)?Number(label)-1:school.ordinals.map(key).indexOf(label);
      const rooms=state.rooms.filter(r=>[r.name,r.fullName].map(key).includes(key(room))||key(r.name)===key(grade+' '+room));
      const staff=state.teachers.filter(t=>key(t.name)===key(teacher));
      const courses=state.courses.filter(c=>c.enabled&&c.teacherId===staff[0]?.id&&c.roomId===rooms[0]?.id&&key(c.subject)===key(subject));
      if(!room||!teacher||!subject||day<0||slot<0||slot>=state.periods||rooms.length!==1||staff.length!==1||courses.length!==1)
        throw Error('تعذرت مطابقة '+[name,period,room,subject,teacher].join(' · '));
      return {id:'noor'+i,kind:'lesson',day,slot,teacherId:staff[0].id,roomId:rooms[0].id,courseId:courses[0].id};
    });
    if(state.courses.some(c=>c.enabled&&(!c.count||next.lessons.filter(l=>l.courseId===c.id).length!==c.count)))throw Error('عدد حصص نور لا يطابق احتياج جميع الإسنادات. راجع الحصص قبل الاستيراد.');
    next.lessons.push(...state.lessons.filter(l=>l.kind==='duty'));
    next.transferLog=[];
    return E.validate(next,state.schoolId);
  }
  async function summaries(school,scope){
    const result=await chrome.runtime.sendMessage({type:'tq:summary',school,scope});
    if(!result?.ok)throw Error(result?.error||'تعذرت قراءة ملخصات نور.');
    return result.reports;
  }
  function open(mode,ui,school,check,services){
    const title=titles[mode],panel=ui.panel(title),{controls,results,status}=panel;
    const el=ui.element,button=ui.button,field=(label,tag,attrs)=>ui.field(controls,label,tag,attrs);
    const today=school.localDate(),week=school.shiftDate(today,-school.weekday(today));
    panel.dialog.addEventListener('close',()=>panel.dialog.remove(),{once:true});
    const byDay=mode==='duty',integrated=['manager','individual'].includes(mode);
    const date=['ready','match','awards'].includes(mode)?null:field(byDay?'اليوم':'تاريخ داخل الأسبوع','input',{type:'date',value:byDay?today:week});
    const threshold=mode==='awards'?field('الحد الأدنى للتفاعل %','input',{type:'number',min:0,max:100,value:90}):null;
    const points=mode==='awards'?field('أدنى نقاط التميز (اختياري)','input',{type:'number',min:0}):null;
    const layout=globalThis.TaqareeriInsightPrint;
    const settings=layout.options(panel.body);
    panel.body.insertBefore(settings.element,status);
    if(mode==='awards'){
      const refresh=()=>{
        const options=settings.read();
        for(const card of results.querySelectorAll('.ins-cert')){
          card.firstElementChild.replaceWith(layout.header(options));
          card.lastElementChild.replaceWith(layout.sign(options));
        }
      };
      settings.element.addEventListener('change',refresh);
      settings.element.addEventListener('input',refresh);
    }
    settings.auto(school.currentSchoolName(school.selectedSchoolId()));
    const choice=['individual','awards'].includes(mode)?field(mode==='awards'?'المستفيد':'المعلم','select'):null;
    const absent=new Set(),pool=new Set(),excluded=new Set();
    let dutyPrint;
    function picker(){
      const wrap=el('div');wrap.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:10px 0';
      panel.body.insertBefore(wrap,settings.element);
      const lists=[];
      for(const [label,set] of [['المعلمون الغائبون',absent],['المعلمون المتاحون للتغطية',pool]]){
        const card=el('div'),title=el('strong'),search=el('input',null,{placeholder:'بحث باسم المعلم',type:'search'}),list=el('div');
        card.style.cssText='display:grid;gap:7px;background:white;border:1px solid #cbe2dd;border-radius:12px;padding:12px';
        list.style.cssText='height:144px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));align-content:start';
        const refresh=()=>{
          title.textContent=label+' · '+set.size;
          list.replaceChildren();
          roster.teachers.forEach((t,i)=>{
            if(set===pool&&absent.has(i)||!key(t.name).includes(key(search.value)))return;
            const box=el('input',null,{type:'checkbox'}),row=el('label');
            row.style.cssText='padding:5px;cursor:pointer;display:flex;align-items:center;gap:6px';
            box.checked=set.has(i);
            if(box.checked)row.style.background=set===pool?'#e2f6ef':'#ffeae7';
            box.onchange=()=>{
              const y=list.scrollTop;
              if(box.checked)set.add(i);else set.delete(i);
              if(set===pool){if(box.checked)excluded.delete(i);else excluded.add(i);}
              if(set===absent){if(box.checked)pool.delete(i);else if(!excluded.has(i))pool.add(i);}
              lists.forEach(f=>f());list.scrollTop=y;reset();
            };
            row.append(box,t.name);list.append(row);
          });
        };
        const bar=el('div');bar.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap';
        bar.append(title,button('مسح التحديد',()=>{if(set===absent)absent.forEach(i=>{if(!excluded.has(i))pool.add(i);});else pool.forEach(i=>excluded.add(i));set.clear();lists.forEach(f=>f());reset();}));
        if(set===pool)bar.append(button('تحديد الجميع',()=>{roster.teachers.forEach((_,i)=>{if(!absent.has(i)){pool.add(i);excluded.delete(i);}});refresh();reset();}));
        card.append(bar,search,list);wrap.append(card);search.oninput=refresh;lists.push(refresh);refresh();
      }
    }
    let scope,name,roster;
    const verify=()=>{if(ui.schoolScope()!==scope)throw Error('تغيّرت المدرسة. افتح الخدمة من جديد.');};
    function render(columns,rows,note,certificate=false){
      verify();
      settings.auto(name);
      const caption=el('p',note);
      caption.style.textAlign='center';
      results.replaceChildren(caption);
      if(certificate){
        results.append(el('style',layout.awardStyle));
        for(const row of rows)results.append(layout.award(row,settings.read()));
      }else if(rows.length){
        const table=ui.table(columns,rows);
        layout.format(table,mode);
        table.style.tableLayout='fixed';
        results.append(table);
      }
      if(!rows.length)results.append(el('p','لا توجد نتائج مطابقة ضمن البيانات المقروءة.'));
      status.textContent=rows.length?'عدد النتائج '+rows.length:'';
      print.disabled=!rows.length;
    }
    const print=button('طباعة أو حفظ PDF',()=>{try{
      verify();layout.print(ui,title,byDay?dutyPrint:results,mode,settings);
    }catch(e){status.textContent=globalThis.TaqareeriAlertText(e.message);}});
    print.disabled=true;
    async function project(){
      const k='taqareeri-timetable-v1:'+scope,value=(await chrome.storage.local.get(k))[k];
      return value?globalThis.TaqareeriTimetableEngine.validate(value,scope):null;
    }
    async function readiness(signal,update){
      const rows=[];
      for(const [id,title] of [['classes','جداول الفصول'],['teachers','المعلمون'],['students','الطلاب']]){
        const r=await check.collect(id,signal,(n,t)=>update(title+' '+n+' / '+t,n,t),{});
        const ok=r.rows.filter(x=>x[1]==='مكتمل'&&!x[3]?.length).length;
        rows.push([title,r.readCount,ok,pct(ok,r.readCount),r.incomplete?'تغطية ناقصة':'حسب السجلات المقروءة']);
      }
      const list=await check.listPlanClasses(signal),grids=await check.listSubjectClasses(signal,list.records);
      const good=grids.filter(g=>g.daysRead.size===5&&g.slots.size&&[...g.slots.values()].every(l=>l.teacher&&l.subject)).length;
      rows.push(['فصول بمقررات ومعلمين',grids.length,good,pct(good,list.records.length),'من '+list.records.length+' فصلًا'+(list.incomplete?' · القائمة جزئية':'')]);
      render(['المحور','المقروء','المكتمل','النسبة','التغطية'],rows,'الجاهزية وفق الحقول المتاحة');
    }
    async function compare(signal,update){
      const lookup=assignmentLookup(roster.teachers);
      const list=await check.listPlanClasses(signal),grids=await check.listSubjectClasses(signal,list.records);
      const A=globalThis.TaqareeriTeacherAssignments,E=globalThis.TaqareeriTimetableEngine,saved=await project();
      const rows=[],seen=new Set();let cursor=0,done=0;
      await Promise.all(Array.from({length:3},async()=>{
        while(cursor<roster.teachers.length){
          const t=roster.teachers[cursor++],id=A.scopedTeacherId(t,scope);
          try{
            if(!id)throw Error();
            const assignments=await A.read(id,scope,signal);
            if(!assignments.length)rows.push([t.name,'—','—','—','—','لم تظهر إسنادات']);
            for(const a of assignments)for(const c of a.classrooms){
              const matches=grids.filter(g=>c.classroomId&&g.classroomId?String(c.classroomId)===String(g.classroomId):key(E.short(g.name))===key(E.short(c.name)));
              const norm=v=>key(v).replace(/[\s\u200e\u200f]/g,'').replace(/ى/g,'ي').replace(/ة/g,'ه');
              const grid=matches[0],unique=roster.teachers.filter(x=>norm(x.name)===norm(t.name)).length===1;
              const slots=[...grid?.slots.values()||[]].filter(l=>norm(E.short(l.subject))===norm(E.short(a.subject)));
              const ambiguous=slots.some(l=>lookup(l.teacher)===null);
              const valid=!ambiguous&&matches.length===1&&unique&&!roster.incomplete&&!list.incomplete&&grid.daysRead.size===5&&slots.length>0&&slots.every(l=>l.teacher);
              const own=slots.filter(l=>lookup(l.teacher)===t);
              if(valid)own.forEach(l=>seen.add(l));
              const configured=saved?.courses.filter(x=>x.enabled&&x.count&&key(x.subject)===key(a.subject)&&saved.teachers.some(y=>y.id===x.teacherId&&y.platformId===id)&&saved.rooms.some(y=>y.id===x.roomId&&y.platformId&&y.platformId===String(c.classroomId)));
              const expected=configured?.length===1?configured[0].count:null;
              rows.push([t.name,a.subject,E.short(c.name),expected??'—',valid&&own.length?own.length:'—',!grid?'تعذرت مطابقة الفصل':!slots.length?'لم تتطابق المادة':ambiguous?'تشابه الاسم الأول والأخير بين عدة معلمين':!valid?'بيانات غير كافية':!own.length?'اسم المعلم في الجدول مختلف · '+[...new Set(slots.map(l=>l.teacher))].join('، '):!expected?'لا يوجد نصاب محفوظ':expected===own.length?'مطابق':'فرق '+(own.length-expected)]);
            }
          }catch{signal.throwIfAborted();rows.push([t.name,'—','—','—','—','تعذرت قراءة الإسناد']);}
          update('مطابقة الإسنادات',++done,roster.teachers.length);
        }
      }));
      for(const g of grids)for(const l of new Set([...g.slots.values()].filter(l=>l.teacher&&!seen.has(l)).map(l=>JSON.stringify([l.teacher,l.subject])))){
        const [t,s]=JSON.parse(l);rows.push([t,s,E.short(g.name),'—','—','لم تتأكد مطابقة الإسناد']);
      }
      render(['المعلم','المادة','الفصل','النصاب المحفوظ','الحصص المطابقة','النتيجة'],rows,'جداول الفصول المقروءة '+grids.length+' من '+list.records.length+' · النصاب من مشروع الجدول المحفوظ');
    }

    async function run(signal,update){
      print.disabled=true;results.replaceChildren();
      if(!scope)scope=ui.schoolScope();
      verify();name=school.currentSchoolName(scope);
      if(mode==='ready')return readiness(signal,update);
      if(mode==='awards'){
        const limit=threshold.valueAsNumber;
        if(!(limit>=0&&limit<=100))throw Error('أدخل نسبة من صفر إلى مئة.');
        const data=await services.engagement(signal,update,true);
        const min=points.value===''?null:points.valueAsNumber;
        if(min!==null&&(!Number.isInteger(min)||min<0))throw Error('أدخل نقاطًا صحيحة موجبة أو صفرًا.');
        if(min!==null&&!data.points?.size)throw Error('لم تظهر نقاط تميز مؤكدة في بطاقات مدرستي. امسح شرط النقاط للاعتماد على التفاعل فقط.');
        const eligible=[];
        for(const g of data.groups)for(const row of g.rows){
          const scores=row.slice(2,5).map(v=>/^[0-9.]+%/.test(v)?parseFloat(v):NaN);
          if(data.notes.has(row)||!row[1]||row[1]==='—'||scores.length!==3||!scores.every(n=>n>=0&&n<=100))continue;
          const average=scores.reduce((x,y)=>x+y,0)/3;
          const score=data.points?.get(row);
          if(average>=limit&&(min===null||score>=min))eligible.push([row[0],row[1],+average.toFixed(2)+'%'+(score!=null?' · نقاط التميز '+score:'')]);
        }
        choice.replaceChildren(new Option('جميع المستحقين',''),...eligible.map(([n,c],i)=>new Option(n+' · '+c,i)));
        choice.onchange=()=>render([],choice.value===''?eligible:[eligible[+choice.value]],data.note+' · متوسط نسب الواجبات والاختبارات والأنشطة، بحد أدنى '+limit+'%',true);
        return choice.onchange();
      }
      update('قراءة قائمة المعلمين');
      if(!byDay||!roster)roster=await school.loadTeachers(signal,{temporary:true});
      name=name||roster.schoolName||'';
      if(!roster.teachers.length)throw Error('تعذرت قراءة المعلمين.');
      if(mode==='match')return compare(signal,update);
      if(byDay&&!absent.size)throw Error('حدد المعلمين الغائبين أولًا.');
      if(!date.value||byDay&&school.weekday(date.value)>4)throw Error('اختر تاريخ دراسة صحيحًا.');
      const start=school.shiftDate(date.value,-school.weekday(date.value));
      const {term}=await chrome.runtime.sendMessage({type:'taqareeri:weekly-calendar'})||{};
      const dates=(byDay?[date.value]:school.weekdays.map((_,i)=>school.shiftDate(start,i))).filter(d=>!term?.closedWeeks?.includes(start)&&!term?.holidays?.some(h=>d>=h.start&&d<=h.end));
      if(!dates.length)throw Error('إجازة حسب التقويم الدراسي.');
      const deep=mode==='elements'||mode==='individual',components=globalThis.TaqareeriWeeklyComponents;
      let count=0;
      const rows=await school.readWeek(roster.teachers,dates,signal,()=>update('قراءة الجداول',++count,roster.teachers.length*dates.length),()=>update('إعادة التحقق من الجداول'),{
        directCalendar:true,verifySelectedDate:true,includeSubjects:true,requirePreparation:!byDay,maxOpenSchedules:4,identifyComponents:deep?components.lessonIdentifiers:undefined
      });
      const saved=integrated||byDay?await project():null;
      const schoolNames=new Set(rows.flatMap(r=>r.days.map(d=>!d?.error&&d?.schoolName?.trim()).filter(Boolean)));
      if(!name&&schoolNames.size===1)name=[...schoolNames][0];
      const warnings=[roster.incomplete?'قائمة المعلمين جزئية':'',!term?'لم يتأكد التقويم':''];
      const failed=rows.flatMap(r=>r.days).filter(d=>!d||d.error&&!d.empty).length;
      if(failed)warnings.push('تعذرت قراءة '+failed+' من جداول الأيام');
      if(byDay){

        if(roster.incomplete)throw Error('قائمة المعلمين جزئية. حدّث القائمة قبل التوزيع.');
        settings.auto(name);
        const day=school.weekday(date.value);
        const assigned=allocate(rows,absent,day,saved,roster.teachers,school,scope,pool);
        function draw(){
          results.replaceChildren();
          const pending=assigned.filter(x=>x.i===undefined).length;
          status.textContent='الغائبون '+absent.size+' · بحاجة لتغطية أو تحقق '+pending+' · الانتظار الثاني وما بعد آخر حصة بالاختيار اليدوي فقط';
          dutyPrint=el('div');
          for(const a of absent){
            const group=assigned.filter(x=>x.a===a);
            const label=school.weekdays[day]+' · '+date.value+' · المعلم الغائب '+rows[a].name;
            results.append(el('h3',label));
            if(!group.length){results.append(el('p','لم تظهر حصص لهذا اليوم'));continue;}
            const lines=group.map(x=>{
              if(!x.candidates)return x.slice(1);
              const select=el('select');select.style.width='100%';
              select.append(new Option('اختيار بديل',''));
              const available=x.candidates.filter(i=>!assigned.some(y=>y!==x&&y.s===x.s&&y.i===i)&&assigned.filter(y=>y!==x&&y.i===i).length<2);
              for(const i of available)select.append(new Option(rows[i].name+(assigned.some(y=>y!==x&&y.i===i)?(x.counts[i]>=4?' · انتظار ثانٍ يتجاوز خمس حصص':' · انتظار ثانٍ'):'')+(x.automatic(i)?'':' · بعد نهاية جدوله'),i));
              select.value=x.i??'';
              select.onchange=()=>{const top=results.scrollTop;x.i=select.value===''?undefined:Number(select.value);draw();results.scrollTop=top;};
              return [x[1],x[2],x[3],select,available.length];
            });
            results.append(ui.table(['الحصة','الفصل','المادة','المعلم البديل','المتاحون'],lines));
            const page=el('section'),table=ui.table(['الحصة','الفصل','المادة','المعلم البديل','التوقيع','ما تم تنفيذه في حصة الانتظار','ملاحظات'],group.map(x=>[x[1],x[2],x[3],x.i!==undefined?rows[x.i].name:x.candidates?'لم يحدد':'غير متحقق','','','']));
            layout.format(table,'duty');page.append(el('h3',label),table,el('p','وكيل الشؤون التعليمية   ………………………'));dutyPrint.append(page);
          }
          print.disabled=!assigned.length;
        }
        draw();return;
      }
      const details=deep?(await components(rows,signal,(n,t)=>update('قراءة عناصر التحضير',n,t))).details:null;
      let reports={};
      if(integrated){
        try{reports=await summaries(name,scope);}catch(e){warnings.push(e.message);}
        for(const type of ['grades','attendance','late'])if(reports[type])warnings.push('نور · '+reports[type].note);
      }
      signal.throwIfAborted();verify();
      const grades=reports.grades?.data;
      if(integrated&&!grades)warnings.push('ملخص درجات نور غير متاح');
      if(grades?.partial)warnings.push('نطاق درجات نور جزئي');
      if(mode==='manager'&&(!reports.attendance||!reports.late))warnings.push('بعض ملخصات الغياب والتأخر غير متاحة');
      const now=services.schoolTime(),audit=[];
      if(mode==='individual'&&!saved)warnings.push('لا يوجد مشروع محفوظ للانتظار');
      const staff=rows.map((row,i)=>{
        const a={name:row.name,prepared:0,missing:0,recorded:0,open:0,unknown:0,homework:0,tests:0,knownH:0,knownT:0};
        for(const [j,d] of row.days.entries()){
          if(!d||d.error)continue;
          const ended=new Set(services.endedLessons(d,dates[j],now).map(x=>x.slot));
          d.periods.forEach((l,s)=>{
            if(!l||school.breakPeriod(d,s))return;
            const activity=globalThis.TaqareeriTimetableEngine.isActivity(l.subject||l.calendarSubject||'');
            const ready=mode==='manager'?managerPrepared(l):activity||['sync','async','prepared'].includes(l.state);
            if(ready)a.prepared++;else if(l.state==='unprepared')a.missing++;else a.unknown++;
            if(ended.has(s)){
              if(l.attendance===true)a.recorded++;else if(l.attendance===false)a.open++;else a.unknown++;
            }
            if(!deep||activity)return;
            const values=details.get(d.links?.[s]);
            const missing=[],unread=[];
            if(ready)for(const [id,label] of Object.entries(measures)){
              const n=values?.[id];
              if(!Number.isInteger(n)||n<0)unread.push(label);
              else{
                if(!n)missing.push(label);
                if(id==='homework'){a.knownH++;a.homework+=n;}
                if(id==='tests'){a.knownT++;a.tests+=n;}
              }
            }
            audit.push([row.name,dates[j],s+1,l.classroom,l.subject,l.title,ready?missing.join('، ')||'—':l.state==='unprepared'?'غير محضّر':'حالة غير مؤكدة',unread.join('، ')||'—']);
          });
        }
        const pid=globalThis.TaqareeriTeacherAssignments.scopedTeacherId(roster.teachers[i],scope);
        const t=pid&&saved?.teachers.find(t=>t.platformId===pid);
        a.duties=t&&saved.lessons.length?saved.lessons.filter(l=>l.kind==='duty'&&l.teacherId===t.id&&dates.includes(school.shiftDate(start,l.day))).length:'—';
        a.grades=rows.filter(x=>key(x.name)===key(a.name)).length===1?grades?.tasks.filter(x=>x.teacher&&key(x.teacher)===key(a.name))||[]:[];
        return a;
      });
      const note=['من '+dates[0]+' إلى '+dates.at(-1),...warnings].filter(Boolean).join(' · ');
      const sum=(items,k)=>items.reduce((s,r)=>s+r[k],0);
      const gradeRate=items=>pct(sum(items,'done'),sum(items,'total'));
      const prep=r=>pct(r.prepared,r.prepared+r.missing),presence=r=>pct(r.recorded,r.recorded+r.open);
      if(mode==='elements')return render(['المعلم','التاريخ','الحصة','الفصل','المادة','الدرس','عناصر غير مضافة','تعذرت قراءتها'],audit,note+' · عدم إضافة العنصر لا يعني إلزاميته');
      if(mode==='individual'){
        choice.replaceChildren(...staff.map((r,i)=>new Option(r.name,i)));
        choice.onchange=()=>{
          const r=staff[+choice.value];
          render(['المؤشر','القيمة'],[['التحضير',prep(r)],['غير محضرة',r.missing],['رصد الحضور',presence(r)],['لم يرصد',r.open],['حالات غير مؤكدة',r.unknown],
            ['رصد درجات نور',gradeRate(r.grades)],['بنود غير مرصودة',r.grades.length?sum(r.grades,'missing'):'—'],['الواجبات المقروءة',r.knownH?r.homework+' · '+r.knownH+' درسًا':'—'],['الاختبارات المقروءة',r.knownT?r.tests+' · '+r.knownT+' درسًا':'—'],['الانتظار بالمشروع المحفوظ',r.duties]],r.name+' · '+note);
        };
        return choice.onchange();
      }
      if(mode==='manager'){
        const needs=staff.filter(r=>r.open||r.missing||r.grades.some(x=>x.missing));
        const items=[['التحضير',pct(sum(staff,'prepared'),sum(staff,'prepared')+sum(staff,'missing'))],['رصد الحضور',pct(sum(staff,'recorded'),sum(staff,'recorded')+sum(staff,'open'))],['رصد درجات نور',gradeRate(grades?.tasks||[])],['أيام غياب الطلاب',reports.attendance?.data.total??'—'],['مرات التأخر',reports.late?.data.total??'—'],['متعثرون مؤكدون بهوية',grades?.risk??'—'],['المعلمون ذوو النواقص المؤكدة',needs.map(r=>r.name).join('، ')||'—']];
        render(['المؤشر','القيمة'],items,note+' · مؤشرات نور حسب نطاق كل كشف متاح. الشرطة تعني عدم توفر قيمة مؤكدة.');
        const cards=el('div');cards.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:10px';
        for(const [label,value] of items.slice(0,6)){
          const box=el('div',label);box.style.cssText='background:#e1f4ee;color:#154e4a;border-radius:12px;text-align:center;padding:14px';
          const b=el('strong',value);b.style.cssText='display:block;font-size:24px';box.append(b);
          if(String(value).endsWith('%')){
            const bar=el('div'),fill=el('div');
            bar.style.cssText='height:9px;border-radius:10px;background:#cfdfdd;overflow:hidden;margin-top:9px';
            fill.style.cssText='height:100%;background:#088775;width:'+value;
            bar.append(fill);box.append(bar);
          }
          cards.append(box);
        }
        results.querySelector('table').remove();results.append(cards,el('h3','التحضير ورصد الحضور حسب اليوم'));
        const chart=el('div');chart.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:10px;break-inside:avoid';
        dates.forEach((date,j)=>{
          let ready=0,total=0,present=0,known=0;
          for(const row of rows){
            const d=row.days[j];if(!d||d.error)continue;
            d.periods.forEach((l,i)=>{
              if(!l||school.breakPeriod(d,i))return;
              if(managerPrepared(l)){ready++;total++;}
              else if(l.state==='unprepared')total++;
            });
            for(const {lesson} of services.endedLessons(d,date,now))if(typeof lesson?.attendance==='boolean'){known++;present+=Number(lesson.attendance);}
          }
          const cell=el('div');cell.style.cssText='background:white;padding:10px;text-align:center;border:1px solid #cee1de;border-radius:12px';
          cell.append(el('strong',school.weekdays[school.weekday(date)]));
          for(const [title,value,color] of [['التحضير',pct(ready,total),'#128574'],['الرصد',pct(present,known),'#4476bb']]){
            const bar=el('div'),fill=el('div');
            bar.style.cssText='height:8px;background:#e7eeee;border-radius:8px;overflow:hidden';
            fill.style.cssText='height:100%;background:'+color+';width:'+(value==='—'?'0':value);
            bar.append(fill);cell.append(el('p',title+' '+value),bar);
          }
          chart.append(cell);
        });
        results.append(chart,el('h3','تفاصيل المعلمين · '+needs.length+' لديهم نواقص مؤكدة'));
        results.style.printColorAdjust='exact';
        results.append(ui.table(['المعلم','التحضير','غير محضرة','رصد الحضور','لم يرصد','رصد الدرجات','بنود ناقصة','غير مؤكد'],staff.slice().sort((a,b)=>Number(needs.includes(b))-Number(needs.includes(a))).map(r=>[r.name,prep(r),r.missing,presence(r),r.open,gradeRate(r.grades),r.grades.length?sum(r.grades,'missing'):'—',r.unknown])));
        return;
      }
      render(['المعلم','محضّرة','غير محضّرة','التحضير','رُصد','لم يرصد','رصد الحضور','حالات غير مؤكدة'],staff.map(r=>[r.name,r.prepared,r.missing,prep(r),r.recorded,r.open,presence(r),r.unknown]),note+' · رصد الحضور للحصص المنتهية المؤكدة فقط');
    }
    const reset=()=>{results.replaceChildren();print.disabled=true;if(choice&&!byDay){choice.onchange=null;choice.replaceChildren();}};
    for(const input of [date,threshold,points,null])input?.addEventListener('change',reset);
    controls.append(button(byDay?'توزيع الانتظار':'جلب التقرير',()=>{reset();panel.run(run);},true),print);
    panel.open();
    if(byDay)panel.run(async(signal,update)=>{
      scope=ui.schoolScope();roster=await school.loadTeachers(signal,{temporary:true});
      roster.teachers.forEach((t,i)=>pool.add(i));picker();update('حدّد الغائبين لهذا اليوم.');
    });
  }
  return {managerPrepared,assignmentLookup,open,titles,allocate,transfer,summaries};
})();
