globalThis.ExamEngine=(()=>{
  const norm=s=>String(s??'').normalize('NFKD').replace(/[\p{M}\sـ\u200e\u200f()]/gu,'').replace(/ى/g,'ي').replace(/[٠-٩]/g,n=>'٠١٢٣٤٥٦٧٨٩'.indexOf(n));
  function short(s){
    const text=s.replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim();
    const tail=text.split(/مقررات العام الدراسي\s*[-–—]\s*/).at(-1);
    return tail!==text?tail:text.split(/\s+[-–—]\s+/).at(-1).trim();
  }
  function orderedRooms(rooms){
    const rank=r=>{
      if(r.name==='بلا فصل')return -1;
      const label=norm(short(r.name)).replace(/^(الصف|السنة)/,'').replace(/^ال/,'');
      const i=['اول','ثاني','ثالث','رابع','خامس','سادس'].findIndex(g=>label.startsWith(g));
      return i<0?6:i;
    };
    return [...rooms].sort((a,b)=>rank(a)-rank(b)||short(a.name).localeCompare(short(b.name),'ar',{numeric:true}));
  }
  const need=(b,msg)=>{if(!b)throw Error(msg)};
  const stages=['ابتدائي','متوسط','ثانوي'];
  const grades=[['الثالث','الرابع','الخامس','السادس'],['الأول','الثاني','الثالث'],['الأول','الثاني','الثالث']];
  const roles=['مدير المدرسة','وكيل الشؤون التعليمية','وكيل شؤون الطلاب','وكيل الشؤون المدرسية','الموجه الطلابي','رائد النشاط','عضو التحصيل الأول','عضو التحصيل الثاني','عضو التحصيل الثالث','عضو التحكم والضبط ١','عضو التحكم والضبط ٢','عضو الإشراف ١','عضو الإشراف ٢','عضو الإشراف ٣','عضو التصحيح ١','عضو التصحيح ٢','عضو الرصد','رصدَه','أملاه','راجعه','رئيس لجنة التصحيح والمراجعة حسب التخصص','عضو التخصص ١','عضو التخصص ٢','عضو التخصص ٣'];
  roles.push('عضو فتح المظاريف الأول','عضو فتح المظاريف الثاني');
  // Keep the original field for plans saved before multiple counselors were supported.
  function counselors(p){
    const extra=p.extraCounselors??[];
    need(Array.isArray(extra)&&extra.every(name=>typeof name==='string'),'راجع بيانات الموجهين الطلابيين.');
    const names=[p.roles[4]??'',...extra].map(name=>name.trim());
    const filled=names.filter(Boolean);
    need(new Set(filled.map(norm)).size===filled.length,'تكرّر اسم موجه طلابي. احذف الاسم المكرر أو عدّله.');
    const choice=p.counselorIndex??0;
    if(choice==='all')return filled.join('، ');
    if(filled.length<=1)return filled[0]||'';
    need(Number.isInteger(choice)&&names[choice],'اختر الموجه المقرر في نموذج لجنة التحصيل.');
    return names[choice];
  }
  const dateOf=s=>new Date(s+'T12:00:00Z');
  const weekday=s=>dateOf(s).getUTCDay();
  const week=s=>new Date(+dateOf(s)-86400000*weekday(s)).toISOString().slice(0,10);
  const days=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس'];
  function rollCalls(p,groups,runs){
    // Read dates and subjects from the plan. Only use a matching duty for observer names.
    const calls=[],duties=new Map(runs.map(r=>[r.date+':'+r.j,r]));
    for(const day of p.dates)for(const [j,period] of day.periods.entries()){
      const duty=duties.get(day.date+':'+j);
      const r={...period,date:day.date,j,jobs:duty?.jobs||[]};
      for(const [grade,title] of Object.entries(period.subjects)){
        const subject=title?.trim();
        if(!subject)continue;
        for(const g of groups){
          if(!g.members.some(s=>s.grade===grade))continue;
          const id=JSON.stringify([g.n,grade,r.date,r.j,norm(subject)]);
          const custom=p.rollDates?.[id];
          const date=typeof custom==='string'&&/^\d{4}-\d\d-\d\d$/.test(custom)&&weekday(custom)<5&&dateOf(custom).toISOString().startsWith(custom)?custom:r.date;
          calls.push({id,g,grade,subject,run:r,date});
        }
      }
    }
    return calls.sort((a,b)=>a.g.n-b.g.n||a.date.localeCompare(b.date)||a.run.j-b.run.j);
  }
  function checkCalls(calls){
    const used=new Set();
    for(const c of calls){
      const key=JSON.stringify([c.g.n,c.grade,c.date,c.run.j]);
      need(!used.has(key),'تعارض تاريخ كشف المناداة مع اختبار آخر للصف نفسه في اللجنة '+c.g.n+' والفترة '+(c.run.j+1)+'، راجع تواريخ المناداة.');
      used.add(key);
    }
    return calls;
  }
  function dates(start,n){
    const a=[],d=dateOf(start);
    need(Number.isFinite(+d)&&Number.isInteger(n)&&n>=1&&n<=40,'حدّد تاريخ البداية وعدد الأيام من ١ إلى ٤٠.');
    while(a.length<n){if(d.getUTCDay()<5)a.push(d.toISOString().slice(0,10));d.setUTCDate(d.getUTCDate()+1)}
    return a;
  }
  function grade(room,stage,allGrades=false){
    const t=norm(short(room)),full=norm(room);
    const st=[/ابتداي|ب\d/,/متوسط|م\d/,/ثانوي|ث\d/].findIndex(r=>r.test(full));
    if(st>=0&&st!==stage)return '';
    const label=t.replace(/^(الصف|السنة)/,'').replace(/^ال/,'');
    const choices=allGrades&&stage===0?['الأول','الثاني',...grades[0]]:grades[stage];
    return choices.find(g=>label.startsWith(norm(g).replace(/^ال/,''))||full.includes('الصف'+norm(g)))||'';
  }
  // Form 17 is based on the school timetable, including non-exam subjects
  // and teachers exempted from invigilation. Parallel sections share a row.
  function courseDeclarations(p){
    const result=[];
    for(const teacher of p.teachers){
      if(teacher.manual)continue;
      const rows=new Map();
      for(const {r,subject} of teacher.links){
        const room=p.rooms[r];
        if(!room||!subject?.trim()||/^(?:حصة|حصه)?(?:ال)?نشاط(?:(?:ال)?(?:مدرسي|طلابي))?$/u.test(norm(subject)))continue;
        const source=room.full||room.name;
        const stage=room.grade||grade(source,p.stage,true)?p.stage:
          stages.findIndex((_,s)=>grade(source,s,true));
        const level=room.grade||(stage<0?short(source):grade(source,stage,true));
        const name=stage>=0&&stage!==p.stage?level+' '+stages[stage]:level;
        const track=room.track||'';
        const key=[subject,name,track].map(norm).join('|');
        if(!rows.has(key))rows.set(key,{subject,grade:name,track});
      }
      if(rows.size)result.push({id:teacher.id,name:teacher.name,rows:[...rows.values()]});
    }
    return result;
  }
  function selected(p){return p.students.filter(s=>p.rooms[s.r]?.grade)}
  const levels=p=>(grades[p.stage]||[]).filter(g=>p.students.some(s=>p.rooms[s.r].grade===g));
  const available=p=>p.teachers.filter(t=>!t.exempt);
  function regular(p){
    const rooms=p.rooms.filter(r=>r.grade&&p.students.some(s=>s.r===r.id));
    return p.mix?Array.from({length:p.count},()=>[]):rooms.map(r=>[r.id]);
  }
  function committeeOrder(p,base){
    const indices=base.map((_,i)=>i);
    if(p.mix||!Array.isArray(p.roomOrder))return indices;
    const byRoom=new Map(base.map(([id],i)=>[id,i]));
    return [...new Set([...p.roomOrder.filter(id=>byRoom.has(id)).map(id=>byRoom.get(id)),...indices])];
  }
  function renumber(p,roomOrder){
    const base=regular(p),before=committeeOrder(p,base),next={...p,roomOrder};
    const after=committeeOrder(next,base);
    next.assignmentOrder=p.assignmentOrder??before.map(i=>base[i][0]);
    const numbers=before.map(i=>after.indexOf(i)+1);
    for(const key of ['rollDates','previousRollDates']){
      if(!p[key])continue;
      next[key]=Object.fromEntries(Object.entries(p[key]).map(([id,date])=>{
        let parts;
        try{parts=JSON.parse(id)}catch{return [id,date]}
        if(!Array.isArray(parts)||!numbers[parts[0]-1])return [id,date];
        parts[0]=numbers[parts[0]-1];
        return [JSON.stringify(parts),date];
      }));
    }
    return next;
  }
  function group(p){
    const list=selected(p),base=regular(p),special=p.special.map(()=>[]);
    need(list.length&&base.length,'اختر فصولًا تحتوي على طلاب.');
    need(new Set(list.map(s=>s.id)).size===list.length,'تكرّر معرّف طالب في القوائم.');
    const out=base.map(()=>[]),normal=[];
    for(const s of list){
      if(s.special!=null){need(special[s.special],'راجع اللجان الخاصة.');special[s.special].push(s)}
      else normal.push(s);
    }
    if(p.mix){
      need(Number.isInteger(p.capacity)&&p.capacity>0&&normal.length<=p.count*p.capacity,'سعة اللجان لا تكفي لعدد الطلاب بعد استبعاد اللجان الخاصة.');
      need(normal.length>=p.count,'عدد اللجان العادية يتجاوز عدد طلابها.');
      normal.sort((a,b)=>a.r-b.r||a.name.localeCompare(b.name,'ar')).forEach((s,i)=>out[i%out.length].push(s));
    }else normal.forEach(s=>out[base.findIndex(ids=>ids.includes(s.r))].push(s));
    let seat=p.first;
    const order=committeeOrder(p,base);
    const assigned=p.assignmentOrder?committeeOrder({...p,roomOrder:p.assignmentOrder},base):order;
    const groups=[...assigned.map(i=>out[i]),...special].map((members,i)=>{
      const specialRoom=i>=out.length,j=i-out.length,r=assigned[i];
      return {n:specialRoom?i+1:order.indexOf(r)+1,assignment:i,special:specialRoom,
        key:specialRoom?'special:'+j:p.mix?'mixed:'+r:'room:'+base[r][0],
        name:specialRoom?p.specialNames?.[j]||'':'',
        place:specialRoom?p.special[j]:p.places[r]||(!p.mix?short(p.rooms[base[r][0]].name):''),
        members:members.map(s=>({...s,seat:seat++,grade:p.rooms[s.r].grade,track:p.rooms[s.r].track||''}))};
    }).sort((a,b)=>a.n-b.n);
    // Apply moves after assigning seats so unrelated students keep their numbers.
    const targets=new Map(groups.map(g=>[g.key,g]));
    const members=groups.flatMap(g=>g.members.map(s=>[s,targets.get(s.transfer)||g]));
    if(Array.isArray(p.seatOrder)){
      const byId=new Map(members.map(([s])=>[s.id,s]));
      let number=p.first;
      for(const id of p.seatOrder){
        const student=byId.get(id);
        if(!student)continue;
        student.seat=number++;
        byId.delete(id);
      }
      for(const student of byId.values())student.seat=number++;
    }
    for(const g of groups)g.members=[];
    for(const [s,g] of members)g.members.push(s);
    for(const g of groups){
      g.members.sort((a,b)=>a.seat-b.seat);
      need(!p.mix||g.special||g.members.length<=p.capacity,'اللجنة '+g.n+' مكتملة العدد. اختر لجنة أخرى.');
    }
    return groups;
  }
  const courseKey=s=>String(s??'').split(/\s+/).map(v=>norm(v).replace(/^ال(?=.{3})/u,'')).join('');
  const taughtGrade=(p,link)=>{
    const r=p.rooms[link.r];
    return r?.grade||grade(r?.full||r?.name||'',p.stage);
  };
  const split=s=>String(s||'').split(/[،,;\n]/).map(courseKey).filter(Boolean);
  // Exemption from invigilation does not remove a teacher from their subject team.
  function stageCourses(p,t){
    const subjects=t.links.filter(link=>{
      const room=p.rooms[link.r];
      return room.grade||grade(room.full||room.name,p.stage);
    }).map(link=>link.subject);
    return [...new Set(subjects)].join('، ');
  }
  function grading(p){
    const exams=new Map(),gs=levels(p);
    const key=(g,subject)=>g+'|'+courseKey(subject);
    for(const d of p.dates)for(const period of d.periods)for(const g of gs){
      const subject=period.subjects[g]?.trim();
      if(!subject)continue;
      const id=key(g,subject);
      if(!exams.has(id))exams.set(id,{grade:g,subject,teachers:[]});
    }
    const reviews=new Map();
    for(const t of p.teachers){
      if(t.manual)continue;
      reviews.set(t,0);
      // Stage-wide course edits cannot establish a teaching assignment in a grade.
      const seen=new Set();
      for(const link of t.links){
        const g=taughtGrade(p,link);
        if(!g||!link.subject)continue;
        const id=key(g,link.subject);
        if(!exams.has(id)||seen.has(id))continue;
        exams.get(id).teachers.push(t);
        seen.add(id);
      }
    }
    return [...exams.values()].map(({grade,subject,teachers})=>{
      const known=teachers.every(t=>Number.isInteger(t.weeklyLoad)&&t.weeklyLoad>=0);
      const reviewer=known&&teachers.length>1
        ?teachers.reduce((a,b)=>b.weeklyLoad<a.weeklyLoad||
          (b.weeklyLoad===a.weeklyLoad&&reviews.get(b)<reviews.get(a))?b:a):null;
      if(reviewer)reviews.set(reviewer,reviews.get(reviewer)+1);
      const reason=!teachers.length?'لم يظهر معلم يدرّس هذه المادة لهذا الصف'
        :teachers.length===1?'معلم واحد للمادة في هذا الصف. يلزم مراجع آخر من الصف نفسه'
        :!known?'أكمل النصاب الأسبوعي لاختيار المراجع':'';
      const loads=teachers.map(t=>{
        const links=t.links.filter(a=>taughtGrade(p,a)===grade&&courseKey(a.subject)===courseKey(subject));
        return links.every(a=>a.slots?.length)?new Set(links.flatMap(a=>a.slots)).size:null;
      });
      const complete=loads.every(v=>v!==null);
      const chair=teachers.length===1?teachers[0]:complete?teachers[loads.indexOf(Math.max(...loads))]:null;
      return {grade,subject,teachers,chair,chairLoad:chair&&complete?loads[teachers.indexOf(chair)]:null,reviewer,graders:teachers.filter(t=>t!==reviewer),reason};
    });
  }
  function restoreLoads(p,db){
    let count=0;
    for(const teacher of p.teachers){
      if(teacher.manual)continue;
      const matches=t=>norm(t.name)===norm(teacher.name);
      const current=db.teachers.filter(matches);
      if(current.length!==1||p.teachers.filter(matches).length!==1)continue;
      const classroom=(rooms,i)=>norm(short(rooms[i].name));
      for(const link of teacher.links){
        if(link.slots?.length)continue;
        const found=current[0].links.filter(a=>norm(a.subject)===norm(link.subject)&&
          classroom(db.rooms,a.r)===classroom(p.rooms,link.r));
        if(found.length===1&&found[0].slots?.length){link.slots=found[0].slots;count++}
      }
      // Older saved plans can lack an entire teacher / subject / classroom link.
      for(const link of current[0].links){
        if(!link.slots?.length)continue;
        const rooms=p.rooms.flatMap((r,i)=>classroom(p.rooms,i)===classroom(db.rooms,link.r)?[i]:[]);
        if(rooms.length!==1||teacher.links.some(a=>a.r===rooms[0]&&courseKey(a.subject)===courseKey(link.subject)))continue;
        teacher.links.push({r:rooms[0],subject:link.subject,slots:[...link.slots]});
        count++;
      }
      if(!teacher.edited)teacher.courses=stageCourses(p,teacher);
      if(teacher.weeklyLoad==null&&current[0].weeklyLoad!=null){teacher.weeklyLoad=current[0].weeklyLoad;count++}
    }
    return count;
  }
  function questionAssignments(p){
    const papers=new Map(),gs=levels(p);
    const key=(grade,subject)=>grade+'|'+courseKey(subject);
    for(const day of p.dates)for(const period of day.periods)for(const grade of gs){
      const subject=period.subjects[grade]?.trim();
      if(subject&&!papers.has(key(grade,subject)))papers.set(key(grade,subject),{subject,grade,assigned:[]});
    }
    const unresolved=[],candidates=[];
    for(const t of p.teachers){
      if(t.manual)continue;
      const counts=new Map();
      for(const link of t.links){
        const paper=papers.get(key(taughtGrade(p,link),link.subject));
        if(!paper)continue;
        if(!counts.has(paper))counts.set(paper,{paper,slots:new Set(),unknown:false});
        const entry=counts.get(paper);
        if(!Array.isArray(link.slots)||!link.slots.length)entry.unknown=true;
        else for(const slot of link.slots)entry.slots.add(slot);
      }
      const list=[...counts.values()];
      if(!list.length)continue;
      if(list.length>1&&list.some(a=>a.unknown)){unresolved.push(t.name);continue}
      const max=Math.max(...list.map(a=>a.slots.size));
      candidates.push({t,load:max||null,options:list.filter(a=>a.slots.size===max).map(a=>a.paper)});
    }
    // Only break ties among the teacher's highest-load exams.
    candidates.sort((a,b)=>a.options.length-b.options.length||a.t.id-b.t.id);
    const tasks=candidates.map(({t,load,options})=>{
      const paper=options.reduce((a,b)=>b.assigned.length<a.assigned.length?b:a);
      const task={id:t.id,name:t.name,subject:paper.subject,grade:paper.grade,load};
      paper.assigned.push(task);
      return task;
    });
    return {tasks,unresolved,uncovered:[...papers.values()].filter(a=>!a.assigned.length)};
  }
  // Exchange assignments across periods. A path may pass through other teachers
  // whose totals stay unchanged, so blocked days need not prevent equalisation.
  function balance(slots,staff,score,step){
    for(;;){
      const order=[...staff].sort((a,b)=>score(b)-score(a)||a.id-b.id);
      const visited=new Set();
      let moved=false;
      for(const first of order){
        if(visited.has(first))continue;
        if(score(first)-score(order.at(-1))<=step)break;
        const path=new Map(),queue=[first];
        visited.add(first);
        let last=first;
        for(const from of queue){
          for(const slot of slots){
            if(!slot.picked.has(from))continue;
            for(const to of slot.pool){
              if(visited.has(to)||slot.picked.has(to)||!slot.canSwap(from,to))continue;
              visited.add(to);queue.push(to);path.set(to,{from,slot});
              if(score(to)<score(last))last=to;
            }
          }
          if(score(first)-score(last)>step)break;
        }
        if(score(first)-score(last)<=step)continue;
        while(last!==first){
          const {from,slot}=path.get(last);
          slot.picked.delete(from);slot.picked.add(last);
          slot.adjust(from,-1);slot.adjust(last,1);
          last=from;
        }
        moved=true;break;
      }
      if(!moved)return;
    }
  }
  function duty(p,groups){
    if(p.assignmentOrder)groups=[...groups].sort((a,b)=>a.assignment-b.assignment);
    const staff=available(p),gs=levels(p),slots=[];
    const total=new Map(staff.map(t=>[t,0]));
    for(const day of p.dates){
      const tested=new Set(day.periods.flatMap(a=>gs.map(g=>courseKey(a.subjects[g]))).filter(Boolean));
      const free=staff.filter(t=>!t.off.includes(day.date));
      const limited=new Set(free.filter(t=>p.match&&split(t.edited||t.manual||!t.links.length?t.courses:stageCourses(p,t)).some(s=>tested.has(s))));
      const pool=free.filter(t=>!limited.has(t));
      const eligible=p.allowReserve?free:pool;
      const usedToday=new Set();
      day.periods.forEach((a,j)=>{
        const subjects=gs.filter(g=>a.subjects[g]?.trim());
        if(!subjects.length)return;
        const jobs=[];
        for(const group of groups){
          const active=subjects.filter(g=>group.members.some(s=>s.grade===g));
          if(active.length)jobs.push({n:group.n,place:group.place,grades:active,subject:[...new Set(active.map(g=>a.subjects[g].trim()))].join('، '),names:[],staffIds:[]});
        }
        const ordered=[...pool].sort((x,y)=>total.get(x)-total.get(y)||Number(usedToday.has(x))-Number(usedToday.has(y))||x.id-y.id);
        const picked=new Set(ordered.slice(0,jobs.length*p.perRoom));
        const adjust=(t,delta)=>total.set(t,total.get(t)+delta);
        for(const t of picked){usedToday.add(t);adjust(t,1)}
        const run={date:day.date,j,start:a.start,end:a.end,subjects:Object.fromEntries(subjects.map(g=>[g,a.subjects[g].trim()])),jobs,reserve:[],reserveIds:[]};
        slots.push({run,pool,eligible,picked,canSwap:()=>true,adjust});
      });
    }
    balance(slots,staff,t=>total.get(t),1);
    // Reserve is the complement of the final, balanced assignments in this period.
    return slots.map(({run,picked,eligible,pool})=>{
      run.key=JSON.stringify([run.date,run.j]);
      run.eligibleIds=pool.map(t=>t.id);
      const changes=p.dutySwaps?.[run.key];
      if(Array.isArray(changes)){
        const byId=new Map(pool.map(t=>[t.id,t]));
        const order=[...picked];
        for(const pair of changes){
          if(!Array.isArray(pair))continue;
          const [a,b]=pair.map(id=>byId.get(id));
          if(!a||!b)continue;
          const i=order.indexOf(a),j=order.indexOf(b);
          if(i>=0)order[i]=b;
          if(j>=0)order[j]=a;
        }
        picked=new Set(order);
      }
      const active=[...picked];
      const reserve=eligible.filter(t=>!picked.has(t));
      let cursor=0;
      for(let i=0;i<p.perRoom;i++)for(const job of run.jobs){
        const t=active[cursor++];job.names.push(t?.name||'');if(t)job.staffIds.push(t.id);
      }
      run.jobs.sort((a,b)=>a.n-b.n);
      for(const t of reserve){run.reserve.push(t.name);run.reserveIds.push(t.id)}
      return run;
    });
  }
  function dutyTotals(p,runs){
    const byId=new Map(available(p).map(t=>[t.id,{name:t.name,main:0,reserve:0,total:0}]));
    function count(id,role){const row=byId.get(id);row[role]++;row.total++}
    for(const run of runs){
      for(const job of run.jobs)for(const id of job.staffIds)count(id,'main');
      for(const id of run.reserveIds)count(id,'reserve');
    }
    return [...byId.values()].sort((a,b)=>b.total-a.total||b.main-a.main||a.name.localeCompare(b.name,'ar'));
  }
  async function examStudents(records,classes,data,signal){
    const counts=new Map();
    const cards=records.map(s=>{
      const name=norm(s.name);
      counts.set(name,(counts.get(name)||0)+1);
      return {...s,studentIds:(s.studentIds||[]).filter(Boolean)};
    });
    const pending=cards.filter(s=>counts.get(norm(s.name))>1||!s.classroom);
    const entries=pending.length&&data.examEvidence?await data.examEvidence(pending,classes,signal):[];
    // A shared platform alias must never collapse two different identities.
    const owners=new Map();
    for(const row of [...cards,...entries])if(row.key)for(const id of row.studentIds){
      if(!owners.has(id))owners.set(id,new Set());
      owners.get(id).add(row.key);
    }
    const tokens=s=>[...(s.key?['identity:'+s.key]:[]),...s.studentIds.filter(id=>!(owners.get(id)?.size>1)).map(id=>'student:'+id)];
    const byId=new Map();
    for(const row of entries)for(const token of tokens(row)){
      if(!byId.has(token))byId.set(token,[]);
      byId.get(token).push(row);
    }
    // A name is only a reason to verify. It never connects two records.
    const groups=new Set(),links=new Map();
    for(const card of cards){
      const matches=new Set(tokens(card).flatMap(t=>byId.get(t)||[]));
      for(const row of matches){
        if((row.key&&card.key&&row.key!==card.key)||(row.name&&norm(row.name)!==norm(card.name))){
          card.conflict=true;
          continue;
        }
        card.key||=row.key;
      }
      const ids=tokens(card);
      if(!ids.length&&card.url?.href)ids.push('link:'+card.url.href);
      const found=new Set(ids.map(t=>links.get(t)).filter(Boolean));
      const group=found.values().next().value||{cards:[],ids:new Set()};
      for(const other of found)if(other!==group){
        group.cards.push(...other.cards);
        for(const id of other.ids)group.ids.add(id);
        groups.delete(other);
      }
      group.cards.push(card);
      groups.add(group);
      for(const id of ids)group.ids.add(id);
      for(const id of group.ids)links.set(id,group);
    }
    const pupils=[];
    for(const group of groups){
      const {cards,ids}=group,rooms=new Map();
      const add=value=>{if(value)rooms.set(norm(short(value)),value)};
      for(const card of cards){
        add(card.classroom);
        add(card.profileRoom);
        if(card.listedClass===false&&!card.classroom)add('بلا فصل');
      }
      for(const id of ids)for(const row of byId.get(id)||[])add(row.classroom);
      const name=cards[0].name;
      const conflict=rooms.size>1||new Set(cards.map(s=>s.key).filter(Boolean)).size>1||
        cards.some(s=>s.conflict||norm(s.name)!==norm(name));
      const classroom=conflict?'':rooms.values().next().value;
      const issue=conflict?'تعارضت بيانات الطالب':!classroom?'تعذّر التحقق من الفصل':classroom==='بلا فصل'?'بلا فصل':'';
      pupils.push({name,classroom:classroom||'بلا فصل',issue});
    }
    return pupils;
  }
  async function collect(school,data,scope,signal,update){
    const [roster,pupils,classes]=await Promise.all([school.loadTeachers(signal,{temporary:true,refresh:true}),data.listLoginStudents(signal,scope,{temporary:true,includeReportIds:true}),data.listPlanClasses(signal)]);
    need(roster.teachers.length&&pupils.records.length,'تعذر جلب الطلاب أو المعلمين. تحقق من صلاحية الحساب.');
    const rooms=[],students=[];
    function room(name){
      const label=short(name);
      let r=rooms.find(r=>norm(r.name)===norm(label));
      if(!r){r={id:rooms.length,name:label,grade:'',track:''};rooms.push(r)}
      if(label!==name)r.full=name;
      return r.id;
    }
    const resolved=await examStudents(pupils.records,classes.records,data,signal);
    for(const s of resolved){
      const student={id:students.length,name:s.name,r:room(s.classroom)};
      if(s.issue)Object.assign(student,{unplaced:true,issue:s.issue});
      students.push(student);
    }
    const unverified=students.some(s=>s.issue&&s.issue!=='بلا فصل');
    for(const c of classes.records){
      if(!c.name)continue;
      room(c.name);
    }
    const teachers=roster.teachers.map((t,id)=>({id,name:t.name,off:[],courses:'',links:[]}));
    let done=0;
    const grids=await data.listSubjectClasses(signal,classes.records,()=>update(++done,classes.records.length));
    const subjects=new Set(),loadIssues=[],periods=teachers.map(()=>new Set());
    const issue=(name,place,reason)=>loadIssues.push([name||'غير محدد',place,reason]);
    if(roster.incomplete)issue('','قائمة المعلمين','تعذر جلب بعض المعلمين');
    if(classes.incomplete)issue('','قائمة الفصول','تعذر جلب بعض الفصول');
    const read=new Set(grids.map(g=>norm(short(g.name))));
    for(const c of classes.records)if(c.name&&!read.has(norm(short(c.name))))issue('',short(c.name),'لم يُقرأ جدول الفصل');
    for(const grid of grids){
      const label=short(grid.name);
      const absent=days.filter((_,i)=>!grid.daysRead.has(i));
      if(absent.length)issue('',label,'لم تُقرأ أيام '+absent.join('، '));
      const matches=rooms.filter(r=>norm(short(r.name))===norm(short(grid.name)));
      if(matches.length===1)matches[0].full=grid.name;
      for(const [slot,{subject,teacher}] of grid.slots){
        if(!subject&&!teacher)continue;
        if(subject)subjects.add(subject);
        let found=teachers.filter(t=>norm(t.name)===norm(teacher));
        // Match shortened platform names only when the remaining name is unique.
        const tokens=v=>String(v||'').split(/\s+/).map(norm).filter(t=>t&&!['بن','ابن','بنت'].includes(t));
        const parts=tokens(teacher);
        if(!found.length&&parts.length>=3)found=teachers.filter(t=>{
          const full=tokens(t.name);
          if(parts[0]!==full[0]||parts.at(-1)!==full.at(-1))return false;
          let k=0;
          for(const name of full)if(parts[k]===name)k++;
          return k===parts.length;
        });
        const brief=v=>norm(v?.trim().split(/\s+/).filter((_,i,a)=>i===0||i===a.length-1).join(' '));
        if(!found.length&&parts.length===2)found=teachers.filter(t=>brief(t.name)===brief(teacher));
        if(found.length===1)periods[found[0].id].add(slot);
        if(!subject||found.length!==1||matches.length!==1){
          const [day,h]=slot.split(':').map(Number);
          issue(teacher,[label,days[day],'الحصة '+(h+1),subject].filter(Boolean).join(' · '),
            !subject?'المادة غير معروفة':matches.length!==1?'الفصل غير مؤكد':!teacher?'اسم المعلم غير متاح':found.length?'تطابق مع أكثر من معلم':'لم يطابق اسمًا في قائمة المعلمين');
          continue;
        }
        const t=found[0],r=matches[0].id;
        let link=t.links.find(k=>k.r===r&&k.subject===subject);
        if(!link){link={r,subject,slots:[]};t.links.push(link)}
        if(!link.slots.includes(slot))link.slots.push(slot);
      }
    }
    for(const t of teachers)t.weeklyLoad=periods[t.id].size||null;
    return {school:roster.schoolName||school.currentSchoolName(scope)||'',rooms,students,teachers,subjects:[...subjects],
      partial:!!(unverified||roster.incomplete||pupils.incomplete||classes.incomplete),
      loadIssues,missing:!!loadIssues.length||!grids.length};
  }
  return {courseKey,rollCalls,checkCalls,collect,short,orderedRooms,group,duty,dutyTotals,grading,questionAssignments,courseDeclarations,restoreLoads,stageCourses,dates,week,weekday,days,levels,selected,available,regular,committeeOrder,renumber,grades,roles,counselors,grade,stages,norm,need};
})();
