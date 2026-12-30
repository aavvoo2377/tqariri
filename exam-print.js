globalThis.ExamPrint=(()=>{
  const {meta,titles,dateFields}=ExamTemplates,E=ExamEngine;
  const datePattern=/^[\d_]{4}\/[\d_]{2}\/[\d_]{2} هـ$/;
  const batches=(rows,n)=>Array.from({length:Math.max(1,Math.ceil(rows.length/n))},(_,i)=>rows.slice(i*n,i*n+n));
  const distinct=a=>[...new Set(a)];
  const calendar=new Intl.DateTimeFormat('en-GB-u-ca-islamic-umalqura-nu-latn',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Riyadh'});
  function hijri(date){
    const {year,month,day}=Object.fromEntries(calendar.formatToParts(new Date(date+'T12:00Z')).map(part=>[part.type,part.value]));
    return year+'/'+month+'/'+day+' هـ';
  }
  function duration({start,end}){
    const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
    const total=minutes(end)-minutes(start);
    E.need(total>0,'راجع وقت بداية الاختبار ونهايته.');
    const h=Math.floor(total/60),m=total%60;
    const hours=['','ساعة','ساعتان','ثلاث ساعات','أربع ساعات','خمس ساعات','ست ساعات','سبع ساعات','ثماني ساعات','تسع ساعات','عشر ساعات'][h]??h+' ساعة';
    if(!m)return hours;
    const fraction={15:'ربع',30:'نصف',45:'ثلاثة أرباع'}[m];
    if(fraction)return h?hours+' و'+fraction:fraction+' ساعة';
    const rest=m===1?'دقيقة':m===2?'دقيقتان':m+(m<=10?' دقائق':' دقيقة');
    return h?hours+' و'+rest:rest;
  }
  const pageNumber=k=>k===0?1:k===1?2:k<=5?k+2:k===6?9:k===7?10:k+4;
  // Each entry pairs the print coordinates with a Word cell (table.row.cell)
  // or a dotted line in the official form. Tables are counted after the heading.
  const recordForms=[26,27,28,29,30,32,34,35,43,44];
  function recordFields(k,secondary){
    const a=[],add=(name,x,y,w,slot)=>a.push({name,x,y,w,slot});
    function sign(table,y,titles,x=325,w=96){
      titles.forEach((name,i)=>add(name,x,y+14.65*i,w,table+'.'+i+'.0'));
    }
    const manager=(table,y)=>add('مدير المدرسة',273,y,99,table+'.0.1');
    const panel=['رئيس اللجنة','العضو الأول','العضو الثاني'];
    if(k===26){
      add('اليوم',308,115,55,0);add('الفترة',157,115,55,1);
      add('الملاحظ البديل',225,142,150,2);add('رقم اللجنة',280,169,62,3);
      add('مقر اللجنة',176,169,76,4);add('الملاحظ الأساسي',214,196,144,5);
      add('سبب الاستبدال',248,223,190,6);
      sign(0,279,['رئيس اللجنة','عضو اللجنة','الملاحظ البديل']);manager(1,337);
    }else if(k===27){
      return ['وكيل شؤون الطلاب','وكيل الشؤون التعليمية','المعلم الأول','المعلم الثاني','مدير المدرسة'].map(name=>({name}));
    }else if(k===28||k===29){
      const breach=k===28;
      add('اليوم',319,breach?103:115,33,0);
      if(breach){add('المادة',105,103,47,1);add('الصف',353,114,60,2)}
      const line=breach?3:1;
      add('وصف الخلل',250,breach?134:138,190,line);
      add('طريقة اكتشافه',264,breach?174:178,210,line+1);
      add('الإجراءات المتخذة',259,breach?280:302,194,line+2);
      sign(0,breach?217:221,panel.map(t=>t+' · الإشراف'));
      sign(1,breach?324:330,['العضو الأول','العضو الثاني','العضو الثالث'].map(t=>t+' · التحصيل'));
      manager(2,breach?382:385);
    }else if(k===30||k===32){
      const late=k===32,y=late?132:106,h=late?21:20.7;
      add('اسم الطالب',168,y,250,'0.0.1');
      if(late){add('رقم الهوية',251,153,100,'0.1.1');add('عدد مرات التأخر',70,153,70,'0.1.3')}
      const row=late?2:1;
      add('الصف',secondary?251:168,y+row*h,secondary?100:240,'0.'+row+'.1');
      if(secondary)add('المسار',70,y+row*h,70,'0.'+row+'.3');
      add('اليوم',251,y+(row+1)*h,100,'0.'+(row+1)+'.1');
      add('الفترة',251,y+(row+2)*h,100,'0.'+(row+2)+'.1');
      add('المادة',71,y+(row+2)*h,74,'0.'+(row+2)+'.3');
      if(late){
        add('وقت البدء',251,236,96,'0.5.1');add('وقت الحضور',71,236,73,'0.5.3');
        add('مقدار التأخر',251,257,98,'0.6.1');add('الملاحظ',251,278,98,'0.7.1');
        add('رئيس الإشراف',194,299,78,'0.8.1');add('سبب التأخر',264,345,211,0);
        add('رئيس التحكم والضبط',194,446,78,'1.4.1');add('مدير المدرسة',245,472,58,'2.0.1');
      }else{
        add('وقت البدء',298,207,50,'1.0.1');add('وقت الحضور',179,207,50,'1.0.3');
        add('مقدار التأخر',60,207,50,'1.0.5');add('اسم الطالب',237,228,126,0);
        add('رئيس الإشراف',312,303,85,'2.0.0');add('رئيس التحكم والضبط',139,303,90,'2.0.1');
      }
    }else if(k===34){
      add('اليوم',270,133,105,'0.1.0');add('الفترة',270,167,105,'0.3.0');
      add('المادة',153,167,105,'0.3.1');add('اسم الطالب',322,214,113,'1.1.0');
      add('رقم الجلوس',220,214,73,'1.1.1');add('الصف',138,214,70,'1.1.2');
      add('وصف المخالفة',210,299,193,0);add('الإجراءات المتخذة',210,364,193,1);
      sign(5,416,['المصادق الأول','المصادق الثاني','المصادق الثالث']);manager(6,471);
    }else if(k===35){
      add('اسم الطالب',265,119,116,'0.0.1');add('رقم الجلوس',86,119,104,'0.0.3');
      add('اليوم',265,139.64,112,'0.1.1');add('الفترة',265,160,112,'0.2.1');
      add('رقم اللجنة',86,160,104,'0.2.3');add('المادة',265,181,113,'0.3.1');
      add('الصف',86,181,104,'0.3.3');
      sign(1,213,['رئيس الإشراف','عضو الإشراف','ملاحظ اللجنة'],316,83);
      add('مدير المدرسة',292,268,83,'2.0.1');
    }else if(k===43||k===44){
      add('اليوم',306,115,54,0);add('المادة',k===43?87:66,115,47,1);
      add('الصف',334,128,51,2);
      for(const [i,name] of ['رقم السؤال','رقم الفقرة','الدرجة','نوع الخطأ','الإجراء المتخذ'].entries())
        add(name,[371,331,290,229,107][i],176,[35,35,35,73,151][i],'0.2.'+i);
      sign(1,332,panel);manager(2,387);
    }
    return a;
  }
  const recordId=(k,a)=>JSON.stringify([k,a.date,a.j,a.grade,a.subject]);
  function centerCell(cell){
    const align=(s,tag,end)=>{
      const value='<w:'+tag+' w:val="center"/>';
      const existing=new RegExp('<w:'+tag+'\\b[^>]*/>');
      return existing.test(s)?s.replace(existing,value):s.replace(end,value+end);
    };
    cell=cell.replace(/(<w:p(?: [^>]*)?>)(?!<w:pPr[ />])/g,'$1<w:pPr><w:jc w:val="center"/></w:pPr>');
    return align(cell,'vAlign','</w:tcPr>').replace(/<w:pPr>[\s\S]*?<\/w:pPr>/g,p=>
      align(p,'jc',p.includes('<w:rPr>')?'<w:rPr>':'</w:pPr>'));
  }
  function recordWord(source,page,write){
    if(!page.entries?.length)return source;
    const bySlot=new Map(page.entries.map(f=>[f.slot,f]));
    // Dotted placeholders can span several styled Word runs.
    let dot=-1,continuing=false,table=-3;
    source=source.replace(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g,(tag,text)=>{
      let pos=0;
      const filled=text.replace(/\.+/g,(dots,i)=>{
        if(text.slice(pos,i).trim())continuing=false;
        pos=i+dots.length;
        if(!continuing&&dots.length<3)return dots;
        const first=!continuing;
        if(first)dot++;
        continuing=true;
        const f=bySlot.get(dot);
        return !f?dots:first?xml(f.text):'';
      });
      if(text.slice(pos).trim())continuing=false;
      return tag.slice(0,tag.indexOf('>')+1)+filled+'</w:t>';
    });
    return source.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g,t=>{
      table++;let row=-1;
      return t.replace(/<w:tr\b[^>]*>[\s\S]*?<\/w:tr>/g,r=>{
        row++;let cell=-1;
        return r.replace(/<w:tc>[\s\S]*?<\/w:tc>/g,c=>{
          const f=bySlot.get(table+'.'+row+'.'+(++cell));
          if(!f)return c;
          const hasLabel=/<w:t(?: [^>]*)?>[^<]*[^\s<][^<]*<\/w:t>/.test(c);
          c=centerCell(c);
          const value=write({...f,text:(hasLabel?' ':'')+f.text});
          if(page.n===34&&table===2)return c.replace(/<w:p(?: [^>]*)?>[\s\S]*?<\/w:p>/g,p=>p.includes('الاســـم')?p.replace('</w:p>',()=>value+'</w:p>'):p);
          return c.replace(/<\/w:p>(?![\s\S]*<\/w:p>)/,()=>value+'</w:p>');
        });
      });
    });
  }
  function pages(p,groups,runs,key,records=new Map(),only=''){
    // Rebuild from the current schedule if the supplied duties predate a date edit.
    const slots=p.dates.flatMap(d=>d.periods.map((a,j)=>({date:d.date,j,a}))).filter(({a})=>E.levels(p).some(g=>a.subjects[g]?.trim()));
    if(slots.length!==runs.length||slots.some(({date,j,a},i)=>runs[i].date!==date||runs[i].j!==j||E.levels(p).some(g=>(a.subjects[g]?.trim()||'')!==(runs[i].subjects[g]||''))))runs=E.duty(p,groups);
    if(Object.hasOwn(ExamHandouts.titles,key))return ExamHandouts.build(p,groups,runs,key,hijri);
    const year=/[0-9٠-٩]$/.test(p.year)?p.year+' هـ':p.year;
    const years=E.norm(year).match(/1[45]\d{2}/g);
    const blankDate=(years?.length===1?years[0]:'____')+'/__/__ هـ';
    const out=[],roles=p.roles,grades=E.grades[p.stage],weeks=distinct(p.dates.map(d=>E.week(d.date))),schoolDays=w=>p.dates.filter(d=>E.week(d.date)===w);
    let page;
    const put=(x,y,w,value,size=8)=>{if(value!=null&&String(value).trim())page.fields.push({x,y,w,text:String(value).trim(),size})};
    function start(n,examDate){
      const [w,h,x,y,width]=meta[n];
      const eventDate=examDate?hijri(examDate):blankDate;
      page={n,w,h,examDate,fields:[],secondary:p.stage===2,header:{school:p.school,year,term:p.term,round:p.round,blankDate:eventDate}};out.push(page);
      for(const [cx,cy,cw] of dateFields[n]||[])put(cx,cy,cw,eventDate,7);
      if(x){
        put(x,y,width,p.school,7);
        if(![23,24,25,44].includes(n)){
          put(x,y+10.8,width,year,7);
          put(x,y+21.9,width,p.term,7);
          put(x,y+35,width,p.round,7);
        }
      }
    }
    function daily(r,reserve){
      if(reserve){out.push(...ExamHandouts.reserveSheets(p,r,hijri(r.date)));return}
      const rows=r.jobs.flatMap(job=>job.names.map(name=>({...job,name})));
      if(!rows.length)return;
      for(const chunk of batches(rows,16)){
        start(29,r.date);
        put(308,106,57,E.days[E.weekday(r.date)]);put(55,106,55,r.j?'الثانية':'الأولى');
        put(181,106,76,hijri(r.date),8);page.coverDate=true;
        chunk.forEach((job,i)=>{
          const y=145.2+14.64*i;
          put(369,y,43,job.n);put(323,y,41,job.place);put(275,y,47,job.subject);
          put(219,y,58,duration(r));put(134,y,104,job.name||'شاغر');
        });
        put(276,459,96,roles[0]);
      }
    }
    const exams=runs.flatMap(r=>grades.filter(g=>r.subjects[g]).map(g=>({...r,grade:g,subject:r.subjects[g]})));
    const level=g=>g+' ال'+E.stages[p.stage];
    const papers=[...new Map(exams.map(a=>[a.grade+'|'+E.courseKey(a.subject),a])).values()];
    const track=g=>p.stage===2?distinct(p.rooms.filter(r=>r.grade===g&&r.track).map(r=>r.track)).join('، '):'';
    const {tasks}=E.questionAssignments(p);
    const teams=E.grading(p);
    function addRecord(k,exam,values){
      start(pageNumber(k),exam.date);
      page.entries=[];
      const defaults={'اليوم':E.days[E.weekday(exam.date)],'الصف':level(exam.grade),'المادة':exam.subject,
        'الفترة':exam.j?'الثانية':'الأولى','وقت البدء':exam.start,'المسار':track(exam.grade)};
      for(const f of recordFields(k,page.secondary)){
        const value=values[f.name]??defaults[f.name];
        if(!value)continue;
        const entry={...f,text:String(value),size:7,erase:typeof f.slot==='number'};
        page.entries.push(entry);page.fields.push(entry);
      }
    }
    function form(k){
      if(k==='reserve'){runs.forEach(r=>daily(r,true));return}
      const n=pageNumber(k);
      if(k===1){
        start(2);[0,1,2,4,5,6,7,8].forEach((id,i)=>put(309,133.5+12.35*i,126,id===4?E.counselors(p):roles[id]));
        start(3);put(270,457,116,roles[0]);
      }else if(k===3){
        // One school-wide decision for handwritten appointments, independent of grading teams.
        start(n);
      }else if(k===4){
        for(const team of teams){
          start(n);
          const y=147.5;
          put(316,y,106,team.chair?.name||'يحتاج تحديد الرئيس');
          put(218,y,78,'معلم '+team.subject+' ('+team.grade+')',7);
          const ids=[14,15];
          ids.forEach((id,i)=>{if(roles[id]!==team.chair?.name)put(316,y+14.65*(i+1),105,roles[id])});
          put(271,376,114,roles[0]);
        }
      }else if(k===2||k===5){
        start(n);const ids=[[3,9,10],[2,11,12,13],[1,14,15],[1,16]][k-2];
        ids.forEach((id,i)=>put(k===2?321:316,[145,146.5,147.5,155.5][k-2]+14.65*i,105,roles[id]));
        if(k===5){[17,18,19].forEach((id,i)=>put(267,375+12*i,110,roles[id]));start(8)}
        put(271,[458,513,376,332][k-2],114,roles[0]);
      }else if(k===6){
        for(const team of teams){
          const members=team.teachers.filter(t=>t!==team.chair);
          for(const chunk of batches(members,3)){
            start(n);put(276,118,43,team.subject+' ('+team.grade+')',7);
            put(273,164,137,team.chair?.name||'يحتاج تحديد الرئيس');
            chunk.forEach((t,i)=>put(273,178.6+14.6*i,137,t.name));
            put(269,491,110,roles[0]);
          }
        }
      }else if(k===7){
        for(const task of tasks.length?tasks:[{}]){
          start(n);put(257,102,152,task.name);
          put(286,127,21,p.term,6.5);put(240,127,29,year,6.5);
          put(320,154.5,77,task.subject);if(task.grade)put(245,154.5,62,level(task.grade));
          start(11);put(269,447,110,roles[0]);
        }
      }else if(k===8){
        for(const rows of batches(tasks,15)){
          start(n);rows.forEach((a,i)=>{const y=171+i*12.46;put(537,y,79,a.name);put(470,y,48,a.subject);put(427,y,31,level(a.grade))});
        }
      }else if(k===9){
        for(const a of exams){
          start(n);put(74,25,65,p.school,6);
          [year,p.term,p.round,level(a.grade),track(a.grade),a.subject,duration(a)].forEach((v,i)=>put(127,90.5+16.72*i,157,v));
        }
      }else if(k>=10&&k<=12){
        for(const w of weeks){
          start(n);
          const x0=[285.5,269.5,269.5][p.stage],y0=[150.7,126.7,124.6][p.stage],step=[67.36,81.1,81.1][p.stage];
          for(const d of schoolDays(w)){
            const dy=E.weekday(d.date)*29.23;
            put(p.stage===0?359:346,y0+dy+15,49,hijri(d.date),7);
            d.periods.forEach((a,j)=>grades.forEach((g,i)=>{
              if(!a.subjects[g]||!runs.some(r=>r.date===d.date&&r.j===j&&r.subjects[g]))return;
              const x=x0-i*step,y=y0+dy+j*14.6;
              put(x,y,step*.23,a.start,6.5);put(x-step*.25,y,step*.23,a.end,6.5);
              put(x-step*.625,y,step*.47,a.subjects[g],7);
            }));
          }
          page.schedule=true;
          const y=[325,301,299][p.stage];
          [1,2,0].forEach((id,i)=>put([329,238,151][i],y,56,roles[id],7));
        }
      }else if(k===17){
        const declarations=E.courseDeclarations(p);
        if(!declarations.length)start(n);
        for(const {name,rows:all} of declarations)for(const [part,rows] of batches(all,4).entries()){
          start(n);
          rows.forEach((a,i)=>{
            const y=119.5+20.7*i;
            put(365,y,36,part*4+i+1);put(260,y,150,a.subject);put(142,y,69,grades.includes(a.grade)?level(a.grade):a.grade);if(page.secondary)put(66,y,69,a.track);
          });
          put(246,225,145,name);put(294,355,98,name);
        }
      }else if(k===18){
        const delivery=p.recordsDate?hijri(p.recordsDate):blankDate;
        for(const [j,rows] of batches(p.teachers.filter(t=>!t.manual),26).entries()){
          start(n);rows.forEach((t,i)=>{
            const y=138+14.65*i;
            put(378,y,24,j*26+i+1);put(306,y,108,t.name);put(219,y,58,delivery,8);
          });
        }
      }else if(k===19||k===20){
        for(const a of papers){
          start(n);const ys=k===19?[131,164,197,231,264,297,330,364]:[109,142,176,210,243,277,310,347];
          const authors=tasks.filter(t=>t.grade===a.grade&&E.courseKey(t.subject)===E.courseKey(a.subject)).map(t=>t.name);
          [year,p.term,p.round,'الأساسية',a.subject,level(a.grade),track(a.grade),k===20?'':authors.join('، ')].forEach((v,i)=>put(146,ys[i],157,v,10));
        }
      }else if(k===21){
        for(const r of runs)for(const job of r.jobs)for(const g of Object.keys(r.subjects)){
          const members=groups[job.n-1].members.filter(s=>s.grade===g);
          if(!members.length)continue;
          start(25);put(214,109,220,'العام الدراسي  '+year);put(262,130,84,p.term);put(69,130,85,p.round);put(165,151,269,r.subjects[g]);
          put(263,171,84,level(g));
          if(page.secondary)put(70,171,85,distinct(members.map(s=>s.track).filter(Boolean)).join('، '));
          put(263,192,85,E.days[E.weekday(r.date)]);put(70,192,84,hijri(r.date));
          put(345,247,100,r.j+1);put(215,247,110,job.n);put(85,247,103,members.length);
        }
      }else if(k===22){
        for(const chunk of batches(groups,25)){
          start(26);grades.forEach((g,i)=>{
            const x=352-81.7*i;
            put(x-32,108,42,g);
            let total=0;chunk.forEach((group,j)=>{
              const count=group.members.filter(s=>s.grade===g).length;
              if(!count)return;
              total+=count;put(x,137.5+14.65*j,35,group.n);put(x-41,137.5+14.65*j,35,count);
            });put(x-41,504,35,total);
          });
        }
      }else if(k===23){
        for(const g of groups)for(const [j,rows] of batches(g.members,26).entries()){
          start(27);put(256,116,90,'اللجنة '+g.n);put(72,116,89,g.place);
          rows.forEach((s,i)=>{
            const y=155.7+14.65*i;
            put(380,y,21,j*26+i+1);put(314,y,101,s.name,7);page.fields.at(-1).student=true;put(228,y,62,level(s.grade));if(page.secondary)put(168,y,52,s.track);put(111,y,51,s.seat);
          });
        }
      }else if(k===24){
        for(const w of weeks){
          const sessions=runs.filter(r=>E.week(r.date)===w);
          for(const [j,chunk] of batches(E.available(p),24).entries()){
            start(28);
            for(const day of schoolDays(w))put(222-42*E.weekday(day.date),129.8,39,hijri(day.date),6.5);
            page.week=true;
            chunk.forEach((t,i)=>{
              const y=155+14.65*i;put(370,y,25,j*24+i+1);put(313,y,79,t.name);
              for(const r of sessions){
                const job=r.jobs.find(job=>job.staffIds.includes(t.id));
                if(job)put(232-42*E.weekday(r.date)-21*r.j,y,18,job.n);
              }
            });put(275,514,115,roles[0]);
          }
        }
      }else if(k===25){runs.forEach(r=>daily(r,false))}
      else if(k===27){
        for(const exam of exams){
          const id=recordId(k,exam);
          if(only&&key===k&&only!==id)continue;
          const values=records.get(id)||{};
          start(n,exam.date);
          // The official sheet has preprinted period labels. Leave the other period empty.
          const y=exam.j?314:118.5;
          put(351,y,66,E.days[E.weekday(exam.date)]);
          put(280,y,67,hijri(exam.date),7);
          put(138,y,67,exam.subject);
          put(66,y,67,level(exam.grade));
          recordFields(k).forEach(({name},i)=>{
            if(i===4)put(272,479,109,values[name]);
            else put(301,(exam.j?387:192)+20.7*i,107,values[name]);
          });
        }
      }else if(k===36){
        for(const d of p.dates){start(n);put(249,116,64,E.days[E.weekday(d.date)]);put(102,116,77,hijri(d.date))}
      }else if([26,28,29,30,31,32,33,34,35,43,44].includes(k)){
        for(const date of distinct(runs.map(r=>r.date))){
          const entries=exams.filter(a=>a.date===date&&records.has(recordId(k,a))&&(!only||key!==k||only===recordId(k,a)));
          if(entries.length)for(const a of entries)addRecord(k,a,records.get(recordId(k,a)));
          else if(!only||key!==k)start(n,date);
        }
      }else if(k===38){
        const calls=E.checkCalls(E.rollCalls(p,groups,runs));
        const byWeek=new Map();
        for(const c of calls){
          const key=JSON.stringify([c.g.n,c.grade,E.week(c.date)]);
          if(!byWeek.has(key))byWeek.set(key,[]);
          byWeek.get(key).push(c);
        }
        const callWeeks=distinct(calls.map(c=>E.week(c.date))).sort();
        for(const sessions of byWeek.values()){
          const first=sessions[0].date,last=sessions.at(-1).date;
          const weekIndex=callWeeks.indexOf(E.week(first))+1;
          const {g,grade}=sessions[0],days=E.days.map(()=>[]);
          for(const c of sessions){
            const job=c.run.jobs.find(j=>j.n===g.n);
            days[E.weekday(c.date)].push({...c,hijri:hijri(c.date),observers:job?.names.map(v=>v||'شاغر').join('، ')});
          }
          const students=g.members.filter(s=>s.grade===grade);
          for(const [j,chunk] of batches(students,15).entries()){
            start(42,first);put(245,114,63,g.n);put(102,114,65,level(grade));
            put(265,128.5,68,weekIndex,7);
            put(180,128.5,36,hijri(first),6);
            put(132,128.5,36,hijri(last),6);
            page.rows=ExamHandouts.weeklyRegister(days,chunk,j*15);
            for(const index of [2,19])for(const c of page.rows[index].cells.slice(2))c.wrap=true;
          }
        }
      }else if(k===39){
        for(const a of exams){
          const active=groups.filter(g=>g.members.some(s=>s.grade===a.grade));
          for(const [part,chunk] of batches(active,22).entries()){
            start(n);
            put(354,104,71,'الصف / المستوى  '+level(a.grade),7);
            put(261,104,103,'المادة  '+a.subject,7.5);
            put(173,104,59,'اليوم  '+E.days[E.weekday(a.date)],7);
            put(116,104,53,hijri(a.date),7);
            let total=0;
            chunk.forEach((g,i)=>{
              const count=g.members.filter(s=>s.grade===a.grade).length;total+=count;
              put(379.5,144+14.65*i,21,part*22+i+1);put(345,144+14.65*i,40,g.n);put(300,144+14.65*i,39,count);
            });
            put(300,466,39,total);
          }
        }
      }else if(k===40){
        for(const a of exams){
          start(44);put(164,109,65,year);put(262,130,83,p.term);put(69,130,85,p.round);
          put(165,151,260,a.subject);put(262,171,85,level(a.grade));put(69,171,84,track(a.grade));put(262,192,85,E.days[E.weekday(a.date)]);put(68,192,85,hijri(a.date));
          put(352,234,100,a.j+1);put(65,234,75,groups.filter(g=>g.members.some(s=>s.grade===a.grade)).length);
        }
      }else if(k===41){
        for(const w of weeks)for(const g of E.levels(p)){
          const sessions=runs.filter(r=>E.week(r.date)===w&&r.subjects[g]);
          if(!sessions.length)continue;
          start(n);page.weekOf=w;put(349,97,84,level(g));put(166,97,83,track(g));
          for(const r of sessions){
            const y=197+29.35*E.weekday(r.date);
            put(496,y-12+14.65*r.j,56,r.subjects[g]);
            if(sessions.find(a=>a.date===r.date)===r)put(552,y,47,hijri(r.date),6);
          }
        }
      }else if(k===42){
        for(const a of papers){
          const team=teams.find(t=>t.grade===a.grade&&E.courseKey(t.subject)===E.courseKey(a.subject));
          const ordered=team.reviewer?[...team.graders,team.reviewer]:team.teachers;
          const parts=batches(ordered,3);
          if(parts.length>1&&parts.at(-1).length===1)parts.at(-1).unshift(parts.at(-2).pop());
          let serial=0;
          for(const chunk of parts){
            start(n);put(298,106,52,a.subject);put(175,106,53,level(a.grade));put(58,106,49,track(a.grade));
            chunk.forEach((t,i)=>{
              const y=147.5+14.65*i;
              put(378,y,16,++serial);
              put(306,y,114,t.name+(t===team.reviewer?' (مراجع)':' (مصحح)'));
            });
            put(248,476,78,team.chair?.name);
          }
        }
      }else if(k===50){
        for(const g of E.levels(p)){start(n);put(129,160,172,year,10);put(129,243,172,level(g),10)}
      }else{
        start(n);
      }
    }
    for(const k of key==='all'?keys(p):[key])form(k);
    return out;
  }
  const keys=p=>titles.flatMap((_,k)=>k>=10&&k<=12&&k!==10+p.stage?[]:k===25?[25,'reserve']:[k]);
  const label=k=>ExamHandouts.titles[k]||(k==='reserve'?'كشف احتياط الملاحظين اليومي · النموذج 25':k==='all'?'ملف الاختبارات كاملًا':(k?k+' · ':'')+titles[k]);
  const bytes=s=>new TextEncoder().encode(s);
  // Coordinates share the official template's units. Join the track column
  // to the grade column by reusing its printed heading and horizontal rules.
  const trackColumns={
    // left, divider, right, top, heading bottom, last rule, grade field
    12:[375,409.15,443.9,116.57,164.8,351.29,427],
    21:[27.8,103.95,180.5,88.57,108.96,192.1,142],
    27:[140,195.73,261,133.85,148.1,529.1,228],
    35:[238.1,268.32,303,110.95,135.14,501.45],
    37:[236,266.25,301,110.95,135.14,501.45],
    40:[314.6,353,391.7,133.85,161.93,513.72],
    41:[136.2,186.75,252,121.06,135.32,472.42],
    51:[214,244.22,276,158.22,200.83,408.55]
  };
  const trackPairs={
    // left, grade label boundary, top, bottom, grade field
    25:[21.6,311.4,160.8,181.2,263],34:[31,306,117.69,138.08],
    36:[30,307,164.61,185],44:[21.6,309,160.8,181.2,262],
    45:[120.8,394.2,89.44,103.78,349],46:[31.5,202.8,98.94,113.2,175],
    49:[34.6,303.6,90.48,104.99]
  };
  const trackRows={13:[45,373,148.8,165.47,265],23:[56,362,313.92,347.21,415],24:[62,356,293.53,327.07,403]};
  function basicLayout(page){
    const n=page.n,col=trackColumns[n],pair=trackPairs[n],row=trackRows[n];
    for(const f of page.fields){
      if(col&&f.x===col[6]&&f.y>col[4]&&f.y<col[5]){
        f.x=(col[0]+col[2])/2;f.w=col[2]-col[0]-4;
      }
      if(pair&&f.x===pair[4]&&f.y>pair[2]&&f.y<pair[3]){
        f.x=(pair[0]+pair[1])/2;f.w=pair[1]-pair[0]-4;
      }
      if(row&&f.y>row[3]&&f.y<row[4])f.y-=row[3]-row[2];
    }
  }
  function basicBackground(n,w,h){
    const col=trackColumns[n],pair=trackPairs[n],row=trackRows[n];
    const rect=(x,y,a,b)=>[x/.72,h-b/.72,(a-x)/.72,(b-y)/.72].map(v=>v.toFixed(3)).join(' ')+' re ';
    const white=(...r)=>'q 1 g '+rect(...r)+'f Q\n';
    const copy=(x,y,a,b,dx,dy=0)=>'q '+rect(x,y,a,b)+'W n '+w+' 0 0 '+h+' '+dx/.72+' '+(-dy/.72)+' cm /I Do Q\n';
    if(col){
      const [x,d,r,y,b,end]=col,shift=(x-d)/2;
      return 'q .851 1 .996 rg '+rect(x,y,r,b)+'f Q\n'+
        copy(d+shift+.5,y,r+shift-.4,b,shift)+copy(d-.6,b,d+.85,end,-4);
    }
    if(pair)return white(pair[0],pair[2],pair[1],pair[3]);
    if(row){
      const [x,r,y,b,end]=row;
      return white(x,y,r,end)+copy(x,y,r,end-b+y,0,y-b);
    }
    if(n===47||n===48)return white(n===47?220:209,122,n===47?305:286,135);
    return '';
  }
  function reinforce(page){
    const shapes=[];
    function grid(ys,columns){
      columns.forEach((xs,j)=>{
        for(let i=1;i<xs.length;i++)shapes.push({x:xs[i-1],y:ys[j],w:xs[i]-xs[i-1],h:ys[j+1]-ys[j],line:'151515',stroke:.6});
      });
    }
    if(page.n===46){
      const cols=[30.7,102.2,173.6,245,367.6,387.9];
      grid([98.7,113.4],[page.secondary?[31.2,86.4,145.9,203,268.3,327.9,387.4]:[31.2,203,268.3,327.9,387.4]]);
      grid([115.7,140.25,154.86,169.54,184.2,198.86],[cols,cols,cols,cols,[30.7,102.2,245,367.6,387.9]]);
    }else if(page.n===25||page.n===44){
      const first=page.n===25,b=first?311.6:309.2;
      const cols=[21.36,first?118.75:117.5,first?216.2:213.55,b,407.5];
      const end=first?[21.36,150,281.2,407.5]:cols;
      grid([98.34,119.06,139.9,160.66,181.35,202.2,222.95,first?273.58:243.75],
        [[21.36,407.5],cols,[21.36,b,407.5],page.secondary?cols:[21.36,b,407.5],cols,end,end]);
    }else if(!page.secondary&&trackPairs[page.n]){
      const [x,r,y,b]=trackPairs[page.n];grid([y,b],[[x,r]]);
    }
    return shapes;
  }
  function pdfDetails(page){
    const clear=(x,y,w,h)=>({x,y,w,h,fill:'FFFFFF'});
    // Leave both preprinted job cells blank for handwritten appointments.
    if(page.n===5)return [clear(178,140,80,13),clear(190,155,56,12.8)];
    if(page.n===6)return [clear(178,141,80,13)];
    if(page.n===29)return [clear(23,380,372,62)];
    if(page.n===42){
      page.fields.push({x:282,y:128.5,w:25,text:'الأسبوع',size:7},{x:223,y:128.5,w:34,text:'من الفترة',size:7},{x:156,y:128.5,w:10,text:'إلى',size:7});
      return [clear(21,121.9,377,352),...ExamHandouts.layout(page)];
    }
    if(page.n===43)return [clear(27,97.2,364,13.9)];
    return null;
  }
  // Long names keep a fixed type size. Break at the most balanced word boundary.
  function nameLines(ctx,f){
    if(!(f.student||f.wrap)||ctx.measureText(f.text).width<=f.w*.96)return [f.text];
    const words=f.text.split(/\s+/);
    let best=[f.text],width=Infinity;
    for(let i=1;i<words.length;i++){
      const parts=[words.slice(0,i).join(' '),words.slice(i).join(' ')];
      const widest=Math.max(...parts.map(t=>ctx.measureText(t).width));
      if(widest<width){best=parts;width=widest}
    }
    return best;
  }
  function drawRects(shapes,h){
    const color=hex=>hex.match(/../g).map(s=>(parseInt(s,16)/255).toFixed(3)).join(' ');
    return shapes.map(s=>'q '+(s.fill?color(s.fill)+' rg ':'')+
      (s.line?color(s.line)+' RG '+(s.stroke||.5)+' w ':'')+
      [s.x/.72,h-(s.y+s.h)/.72,s.w/.72,s.h/.72].map(v=>v.toFixed(3)).join(' ')+
      ' re '+(s.line?s.fill?'B':'S':'f')+' Q\n').join('');
  }
  // Redraw the complete grid so PDF viewers never have to join cropped
  // raster strips at the merged heading or at horizontal rules.
  function rosterGrid(page){
    const xs=[25.66,82.7,139.83,261.23,367.1,392.93],top=133.59,step=14.65;
    const shapes=[{x:25,y:133,w:369,h:397,fill:'FFFFFF'}];
    for(let j=0;j<27;j++)for(let i=0;i<5;i++){
      const x=xs[i],w=xs[i+1]-x,y=top+j*step;
      shapes.push({x,y,w,h:step,fill:j?null:'D9FFFE',line:'121212',stroke:.45});
      if(!j)page.fields.push({x:x+w/2,y:y+step/2,w:w-3,size:8,bold:true,
        text:['ملاحظات','رقم الجلوس','الصف / المستوى','اسم الطالب','م'][i]});
    }
    return shapes;
  }
  function pdf(){
    const parts=[],offsets=[0],refs=[];let size=0;
    function add(input){const b=typeof input==='string'?bytes(input):input;size+=b.length;parts.push(b)}
    function obj(id,str,stream){
      offsets[id]=size;add(id+' 0 obj\n'+str);
      if(stream){add('\nstream\n');add(stream);add('\nendstream')}
      add('\nendobj\n');
    }
    add('%PDF-1.5\n');
    let next=3;
    const backgrounds=new Map();
    // Reuse the original 300 dpi RGB samples on every copy of a form. PNG IDAT
    // already has the lossless predictor and zlib stream accepted by PDF.
    function background(n,raw){
      if(backgrounds.has(n))return backgrounds.get(n);
      const data=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
      const width=data.getUint32(16),height=data.getUint32(20);
      E.need(data.getUint32(0)===0x89504e47&&raw[24]===8&&raw[25]===2&&raw[28]===0,'تنسيق صورة النموذج غير مدعوم.');
      let length=0;
      const chunks=[];
      for(let pos=8;pos+12<=raw.length;){
        const len=data.getUint32(pos);
        if(data.getUint32(pos+4)===0x49444154){
          chunks.push(raw.subarray(pos+8,pos+8+len));length+=len;
        }
        pos+=len+12;
      }
      const stream=new Uint8Array(length);
      let index=0;
      for(const chunk of chunks){stream.set(chunk,index);index+=chunk.length}
      const id=next++;
      obj(id,'<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns '+width+' >> /Length '+length+' >>',stream);
      backgrounds.set(n,id);
      return id;
    }
    return {async addPage(page,raw,ctx){
      const w=+(page.w/.72).toFixed(3),h=+(page.h/.72).toFixed(3);
      let objects=page.kind&&!page.officialHead?'':'/I '+background(page.officialHead?27:page.n,raw)+' 0 R';
      let op=page.kind?'':'q '+w+' 0 0 '+h+' 0 0 cm /I Do Q\n';
      if(page.officialHead){
        const scale=(page.w-61)/(393.2-25.4);
        op='q '+(30.5/.72)+' '+(h-62/.72)+' '+((page.w-61)/.72)+' '+(51/.72)+' re W n '+
          w*scale+' 0 0 '+h+' '+((30.5-scale*25.4)/.72)+' '+(20/.72)+' cm /I Do Q\n';
      }
      if(page.shapes)op+=drawRects(page.shapes,h);
      else if(!page.secondary)op+=basicBackground(page.n,w,h);
      const borders=reinforce(page);
      if(borders.length)op+=drawRects(borders,h);
      if(page.fields.length){
        for(const f of page.fields)if(f.erase){
          op+='q 1 g '+[(f.x-f.w/2)/.72,h-(f.y+5)/.72,f.w/.72,10/.72].map(v=>v.toFixed(3)).join(' ')+' re f Q\n';
        }
        // Only the occupied band of black text varies from one sheet to the next.
        const {width,height}=ctx.canvas;
        const top=Math.max(0,Math.floor(Math.min(...page.fields.map(f=>f.y-f.font*1.4))*height/page.h));
        const end=Math.min(height,Math.ceil(Math.max(...page.fields.map(f=>f.y+f.font*1.4))*height/page.h));
        const pixels=ctx.getImageData(0,top,width,end-top).data;
        const gray=new Uint8Array(pixels.length/4);
        for(let i=0;i<gray.length;i++)gray[i]=255-pixels[4*i+3];
        const deflated=new Blob([gray]).stream().pipeThrough(new CompressionStream('deflate'));
        const b=new Uint8Array(await new Response(deflated).arrayBuffer());
        const textId=next++;
        obj(textId,'<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+(end-top)+' /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length '+b.length+' >>',b);
        objects+=' /T '+textId+' 0 R';
        op+='q /Ink gs '+w+' 0 0 '+((end-top)*h/height).toFixed(4)+' 0 '+((height-end)*h/height).toFixed(4)+' cm /T Do Q\n';
      }
      const id=next++,contents=next++;
      refs.push(id+' 0 R');
      obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /ExtGState << /Ink << /Type /ExtGState /BM /Multiply >> >> /XObject << '+objects+' >> >> /Contents '+contents+' 0 R >>');
      obj(contents,'<< /Length '+op.length+' >>',bytes(op));
    },finish(){
      obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+refs.length+' /Kids ['+refs.join(' ')+'] >>');
      const x=size;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
      offsets.slice(1).forEach(z=>add(String(z).padStart(10,'0')+' 00000 n \n'));
      add('trailer\n<< /Root 1 0 R /Size '+offsets.length+' >>\nstartxref\n'+x+'\n%%EOF');
      return new Blob(parts,{type:'application/pdf'});
    }};
  }
  const xml=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
  // The package keeps the official Word tables, paragraph styles, artwork and sections.
  async function nativeWord(list,update){
    const r=await fetch(chrome.runtime.getURL('exam-forms/official.zip'));
    E.need(r.ok,'تعذر تحميل قالب Word. أعد تحميل الإضافة.');
    const cfb=XLSX.CFB,template=cfb.read(new Uint8Array(await r.arrayBuffer()),{type:'array'});
    const out=cfb.utils.cfb_new(),decoder=new TextDecoder(),ctx=document.createElement('canvas').getContext('2d');
    const add=(path,data)=>cfb.utils.cfb_add(out,path,data);
    let doc,numbering;
    template.FileIndex.forEach((entry,i)=>{
      if(entry.type!==2||entry.name.startsWith('\x01'))return;
      const path=template.FullPaths[i].split('/').slice(1).join('/');
      if(path==='word/document.xml')doc=decoder.decode(entry.content);
      else if(path==='word/numbering.xml')numbering=decoder.decode(entry.content);
      else add(path,entry.content);
    });
    const [head,body]=doc.split('<w:body>');
    const source=body.split('</w:body>')[0].split(/<!--page:\d+-->/);
    const result=[head,'<w:body>'],used=new Set(),lists=[],repeats=new Map(),ids=new Map();
    const definitions=new Map([...numbering.matchAll(/<w:num w:numId="(\d+)"[^>]*>[\s\S]*?<\/w:num>/g)].map(m=>[m[1],m[0]]));
    let shape=2000,num=10000;
    function writeField(f,override){
      if(!f?.text)return '';
      const size=+override||f.size*2/.72;
      ctx.font=(f.bold?'bold ':'')+size+'px Arial';
      let fs=f.student||f.wrap?Math.floor(size):Math.max(8,Math.floor(Math.min(size,size*f.w*2.5/Math.max(1,ctx.measureText(f.text).width))));
      const run=(value,rtl=true)=>'<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>'+(f.bold?'<w:b/><w:bCs/>':'')+'<w:color w:val="000000"/><w:sz w:val="'+fs+'"/><w:szCs w:val="'+fs+'"/><w:rtl w:val="'+(+rtl)+'"/></w:rPr><w:t xml:space="preserve">'+xml(value)+'</w:t></w:r>';
      if(f.student||f.wrap){
        ctx.font=(f.bold?'bold ':'')+f.size+'px Arial';
        const lines=nameLines(ctx,f);
        if(f.wrap)fs=Math.max(7,Math.floor(fs*Math.min(1,f.w*.95/Math.max(...lines.map(line=>ctx.measureText(line).width)))));
        return lines.map(t=>run(t)).join('<w:r><w:br/></w:r>');
      }
      return datePattern.test(f.text)?run(f.text.slice(0,10),false)+run('\u00a0هـ'):run(f.text);
    }
    function compose(page){
      if(page.kind){
        const [table,sect]=ExamHandouts.word(page,writeField);
        if(!page.officialHead)return [table,sect];
        const [template]=compose({n:27,header:page.header,fields:[]});
        const heading=template.slice(0,template.indexOf('</w:tbl>')+8);
        return [heading+'<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="60" w:lineRule="exact"/></w:pPr></w:p>'+table,sect];
      }
      const fields=new Map(page.fields.map(f=>[Math.round(f.x*100)+','+Math.round(f.y*100),f]));
      for(const [key,text] of Object.entries(page.header))fields.set(key,{text,w:key==='blankDate'?46:92});
      const [form,sect]=source[page.n].split('<!--section-->');
      const repeat=repeats.get(page.n)||0;
      repeats.set(page.n,repeat+1);
      const staged=form.replace(/<!--secondary-->([\s\S]*?)<!--basic-->([\s\S]*?)<!--endstage-->/g,(_,secondary,basic)=>page.secondary?secondary:basic);
      const aligned=staged.replace(/<w:tc>[\s\S]*?<\/w:tc>/g,c=>
        c.includes('<!--field:')?centerCell(c):c);
      const filled=recordWord(aligned,page,writeField)
        .replace(/<!--field:([^:]+):(\d+)-->/g,(_,key,fs)=>writeField(fields.get(key),fs))
        .replace(/<v:shapetype id="([^"]+)"[\s\S]*?<\/v:shapetype>/g,(s,id)=>used.has(id)?'':(used.add(id),s))
        .replace(/id="_x0000_i\d+"/g,()=> 'id="_x0000_i'+(++shape)+'"')
        .replace(/<w:numId w:val="(\d+)"\/>/g,(tag,id)=>{
          if(!repeat||id==='0'||!definitions.has(id))return tag;
          const key=repeat+':'+id;
          if(!ids.has(key)){
            ids.set(key,++num);
            lists.push(definitions.get(id).replace('numId="'+id+'"','numId="'+num+'"').replace(/ w16cid:durableId="[^"]+"/,''));
          }
          return '<w:numId w:val="'+ids.get(key)+'"/>';
        });
      if(page.n===5)return [filled.replace('<w:t>معلم</w:t>','<w:t/>'),sect];
      if(page.n===42||page.n===29){
        let index=0;
        const adapted=filled.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g,table=>{
          index++;
          if(page.n===42&&index===4)return ExamHandouts.word(page,writeField)[0];
          if(page.n===29&&index===5)return '';
          return table;
        });
        return [adapted,sect];
      }
      return [filled,sect];
    }
    for(const [i,page] of list.entries()){
      const [filled,sect]=compose(page);
      result.push(filled);
      if(i===list.length-1)result.push(sect);
      else result.push('<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>',sect,'</w:pPr></w:p>');
      update(i+1,list.length);
      if(i%5===0)await new Promise(resolve=>setTimeout(resolve,1));
    }
    result.push('</w:body></w:document>');
    add('word/document.xml',bytes(result.join('')));
    add('word/numbering.xml',bytes(numbering.replace('</w:numbering>',lists.join('')+'</w:numbering>')));
    await new Promise(resolve=>setTimeout(resolve,20));
    return new Blob([cfb.write(out,{fileType:'zip',type:'array',compression:true})],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  }
  // Scoped to the open Exams section. Closing it also cancels pending downloads.
  const images=new Map(),inflight=new Map();
  let session=0;
  function releaseImages(){
    session++;
    for(const item of inflight.values())item.cancel();
    inflight.clear();images.clear();
  }
  const stopped='أُلغي تجهيز النماذج عند مغادرة قسم اللجان.';
  const imageSizes=[0,674808,566379,516554,485252,551510,407952,477403,394789,505156,550188,510708,246382,239402,260065,246527,247510,536857,662222,579823,526247,209269,201079,178103,201338,164497,200092,198751,254197,208502,219600,342613,286119,293938,252420,226084,351891,232678,240975,225196,218622,206120,294228,228510,202147,339032,495105,244661,246114,298573,299030,287248,390721,368653,221308];
  function fetchImage(n,progress){
    if(images.has(n))return Promise.resolve(images.get(n));
    if(inflight.has(n))return inflight.get(n).promise;
    const error='تعذّر تحميل النموذج. تحقق من اتصال الإنترنت وأعد المحاولة.';
    const task={};
    task.promise=new Promise((resolve,reject)=>{
      const port=chrome.runtime.connect({name:'taqareeri:exam-image:'+n});
      let done=false;
      function finish(problem,bytes){
        if(done)return;
        done=true;
        clearTimeout(timer);
        inflight.delete(n);
        try{port.disconnect()}catch{}
        if(problem)reject(Error(problem));
        else{images.set(n,bytes);resolve(bytes)}
      }
      const timer=setTimeout(()=>finish(error),26000);
      task.cancel=()=>finish(stopped);
      port.onDisconnect.addListener(()=>{void chrome.runtime.lastError;finish(error)});
      port.onMessage.addListener(reply=>{
        if(done)return;
        if(Number.isFinite(reply?.loaded)){progress(reply.loaded);return}
        if(reply?.error==='integrity')return finish('لم تطابق صورة الصفحة '+n+' النسخة الأصلية. أعد المحاولة.');
        if(!reply?.data)return finish(error);
        try{
          const s=atob(reply.data),bytes=new Uint8Array(s.length);
          for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
          finish(null,bytes);
        }catch{finish(error)}
      });
    });
    if(task.cancel)inflight.set(n,task);
    return task.promise;
  }
  async function prepareImages(list,update,active){
    const pending=distinct(list.map(pg=>pg.officialHead?27:pg.kind?0:pg.n)).filter(n=>n&&!images.has(n));
    if(!pending.length)return;
    let cursor=0,complete=0,failed;
    const total=pending.reduce((sum,n)=>sum+imageSizes[n],0),received=new Map();
    const report=()=>{
      const loaded=[...received.values()].reduce((sum,v)=>sum+v,0);
      const percent=complete===pending.length?100:Math.min(99,Math.floor(100*loaded/total));
      update(complete,pending.length,'images',percent);
    };
    report();
    async function worker(){
      while(cursor<pending.length&&!failed){
        E.need(active===session,stopped);
        const n=pending[cursor++];
        try{
          await fetchImage(n,size=>{
            if(active!==session||failed)return;
            received.set(n,Math.min(size,imageSizes[n]));report();
          });
          E.need(active===session,stopped);
          received.set(n,imageSizes[n]);complete++;report();
        }catch(e){failed=e}
      }
    }
    await Promise.all(Array.from({length:Math.min(4,pending.length)},worker));
    if(failed)throw failed;
    await new Promise(resolve=>setTimeout(resolve,180));
  }
  async function produce(list,type,update){
    E.need(list.length,'لا توجد بيانات لهذا النموذج.');
    if(type==='docx')return nativeWord(list,update);
    const output=pdf(),c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
    const active=session;
    await prepareImages(list,update,active);
    for(const [i,source] of list.entries()){
      E.need(session===active,stopped);
      const raw=images.get(source.officialHead?27:source.n);
      const page={...source,fields:source.fields.map(f=>({...f}))};
      if(page.kind){
        page.shapes=ExamHandouts.layout(page);
        if(page.officialHead){
          ['school','year','term','round'].forEach((key,i)=>{
            if(page.header[key])page.fields.push({x:78.6,y:[17.8,28.6,39.7,52.8][i],w:79,size:7,text:page.header[key]});
          });
        }
        c.width=Math.round(page.w*300/72/.72);c.height=Math.round(page.h*300/72/.72);
      }else{
        if(!page.secondary){
          basicLayout(page);
          if(page.n===27)page.shapes=rosterGrid(page);
        }
        page.shapes??=pdfDetails(page);
        const dimensions=new DataView(raw.buffer);
        c.width=dimensions.getUint32(16);c.height=dimensions.getUint32(20);
      }
      ctx.scale(c.width/page.w,c.height/page.h);
      ctx.textBaseline='middle';ctx.direction='rtl';ctx.textAlign='center';
      for(const f of page.fields){
        ctx.font=(f.bold?'bold ':'')+f.size+'px Arial';
        f.font=f.student||f.wrap?f.size:Math.min(f.size,f.size*f.w*.92/Math.max(1,ctx.measureText(f.text).width));
        f.erase=!!f.erase||(page.n===21&&f.x===365)||(page.coverDate&&f.x===181)||(page.week&&f.y===129.8)||(page.schedule&&f.w===49)||(page.n===31&&f.x===280)||(page.n===40&&f.x===102)||(page.n===45&&f.x===552)||(page.n===9&&f.y===118);
        const text=datePattern.test(f.text)?'\u2066'+f.text.slice(0,10)+'\u2069 هـ':f.text;
        ctx.font=(f.bold?'bold ':'')+f.font+'px Arial';ctx.fillStyle='#000000';
        const lines=f.student||f.wrap?nameLines(ctx,f):[text];
        lines.forEach((line,i)=>ctx.fillText(line,f.x,f.y+(i-(lines.length-1)/2)*f.font*1.02,f.w));
      }
      await output.addPage(page,raw,ctx);
      update(i+1,list.length);
      if(i%5===0)await new Promise(resolve=>setTimeout(resolve,1));
    }
    E.need(active===session,stopped);
    c.width=c.height=1;return output.finish();
  }
  function mount({body,p,groups,runs,el,button,box,select,note,download,verify,updateDates,state}){
    let key=state?.key??23;
    const records=state?.records||new Map(),formBox=el('div','','ex-fields'),options=state?.options||new Map();
    const exams=runs.flatMap(r=>E.grades[p.stage].filter(g=>r.subjects[g]).map(g=>({...r,grade:g,subject:r.subjects[g]})));
    const dates=[...new Set(exams.map(a=>a.date))];
    const dateTitle=d=>E.days[E.weekday(d)]+'  ·  ⁦'+hijri(d).slice(0,10)+'⁩ هـ  ·  ⁦'+d.split('-').reverse().join('/')+'⁩ م';
    const section=el('section','','ex-doc');
    const heading=el('div','','ex-doc-head');
    const title=el('h4','النماذج الرسمية');
    title.append(el('small','إصدار ١٤٤٦ هـ'));
    const dateBox=el('div','','ex-date-edit');
    const editDates=button('تعديل تواريخ الاختبارات',()=>{dateBox.hidden=!dateBox.hidden;if(!dateBox.hidden)drawDates()});
    heading.append(title,editDates);
    dateBox.hidden=true;
    const message=el('div'),pick=select('النموذج',['all',...keys(p)].map(k=>[k,label(k)]),key,v=>{
      key=Number.isNaN(+v)?v:+v;showInputs();
    });
    function drawDates(){
      const draft=p.dates.map(d=>d.date);
      const fields=el('div','','ex-date-list'),warning=el('div','','exerr');
      const inputs=[];
      function refresh(){
        inputs.forEach(({input,day},i)=>{
          input.value=draft[i];
          day.textContent=draft[i]&&E.weekday(draft[i])<5?E.days[E.weekday(draft[i])]+' · '+hijri(draft[i]):'اختر يومًا دراسيًا';
        });
        warning.textContent='';
      }
      p.dates.forEach(({periods},i)=>{
        const item=el('label'),input=el('input'),day=el('small');
        input.type='date';input.setAttribute('aria-label','تاريخ اليوم '+(i+1));
        input.onchange=()=>{draft[i]=input.value;refresh()};
        const subjects=distinct(periods.flatMap(a=>E.levels(p).map(g=>a.subjects[g]).filter(Boolean)));
        item.append(el('b',subjects.join('، ')),input,day);inputs.push({input,day});fields.append(item);
      });
      const shift=button('ترتيب بقية الأيام من تاريخ اليوم الأول',()=>{
        if(!draft[0]||E.weekday(draft[0])>=5){warning.textContent='اختر تاريخ اليوم الأول من الأحد إلى الخميس.';return}
        draft.splice(0,draft.length,...E.dates(draft[0],draft.length));refresh();
      });
      const apply=button('تطبيق على الخطة والنماذج',()=>{
        if(draft.some((d,i)=>!d||E.weekday(d)>=5||!Number.isFinite(Date.parse(d))||i&&d<=draft[i-1])){
          warning.textContent='اختر تواريخ متتابعة بالترتيب من الأحد إلى الخميس دون تكرار.';return;
        }
        const changes=new Map(p.dates.map((d,i)=>[d.date,draft[i]]));
        const revised=new Map();
        for(const [id,values] of records){
          const parts=JSON.parse(id);parts[1]=changes.get(parts[1]);revised.set(JSON.stringify(parts),values);
        }
        updateDates(draft,{key,records:revised,options});
      },true);
      dateBox.replaceChildren(el('strong','تواريخ الجدول المحفوظ في الخطة'),
        el('small','تتغيّر التواريخ لكل الصفوف. يُعاد توزيع الملاحظين مع مراعاة تواريخ عدم التفرغ. احفظ الخطة للاحتفاظ بالتعديل.'),
        fields,warning,box(apply,shift,button('إلغاء',()=>dateBox.hidden=true)));
      refresh();
    }
    function showInputs(){
      formBox.replaceChildren();message.replaceChildren();message.className='';
      if(!recordForms.includes(key)||!exams.length)return;
      const k=key,index=options.get(k)??0,exam=exams[index],id=recordId(k,exam);
      const day=select('يوم الاختبار',dates.map(d=>[d,dateTitle(d)]),exam.date,v=>{
        const same=a=>a.date===v;
        let next=exams.findIndex(a=>same(a)&&a.grade===exam.grade&&a.j===exam.j);
        if(next<0)next=exams.findIndex(same);
        options.set(k,next);showInputs();
      });
      const choice=select('المادة والصف والفترة',exams.flatMap((a,i)=>a.date===exam.date?
        [[i,[a.subject,'الصف '+a.grade,a.j?'الفترة الثانية':'الفترة الأولى'].join('  ·  ')]]:[]),
        index,v=>{options.set(k,+v);showInputs()});
      const schedule=el('div','','ex-doc-grid');schedule.append(day,choice);
      const values=records.get(id)||{},built=new Set(),blocks=new Map();
      const reset=button('مسح المدخلات',()=>{records.delete(id);showInputs()});
      const lead=el('div','','ex-doc-sub');
      lead.append(el('span','الحقول اختيارية، وتُطبع كما أدخلتها لهذا الموعد.'),reset);
      formBox.append(schedule,lead);
      const names=['المعلم','وكيل','رئيس','مدير','عضو','العضو','المصادق','ملاحظ اللجنة','الملاحظ'];
      for(const {name} of recordFields(k,p.stage===2)){
        if(built.has(name)||['اليوم','المادة','الصف','الفترة','وقت البدء','المسار'].includes(name))continue;
        built.add(name);
        const people=names.some(s=>name.startsWith(s))&&!(k===26&&name.startsWith('الملاحظ'));
        const group=people?'أعضاء اللجنة والاعتماد':({26:'بيانات الاستبدال',28:'تفاصيل الخلل',29:'تفاصيل الخلل',30:'بيانات الطالب والتأخر',32:'بيانات الطالب والتأخر',34:'بيانات الطالب والمخالفة',35:'بيانات الطالب الغائب',43:'تفاصيل الخطأ في الأسئلة',44:'تفاصيل الخطأ في الإجابة'})[k]||'البيانات';
        if(!blocks.has(group)){
          const card=el('fieldset'),grid=el('div','','ex-doc-grid');
          card.append(el('legend',group),grid);formBox.append(card);blocks.set(group,grid);
        }
        const wide=/الإجراء|سبب|وصف|اكتشاف/.test(name);
        const item=el('label',name),input=el(wide?'textarea':'input');
        if(wide){item.className='ex-wide';input.rows=2}
        else input.type=name==='وقت الحضور'?'time':'text';
        if(/رقم|الدرجة|عدد مرات/.test(name))input.inputMode='numeric';
        input.maxLength=70;input.value=values[name]||'';
        input.oninput=()=>{
          values[name]=input.value.trim();
          if(Object.values(values).some(Boolean))records.set(id,values);else records.delete(id);
          reset.disabled=!records.has(id);message.replaceChildren();message.className='';
        };
        item.append(input);blocks.get(group).append(item);
      }
      reset.disabled=!records.has(id);
      for(const grid of blocks.values()){
        const count=grid.querySelectorAll('label:not(.ex-wide)').length;
        grid.dataset.cols=count===1?1:count===3||count===6?3:2;
      }
    }
    const single=box(button('طباعة النموذج',()=>run(key,'print'),true),button('تنزيل Word',()=>run(key,'docx')),button('تنزيل PDF',()=>run(key,'pdf')));
    const full=box(button('طباعة الملف كاملًا',()=>run('all','print'),true),button('الملف كاملًا Word',()=>run('all','docx')),button('الملف كاملًا PDF',()=>run('all','pdf')));
    let printKey='register',committee='all';
    const kind=select('نوع المطبوع',Object.entries(ExamHandouts.titles),printKey,v=>printKey=v);
    const scope=select('اللجنة',[['all','كل اللجان'],...groups.map(g=>[g.n,'اللجنة '+g.n+(g.place?' · '+g.place:'')])],committee,v=>committee=v);
    const actions=box(button('طباعة',()=>run(printKey,'print'),true),button('تنزيل Word',()=>run(printKey,'docx')),button('تنزيل PDF',()=>run(printKey,'pdf')));
    const panel=el('div','','exhandouts');
    panel.append(el('h4','مطبوعات اللجان'),el('div','كشف مستقل لكل مادة وصف وفترة، وملصق لكل طالب ولوحة لكل لجنة.'),box(kind,scope),actions);
    let busy=false;
    async function run(k,type){
      if(busy)return;
      if(!dateBox.hidden){
        const edited=[...dateBox.querySelectorAll('input')].some((input,i)=>input.value!==p.dates[i].date);
        if(edited){
          const warning=dateBox.querySelector('.exerr');
          warning.textContent='طبّق التواريخ الجديدة أو ألغِ التعديل قبل الطباعة.';
          warning.scrollIntoView({block:'nearest'});return;
        }
      }
      busy=true;
      const started=session;
      const bar=el('div','','exbar exexport'),fill=el('div'),status=el('strong');
      bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','تجهيز النماذج');
      const loading=el('div','','ex-download'),caption=el('div','','ex-dl-label');
      const symbol=el('span','','ex-dl-symbol'),percentText=el('bdi','0٪','ex-dl-number');
      symbol.setAttribute('aria-hidden','true');percentText.dir='rtl';
      caption.append(symbol,el('strong','يتم التحميل'),percentText);
      const track=el('div','','exbar exexport'),meter=el('div');
      track.setAttribute('role','progressbar');track.setAttribute('aria-label','يتم التحميل');
      track.append(meter);loading.append(caption,track);loading.hidden=true;
      bar.append(fill);message.className='exnote';message.replaceChildren(loading,status,bar);
      const custom=Object.hasOwn(ExamHandouts.titles,k);
      (custom?panel:section).append(message);
      message.scrollIntoView({block:'nearest'});
      const controls=[single,full,panel,pick,formBox,dateBox,heading].flatMap(row=>[...row.querySelectorAll('button,select,input,textarea')]).filter(b=>!b.disabled);
      controls.forEach(b=>b.disabled=true);
      try{
        status.textContent='جارٍ تجهيز النماذج…';
        await new Promise(resolve=>setTimeout(resolve,30));
        E.need(started===session,stopped);
        const selected=custom&&committee!=='all'?groups.filter(g=>String(g.n)===committee):groups;
        const only=recordForms.includes(k)?recordId(k,exams[options.get(k)??0]):'';
        const current=new Map(records);
        if(only&&!current.has(only))current.set(only,{});
        const list=pages(p,selected,runs,k,current,only);
        const suffix=custom&&committee!=='all'?' - اللجنة '+committee:'';
        if(k==='reserve')E.need(list.length,'لا يوجد معلمون متاحون للاحتياط في هذه الفترات.');
        if(k==='register')E.need(list.length,'لا توجد اختبارات مجدولة لطلاب اللجان المحددة.');
        const data=await produce(list,type,(i,n,phase,downloadPercent)=>{
          verify();
          if(phase==='images'){
            loading.hidden=false;bar.hidden=true;status.hidden=true;
            meter.style.width=downloadPercent+'%';
            track.setAttribute('aria-valuenow',downloadPercent);
            percentText.textContent=downloadPercent+'٪';
            return;
          }
          loading.hidden=true;bar.hidden=false;status.hidden=false;
          const percent=Math.min(99,Math.floor(100*i/n));
          bar.setAttribute('aria-valuenow',percent);
          fill.style.width=percent+'%';
          status.textContent=(i===n?'جارٍ تجميع الملف':'تجهيز الصفحات')+' · '+i+' من '+n+' · '+percent+'٪';
        });
        verify();
        bar.setAttribute('aria-valuenow',100);fill.style.width='100%';bar.classList.add('done');
        status.textContent='✓ تم تجهيز '+list.length+' صفحة · 100٪';
        if(type==='print'){
          const link=el('a','فتح معاينة الطباعة');link.href=URL.createObjectURL(data);link.target='_blank';link.rel='noopener';
          message.append(link);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),300000);
        }else download(data,p.name+' - '+label(k).slice(0,62)+suffix+'.'+type);
      }catch(error){
        message.replaceChildren();message.className='';
        if(started!==session)return;
        message.className='exwarn';message.textContent=error.message||'تعذّر تجهيز النموذج.';
      }finally{
        busy=false;controls.forEach(b=>b.disabled=false);
      }
    }
    const footer=el('div','','ex-doc-footer');
    footer.append(single,full);
    section.append(heading,dateBox,pick,formBox,footer,message);
    body.append(panel,section);
    showInputs();
    if(state){
      message.append(note('✓ تم تطبيق تواريخ الجدول على النماذج. احفظ الخطة للاحتفاظ بها.'));
      section.scrollIntoView({block:'start'});
    }
  }
  return {mount,pages,produce,hijri,releaseImages};
})();
