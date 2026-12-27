globalThis.TaqareeriNoorInsights = (() => {
  const pct=(n,d)=>d?+(100*n/d).toFixed(1)+'%':'—';
  const groups=(rows,fn)=>[...Map.groupBy(rows,x=>JSON.stringify(fn(x))).values()];
  function documentBytes(title,school,note,columns,rows,orientation){
    const zip=XLSX.CFB.utils.cfb_new();
    const add=(name,xml)=>XLSX.CFB.utils.cfb_add(zip,name,new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8"?>'+xml));
    const xml=s=>String(s??'').replace(/[\x00-\x08\x0b-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\n','</w:t><w:br/><w:t>');
    add('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    add('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    const p=(value,size=20,color='153D40')=>'<w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:color w:val="'+color+'"/><w:szCs w:val="'+size+'"/><w:rtl/></w:rPr><w:t>'+xml(value)+'</w:t></w:r></w:p>';
    const wide=orientation==='landscape',w=wide?16838:11906;
    const cols=columns.map((c,i)=>Math.round((w-1440)*(i?1:.45)/(columns.length-.55)));
    const grid=cols.map(x=>'<w:gridCol w:w="'+x+'"/>').join('');
    const content=[columns,...rows].map((row,i)=>'<w:tr><w:trPr>'+(i?'':'<w:tblHeader/>')+'</w:trPr>'+row.map((v,j)=>'<w:tc><w:tcPr><w:tcW w:type="dxa" w:w="'+cols[j]+'"/><w:shd w:fill="'+(!i?'125853':i%2?'E5F4EF':'F6FAFA')+'"/></w:tcPr>'+p(v,20,i?'153D40':'FFFFFF')+'</w:tc>').join('')+'</w:tr>').join('');
    add('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+p(school)+p(title,30)+p(note,18)+'<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:type="pct" w:w="5000"/></w:tblPr><w:tblGrid>'+grid+'</w:tblGrid>'+content+'</w:tbl><w:sectPr><w:pgSz w:w="'+w+'" w:h="'+(wide?11906:16838)+'" w:orient="'+orientation+'"/><w:pgMar w:top="720" w:bottom="720" w:left="720" w:right="720" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr></w:body></w:document>');
    return XLSX.CFB.write(zip,{type:'array',fileType:'zip',compression:true});
  }
  function word(...args){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([documentBytes(...args)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
    link.download=args[0]+'.docx'; link.click(); setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  function readRecord(key,grid,row,labels,cols,grade,room,name,away,missing){
    const number=v=>/^\d+(?:[.٫]\d+)?$/.test(key(v))?Number(key(v).replace('٫','.')):NaN;
    const teacher=row[labels.findIndex(l=>/^(?:اسم )?المعلم[ه]?$/.test(l))]||grid.teacher||'';
    const rawId=key(row[labels.findIndex(l=>/^(?:رقم )?(?:الهويه(?: الوطنيه)?|السجل المدني)$|^رقم الطالب$/.test(l))]||'');
    const id=/^\d+$/.test(rawId)&&Number(rawId)>0?rawId:null;
    let points=0,max=0,unknown=0,absentCell=false;
    for(const i of cols){
      const value=key(row[i]),amount=number(value);
      if(/^(غ|غائب[هة]?|متغيب[هة]?|غياب)( |$)/.test(value)){absentCell=true;continue;}
      const cap=number(key(grid.leafLabels[i]||grid.headings[i]).match(/\(([\d.٫]+)\)\s*$/)?.[1]||'');
      if((!Number.isFinite(amount)||amount>cap)&&!away&&!/^(?:|غير مرصود[هة]?|لم يرصد|لم ترصد|لم يتم الرصد|لم يتم رصدها)$/.test(value)) unknown++;
      points+=amount; max+=cap;
      if(!(cap>0)||amount>cap) points=NaN;
    }
    let score=!away&&!absentCell&&!missing.length&&Number.isFinite(points)&&max>0?100*points/max:null;
    const percent=labels.flatMap((label,i)=>/^(?:النسبه المئويه|نسبه الطالب)$/.test(label)?[i]:[]);
    if(score===null&&!absentCell&&!away&&!unknown&&!missing.length&&percent.length===1){
      const value=number(key(row[percent[0]]).replace(/[٪%]$/,'').trim());
      if(value>=0&&value<=100)score=value;
    }
    return {grade,room,name,id,teacher,subject:grid.subject,score,missing:away?0:missing.length,total:cols.length,unknown:away?0:unknown};
  }
  function analyze(data,mode,limit){
    const list=groups(data,r=>[r.grade,r.room,r.subject,mode==='teacher'?r.teacher:'']);
    const tasks=[], rows=[],low=new Set();
    let excluded=0;
    for(const group of list){
      const {grade,room,subject,teacher}=group[0],prefix=[grade,room,subject];
      const sum=k=>group.reduce((n,r)=>n+r[k],0);
      const missing=sum('missing'),unknown=sum('unknown'),total=sum('total'),done=total-missing-unknown;
      const scores=group.map(r=>r.score).filter(Number.isFinite);
      excluded+=group.length-scores.length;
      for(const staff of groups(group,r=>r.teacher)){
        const count=k=>staff.reduce((n,r)=>n+r[k],0);
        tasks.push({grade,room,subject,teacher:staff[0].teacher,done:count('total')-count('missing')-count('unknown'),total:count('total'),missing:count('missing'),unknown:count('unknown')});
      }
      for(const r of group) if(r.score!==null && r.score<limit){
        if(r.id) low.add(r.id);
        if(mode==='risk') rows.push([...prefix,r.name,+r.score.toFixed(2)]);
      }
      if(mode==='mean'){
        const bands=[0,0,0,0,0];
        for(const v of scores) bands[v>=90?0:v>=80?1:v>=70?2:v>=60?3:4]++;
        rows.push([...prefix,scores.length,scores.length?+(scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(2):'—',
          scores.length?+Math.max(...scores).toFixed(2):'—',scores.length?+Math.min(...scores).toFixed(2):'—',...bands]);
      }
      if(mode==='progress'||mode==='teacher') rows.push([...(mode==='teacher'?[teacher||'لم يتحدد']:[]),...prefix,done,missing,unknown,pct(done,total),missing?'ناقص':unknown?'غير مؤكد':'مكتمل']);
    }
    return {tasks,rows,excluded,risk:excluded===data.length||data.some(r=>r.score!==null&&r.score<limit&&!r.id)?null:low.size};
  }
  function install({element,button,grades,exams,attendance,local,key,show,reportFromNoor,autoGrades,results,notify,student,course,grade,section,skill,level,headerOptions}){
    const shared=new Map();
    const clear=()=>shared.clear();
    window.addEventListener('pagehide',clear);
    const originPage=location.href;
    chrome.runtime.onMessage.addListener((m,s,reply)=>{
      if(s.id!==chrome.runtime.id||s.tab||m?.type!=='tq:read-summary')return;
      if(location.href!==originPage)clear();
      const reports={};
      for(const [type,v] of shared){
        if(!m.scope||key(v.school)!==key(m.school)||Date.now()-v.time>=3600000||v.scope&&v.scope!==m.scope)continue;
        v.scope=m.scope;
        reports[type]={data:v.data,note:v.note,time:v.time};
      }
      reply(reports);
    });
    function share(type,data,note){
      const action=button('إتاحة كامل التقرير لمدرستي لمدة ساعة',local(()=>{
        if(action.dataset.shared){shared.delete(type);action.remove();return;}
        const school=headerOptions.school.trim();
        if(!school)throw Error('اكتب اسم المدرسة المطابق لمدرستي أولًا.');
        if(location.href!==originPage)throw Error('تغيّرت صفحة نور. حدّث الصفحة وأعد القراءة.');
        const summary={data,school,note,time:Date.now()};
        shared.set(type,summary);
        const time=summary.time;
        setTimeout(()=>{if(shared.get(type)?.time===time)shared.delete(type);},3600000);
        action.textContent='متاح لمدرستي · اضغط لإلغاء المشاركة';
        action.dataset.shared='1';
        notify('success','أُتيح التقرير للمدرسة المحددة في هذه الجلسة. أبقِ تبويب نور مفتوحًا.');
      }));
      results.prepend(action);
    }
    const teacher=/^(?:اسم )?المعلمه?$/,day=/^(?:اسم )?اليوم$/,slot=/^(?:رقم )?الحصه$/;
    const labels=['الصف','الفصل','المادة'];
    for(const [mode,title] of Object.entries({teacher:'متابعة رصد الدرجات حسب المعلم',progress:'لوحة إحصائيات الرصد',mean:'تحليل نتائج الطلاب',risk:'اكتشاف الطلاب المتعثرين'})){
      grades.append(button(title,local(()=>{
        let cutoff;
        autoGrades({title,configure(controls){
          const label=element('label','حد التعثر (%) ');
          cutoff=element('input',null,{type:'number',min:0,max:100,value:50});
          label.append(cutoff);controls.append(label);
        },record:(...args)=>readRecord(key,...args),render(data,note,partial){
          const limit=cutoff.valueAsNumber;
          if(!(limit>=0&&limit<=100))throw Error('حد التعثر بين صفر و١٠٠.');
          const draw=()=>{
            const {rows,tasks,excluded,risk}=analyze(data,mode,limit);
            const total=tasks.reduce((n,t)=>n+t.total,0),done=tasks.reduce((n,t)=>n+t.done,0);
            const sheets=groups(tasks,t=>[t.grade,t.room,t.subject]);
            const complete=sheets.filter(group=>group.every(t=>t.total===t.done)).length;
            const warning=mode==='teacher'&&tasks.some(t=>!t.teacher);
            const analysis=['risk','mean'].includes(mode);
            const detail=analysis?'النسب من مجموع البنود ذات الدرجات القصوى المعلومة · مستبعد لغياب أو نقص أو عدم تحقق '+excluded+' · حد التعثر أقل من '+limit+'%':
              'الرصد المؤكد '+pct(done,total)+' · مكتمل '+complete+' من '+sheets.length+' كشفًا';
            const caption=note+' · '+detail+(warning?' · بعض المعلمين غير محددين، اربط كشف الإسناد من نور.':'');
            const headings=mode==='risk'?[...labels,'الطالب','النسبة %']:mode==='mean'?[...labels,'العدد','المتوسط','الأعلى','الأدنى','٩٠ فأكثر','٨٠–٨٩','٧٠–٧٩','٦٠–٦٩','أقل من ٦٠']:
              [...(mode==='teacher'?['المعلم']:[]),...labels,'مرصود','فارغ','غير مؤكد','نسبة الإنجاز','الحالة'];
            rows.sort((a,b)=>a.join(' ').localeCompare(b.join(' '),'ar',{numeric:true}));
            show(title,headings,rows,caption,partial||warning||analysis&&excluded?'warning':'success',false,false,true);
            if(mode==='progress'){
              const cards=element('div',null,{class:'audit-metrics'});
              for(const [label,value] of [['رصد البنود',pct(done,total)],['كشوف مكتملة',complete],['بها نقص',sheets.filter(group=>group.some(t=>t.missing)).length],['بنود غير مؤكدة',tasks.reduce((n,t)=>n+t.unknown,0)]]){
                cards.append(element('b',label+' · '+value));
              }
              results.querySelector('table').before(cards);
            }
            if(!rows.length)results.append(element('p','لا توجد نتائج مطابقة ضمن الدرجات المؤكدة.'));
            share('grades',{tasks,risk,limit,excluded,partial},note+' · حد التعثر أقل من '+limit+'% · مستبعد من التحليل '+excluded+' · كشوف دون معلم '+tasks.filter(t=>!t.teacher).length);
            if(warning) results.prepend(button('ربط إسنادات المعلمين من نور',local(async()=>{
              const report=await reportFromNoor('assignments',[grade,section,course,teacher]);
              const lookup=new Map();
              for(const row of report.rows){
                const [g,c,s,t]=[grade,section,course,teacher].map(p=>row[report.headings.findIndex(h=>p.test(key(h)))]);
                const id=JSON.stringify([g,c,s].map(key));
                if(!lookup.has(id))lookup.set(id,new Set());
                lookup.get(id).add(t);
              }
              for(const r of data){
                const match=lookup.get(JSON.stringify([r.grade,r.room,r.subject].map(key)));
                if(!report.partial&&!r.teacher&&match?.size===1)r.teacher=[...match][0];
              }
              draw();
            })));
          };
          draw();
        }});
      })));
    }

    const period=/^(?:اسم )?الفتره(?: الدراسيه| التقويميه)?$/, date=/^(?:اليوم والتاريخ|التاريخ|تاريخ (?:الغياب|التاخر|الحضور))$/;
    const state=/^(?:الحاله|نوع الحاله|حاله الحضور|نوع الغياب|حاله الغياب|نوع المخالفه)$/;
    function report(parent,id,title,patterns,build){
      parent.append(button(title,local(async()=>{
        const report=await reportFromNoor(id,patterns);
        const indices=patterns.map(p=>{
          const matches=report.headings.flatMap((h,i)=>p.test(key(h))?[i]:[]);
          return matches.length===1?matches[0]:-1;
        });
        if(indices.includes(-1))throw Error('تعذر تحديد أعمدة التقرير.');
        const input=report.rows.map(row=>indices.map(i=>row[i]));
        const {headers,rows,info='',payload}=build(input,report);
        const note=[report.coverage||'من كشف نور الظاهر فقط',info].filter(Boolean).join(' · ');
        show(title,headers,rows,note,report.partial?'warning':'success',false,false,true);
        if(!rows.length)results.append(element('p','لا توجد صفوف مطابقة ضمن البيانات المقروءة.'));
        if(payload&&rows.length&&!report.partial)share(id,payload,note);
      })));
    }
    report(grades,'skills','المهارات غير المرصودة',[grade,course,period,student,skill,level],(input,r)=>{
      const idx=r.headings.findIndex(h=>section.test(key(h)));
      return {headers:['الصف','الفصل','المادة','الفترة','الطالب','المهارة'],rows:input.flatMap(([g,c,p,n,s,v],i)=>
        g&&c&&n&&s&&/^(?:|لم يرصد|لم يتم الرصد|غير مرصود[ه]?)$/.test(key(v))?[[g,r.rows[i][idx]||'—',c,p,n,s]]:[])};
    });
    report(exams,'exams','كشوف لجان الاختبارات',[/^(?:اسم |رقم )?اللجنه(?: الاختباريه)?$/,student],(rows,r)=>{
      const extra=r.headings.flatMap((h,i)=>[grade,section,/رقم الجلوس|القاعه/].some(p=>p.test(key(h)))?[i]:[]);
      return {headers:['اللجنة','الطالب',...extra.map(i=>r.headings[i])],rows:rows.map((row,i)=>row.concat(extra.map(j=>r.rows[i][j]))).sort((a,b)=>a[0].localeCompare(b[0],'ar',{numeric:true}))};
    });
    report(exams,'timetable','نقل الجدول المدرسي إلى مدرستي',[day,slot,section,course,teacher],(rows,r)=>{
      const g=r.headings.findIndex(h=>grade.test(key(h)));
      if(r.partial||rows.some(row=>row.some(x=>!x)))throw Error('بيانات الجدول غير مكتملة.');
      const data=rows.map((row,i)=>[...row,r.rows[i][g]||'']);
      return {headers:['اليوم','الحصة','الفصل','المادة','المعلم','الصف'],rows:data,payload:data,info:'أتح الجدول ثم افتح إعدادات بناء الجدول في مدرستي لمطابقته قبل النقل.'};
    });
    for(const late of [false,true]){
      report(attendance,late?'late':'attendance',late?'متابعة التأخر الصباحي':'تحليل الغياب',[student,date],(input,r)=>{
        const col=p=>r.headings.findIndex(h=>p.test(key(h)));
        const type=col(state),room=col(section),year=col(grade),identity=col(/الهويه|السجل المدني|رقم الطالب/),wd=col(day);
        if(type<0&&!r.headings.some(h=>key(h)===(late?'تاريخ التاخر':'تاريخ الغياب')))throw Error('لم يتأكد نوع السجل من أعمدة نور.');
        const people=new Map(),days=new Map();
        let skipped=0,total=0;
        const datesRead=[];
        input.forEach(([name,d],i)=>{
          const row=r.rows[i];
          if(type>=0&&!(late?/^(?:متاخر|تاخر)(?: |$)/:/^(?:غائب|غياب|بعذر|بدون عذر)(?: |$)/).test(key(row[type])))return;
          if(!name||!d||!row[identity]&&(!row[room]||!row[year])){skipped++;return;}
          const k=JSON.stringify([row[identity]||name,row[year],row[room]]);
          if(!people.has(k))people.set(k,{name,grade:row[year],room:row[room],dates:new Set()});
          const dates=people.get(k).dates;
          if(dates.has(d))return;
          dates.add(d);datesRead.push(d);total++;
          const date=key(d).replaceAll('/','-').replace(/^(\d{1,2})-(\d{1,2})-(20\d\d)$/,'$3-$2-$1');
          const [y,m,t]=date.split('-').map(Number);
          const instant=new Date(Date.UTC(y,m-1,t));
          const label=row[wd]||(/^20\d\d-\d{1,2}-\d{1,2}$/.test(date)&&instant.getUTCDate()===t&&instant.getUTCMonth()===m-1?instant.toLocaleDateString('ar-SA',{weekday:'long',timeZone:'UTC'}):'يوم غير محدد');
          days.set(label,(days.get(label)||0)+1);
        });
        const ordered=datesRead.map(d=>key(d).replaceAll('/','-').replace(/^(\d{1,2})-(\d{1,2})-((?:14|20)\d\d)$/,'$3-$2-$1')).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
        const span=ordered.length?' · تواريخ السجلات '+ordered[0]+' – '+ordered.at(-1):'';
        const rows=[...people.values()].sort((a,b)=>b.dates.size-a.dates.size).map(x=>[x.name,x.grade||'—',x.room||'—',x.dates.size,[...x.dates].join('، ')]);
        return {rows,headers:['الطالب','الصف','الفصل','التكرار','التواريخ'],payload:{total,skipped},info:'أيام الطلاب '+total+' · '+[...days].sort((a,b)=>b[1]-a[1]).map(([d,n])=>d+' '+n).join('، ')+' · سجلات غير متحققة '+skipped+span};
      });
    }
  }
  return {install,readRecord,analyze,documentBytes,word};
})();
