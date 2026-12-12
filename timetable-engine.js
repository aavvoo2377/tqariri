globalThis.TaqareeriTimetableEngine = (() => {
  const key = value => String(value ?? '').normalize('NFKC').replace(/[أإآ]/g, 'ا').replace(/[\p{M}ـ]/gu, '').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
  const short = value => String(value ?? '').split(/\s+[-–—]\s+/).at(-1).trim();
  const slotKey = (day, slot) => `${day}:${slot}`;
  const available = (teacher, day) => !(teacher?.offDays ?? []).includes(day);
  const availableAt = (teacher,day,slot) => available(teacher,day)&&!(teacher?.blockedSlots??[]).includes(`${day}:${slot}`);
  const dayCapacity = (state,teacher,day) => Array.from({length:state.periods},(_,slot)=>slot).filter(slot=>availableAt(teacher,day,slot)).length;
  const teachingDays = (state,teacher) => state.days.map((_,day)=>day).filter(day=>dayCapacity(state,teacher,day)>0);
  const teacherCapacity = (state,teacher) => state.days.reduce((sum,_,day)=>sum+Math.min(5,dayCapacity(state,teacher,day)),0);
  const earlyDays = (state,teacher,load) => teachingDays(state,teacher).filter(day=>Array.from({length:Math.min(4,state.periods)},(_,slot)=>slot).some(slot=>availableAt(teacher,day,slot))&&load<=teacherCapacity(state,teacher)-Math.min(5,dayCapacity(state,teacher,day))+Math.min(4,Array.from({length:Math.min(4,state.periods)},(_,slot)=>slot).filter(slot=>availableAt(teacher,day,slot)).length));
  function hasGolden(lessons,teacherId){const days=new Map();for(const l of lessons)if(l.teacherId===teacherId)days.set(l.day,Math.max(days.get(l.day)??-1,l.slot));return[...days.values()].some(last=>last<=3);}
  function goldenProblems(state,lessons=state.lessons){return state.teachers.filter(t=>lessons.some(l=>l.teacherId===t.id&&l.kind!=='duty')&&!hasGolden(lessons,t.id)).map(t=>({teacherId:t.id,name:t.name,reason:'لا يوجد يوم حضور تنتهي فيه الحصص عند الرابعة أو قبلها'}));}
  function requireGolden(state,lessons){const missing=goldenProblems(state,lessons);if(missing.length)throw Error(`لم يُعتمد الجدول لأن شرط اليوم الذهبي لم يتحقق للمعلمين: ${missing.map(t=>t.name).join('، ')}. لم تتغير المسودة.`);return lessons;}
  const isActivity = value => /^(?:نشاط|النشاط|نشاط طلابي|النشاط الطلابي|حصة نشاط|حصة النشاط)$/.test(key(value).replace(/[()（）]/g,'').trim());
  function importActivities(state,grids,calendarRows=[]) {
    const nameKey=value=>key(value).replace(/[\u061c\u200e\u200f]/g,'').replace(/ة/g,'ه').replace(/(^|\s)عبد\s+(?=ال)/g,'$1عبد');
    function add(teacher,room,lesson){
      let course=state.courses.find(c=>c.teacherId===teacher.id&&c.roomId===room.id&&isActivity(c.subject));
      if(!course){course={id:`activity:${teacher.id}:${room.id}`,teacherId:teacher.id,roomId:room.id,subject:'نشاط',subjectId:String(lesson.subjectId||''),count:1,enabled:true,source:'platform-schedule'};state.courses.push(course);}
      course.count=1;
    }
    for(const grid of grids){
      const rooms=state.rooms.filter(room=>room.platformId&&grid.classroomId?String(room.platformId)===String(grid.classroomId):nameKey(room.fullName||room.name)===nameKey(grid.name));
      if(rooms.length!==1)continue;
      for(const lesson of grid.slots.values())if(isActivity(lesson.subject)&&lesson.teacher){
        const teachers=state.teachers.filter(t=>nameKey(t.name)===nameKey(lesson.teacher));
        if(teachers.length===1)add(teachers[0],rooms[0],lesson);
      }
    }
    for(const row of calendarRows){
      const teacher=state.teachers.find(t=>t.id===row.teacherId);if(!teacher)continue;
      for(const day of row.days??[])if(day&&!day.error)for(const lesson of day.periods??[])if(lesson&&isActivity(lesson.subject)){
        const rooms=state.rooms.filter(room=>room.platformId&&lesson.classroomId?String(room.platformId)===String(lesson.classroomId):nameKey(room.name)===nameKey(short(lesson.classroom)));
        if(rooms.length===1)add(teacher,rooms[0],lesson);
      }
    }
    // An activity assignment explicitly returned by the platform also has the
    // requested one-period weekly requirement, even before its week is scheduled.
    for(const course of state.courses)if(isActivity(course.subject))course.count=1;
    return state.courses.filter(c=>isActivity(c.subject)).length;
  }
  function readiness(state) {
    const problems=[];
    for(const course of state.courses.filter(c=>c.enabled)){
      const teacher=state.teachers.find(t=>t.id===course.teacherId),room=state.rooms.find(r=>r.id===course.roomId);
      const reason=!teacher?'تعذّر تحديد المعلم لهذا الإسناد':!room?'تعذّر تحديد الفصل لهذا الإسناد':!Number.isInteger(course.count)||course.count<0?'عدد الحصص غير صالح':course.count===0?'عدد حصص الأسبوع غير محدد؛ لم يتوفر عدد مؤكد من المنصة ولم يُدخل يدويًا':'';
      if(reason)problems.push({teacherId:course.teacherId,roomId:course.roomId,courseId:course.id,teacher:teacher?.name||'غير محدد',room:room?.name||'غير محدد',subject:course.subject,count:course.count,reason});
    }
    for(const [type,items] of [['teacher',state.teachers],['room',state.rooms]])for(const item of items){
      const courses=state.courses.filter(c=>c.enabled&&(type==='teacher'?c.teacherId:c.roomId)===item.id);
      const count=courses.reduce((total,c)=>total+(Number.isInteger(c.count)&&c.count>0?c.count:0),0);
      const capacity=type==='teacher'?teacherCapacity(state,item):state.periods*state.days.length;
      if(count>capacity)problems.push({teacherId:type==='teacher'?item.id:'',roomId:type==='room'?item.id:'',teacher:type==='teacher'?item.name:'عدة معلمين',room:type==='room'?item.name:'عدة فصول',subject:courses.map(c=>`${c.subject} — ${state.rooms.find(r=>r.id===c.roomId)?.name||'غير محدد'} (${c.count})`).join('\n'),count,reason:`إجمالي الحصص ${count} يتجاوز المتاح ${capacity}${type==='teacher'?' بعد أيام التفريغ':''} بمقدار ${count-capacity} حصة`});
      if(type==='teacher'&&count>0&&count<=capacity&&!earlyDays(state,item,count).length){const days=teachingDays(state,item),earlyCapacity=days.map(day=>Array.from({length:Math.min(4,state.periods)},(_,slot)=>slot).filter(slot=>availableAt(item,day,slot)).length),maximum=days.reduce((best,day,i)=>earlyCapacity[i]?Math.max(best,capacity-Math.min(5,dayCapacity(state,item,day))+earlyCapacity[i]):best,0);problems.push({teacherId:item.id,teacher:item.name,room:'أيام الحضور',subject:courses.map(c=>c.subject).join('، '),count,reason:maximum?`شرط اليوم الذهبي إلزامي؛ النصاب ${count} يتجاوز ${maximum} حصة الممكنة مع يوم ينتهي عند الرابعة أو قبلها. راجع النصاب أو قيود الحضور.`:'شرط اليوم الذهبي إلزامي؛ جميع الخانات حتى الرابعة ممنوعة في أيام الحضور.'});}
    }
    return problems;
  }
  function weeklyCounts(state, grids, calendarRows = [], allowUnlabelled = false) {
    const normalized = value => key(value).replace(/[\u061c\u200e\u200f]/g,'').replace(/ة/g,'ه').replace(/(^|\s)عبد\s+(?=ال)/g,'$1عبد');
    const sameSubject = (lesson,course) => lesson.subjectId && course.subjectId
      ? String(lesson.subjectId) === String(course.subjectId) : normalized(short(lesson.subject)) === normalized(course.subject);
    const sameRoom = (lesson,room) => lesson.classroomId && room.platformId
      ? String(lesson.classroomId) === String(room.platformId)
      : normalized(short(lesson.classroom)) === normalized(room.name);
    const output = new Map();
    for (const course of state.courses) {
      const teacher=state.teachers.find(t=>t.id===course.teacherId),room=state.rooms.find(r=>r.id===course.roomId);
      if(!teacher||!room)continue;
      const matching=grids.filter(grid=>grid.classroomId&&room.platformId ? String(grid.classroomId)===String(room.platformId)
        : normalized(grid.name)===normalized(room.fullName||room.name));
      if(matching.length===1&&matching[0].daysRead?.size===state.days.length){
        const lessons=[...matching[0].slots.values()].filter(lesson=>sameSubject(lesson,course));
        const unique=allowUnlabelled&&state.courses.filter(c=>c.roomId===room.id&&normalized(c.subject)===normalized(course.subject)).length===1;
        const uniqueName=state.teachers.filter(t=>normalized(t.name)===normalized(teacher.name)).length===1;
        if(lessons.length&&lessons.every(lesson=>lesson.teacher?normalized(lesson.teacher)===normalized(teacher.name)&&(uniqueName||unique):unique))output.set(course.id,lessons.length);
      }
      if(output.has(course.id))continue;
      const rows=calendarRows.filter(row=>row.teacherId===teacher.id);
      if(rows.length!==1||rows[0].days?.length!==state.days.length||rows[0].days.some(day=>!day||day.error||day.holiday||!Array.isArray(day.periods)))continue;
      const lessons=rows[0].days.flatMap(day=>day.periods??[]).filter(Boolean);
      const count=lessons.filter(lesson=>sameRoom(lesson,room)&&sameSubject(lesson,course)).length;
      // Positive confirmed occurrences may replace an old count; missing data and
      // an empty timetable never erase the manager's existing requirement.
      const uncertain=lessons.some(lesson=>(sameRoom(lesson,room)&&!lesson.subjectId&&!lesson.subject)||(sameSubject(lesson,course)&&!lesson.classroomId&&!lesson.classroom));
      if(count>0&&!uncertain)output.set(course.id,count);
    }
    return output;
  }
  function issues(state, lessons = state.lessons, affected) {
    const errors = [];
    const seenTeacher = new Map(), seenRoom = new Map();
    const courses = new Map(state.courses.map(course => [course.id, course]));
    for (const lesson of lessons) {
      const teacher = state.teachers.find(item => item.id === lesson.teacherId);
      const course = courses.get(lesson.courseId);
      const place = `${state.days[lesson.day] ?? 'يوم غير صالح'}، الحصة ${lesson.slot + 1}`;
      if (teacher && !available(teacher, lesson.day)) errors.push({ type: 'error', lessonId: lesson.id, text: `المعلم ${teacher.name} مفرغ يوم ${state.days[lesson.day]}، لا يمكن وضع حصة في هذا اليوم` });
      if(teacher&&lesson.kind!=='duty'&&available(teacher,lesson.day)&&!availableAt(teacher,lesson.day,lesson.slot))errors.push({type:'error',lessonId:lesson.id,text:`${teacher.name}: الحصة ${lesson.slot+1} يوم ${state.days[lesson.day]} ممنوعة للحصص الدراسية حسب اختيار المستخدم`});
      if (!teacher || !['lesson','duty'].includes(lesson.kind) || !Number.isInteger(lesson.day) || lesson.day < 0 || lesson.day >= state.days.length || !Number.isInteger(lesson.slot) || lesson.slot < 0 || lesson.slot >= state.periods) errors.push({ type: 'error', lessonId: lesson.id, text: `بيانات حصة غير صالحة ${place}` });
      if (lesson.kind !== 'duty' && (!course || !course.enabled || course.teacherId !== lesson.teacherId || course.roomId !== lesson.roomId)) errors.push({ type: 'error', lessonId: lesson.id, text: `الإسناد غير مطابق للحصة ${place}` });
      for (const [map, id, label] of [[seenTeacher, lesson.teacherId, `المعلم ${teacher?.name ?? ''}`], [seenRoom, lesson.kind === 'duty' ? '' : lesson.roomId, `الفصل ${state.rooms.find(room => room.id === lesson.roomId)?.name ?? ''}`]]) {
        if (!id) continue;
        const position = `${id}:${slotKey(lesson.day, lesson.slot)}`;
        if (map.has(position)) errors.push({ type: 'error', lessonId: lesson.id, otherId: map.get(position), text: `تعارض ${label} في ${place}` });
        map.set(position, lesson.id);
      }
    }
    for (const teacher of state.teachers.filter(item => !affected || affected.has(item.id))) for (let day = 0; day < state.days.length; day++) {
      const dayLessons = lessons.filter(item => item.teacherId === teacher.id && item.day === day);
      if (!dayLessons.length) continue;
      const regular = dayLessons.filter(item => item.kind !== 'duty');
      const description = `${teacher.name}، ${state.days[day]}`;
      if (regular.length > 5) errors.push({ type: 'warning', teacherId: teacher.id, day, text: `${description} لديه ${regular.length} حصص دراسية، تتجاوز خمس حصص` });
      if (Math.max(...dayLessons.map(item => item.slot)) <= 3) errors.push({ type: 'warning', teacherId: teacher.id, day, text: `${description} ينتهي عند الحصة ${Math.max(...dayLessons.map(item => item.slot)) + 1} أو قبلها، يوم ذهبي` });
      const repeated = new Map();
      for (const lesson of regular) {
        const course = courses.get(lesson.courseId);
        const id = `${lesson.roomId}:${key(course?.subject)}`;
        repeated.set(id, [...repeated.get(id) ?? [], lesson]);
      }
      for (const group of repeated.values()) if (group.length > 1) {
        const course = courses.get(group[0].courseId);
        errors.push({ type: 'warning', teacherId: teacher.id, day, text: `${description} يدرّس ${course?.subject} للفصل ${state.rooms.find(room => room.id === group[0].roomId)?.name} ${group.length} مرات في اليوم` });
      }
    }
    return errors;
  }
  function generate(state, { skipDaySearch = false } = {}) {
    const courses = state.courses.filter(course => course.enabled && course.count > 0);
    const capacity = state.days.length * state.periods;
    const teacherLoads = new Map(), roomLoads = new Map();
    for (const course of courses) {
      if (!Number.isInteger(course.count) || course.count < 1 || course.count > capacity) throw Error('عدد حصص أحد الإسنادات غير صالح.');
      teacherLoads.set(course.teacherId, (teacherLoads.get(course.teacherId) ?? 0) + course.count);
      roomLoads.set(course.roomId, (roomLoads.get(course.roomId) ?? 0) + course.count);
    }
    for (const [loads, items, label] of [[teacherLoads, state.teachers, 'المعلم'], [roomLoads, state.rooms, 'الفصل']]) for (const [id, count] of loads) {
      if (!items.some(item => item.id === id)) throw Error(`تعذّر تحديد ${label} لأحد الإسنادات.`);
      const item = items.find(item => item.id === id);
      const allowedCapacity = label === 'المعلم' ? state.days.reduce((sum,_,day)=>sum+dayCapacity(state,item,day),0) : capacity;
      if (count > allowedCapacity) throw Error(`${label} ${item.name} يحتاج ${count} حصة، والمتاح ${allowedCapacity}${label === 'المعلم' ? ' بعد أيام التفريغ' : ''}.`);
    }
    if (state.teachers.some(teacher => teacher.offDays?.length||teacher.blockedSlots?.length)) {
      if(state.days.length===1)return generateWithAvailability(state,courses);
      if(!skipDaySearch)for(let attempt=0;attempt<80;attempt++){const result=allocateDays(state,courses,attempt);if(result)return result;}
      return generateWithAvailability(state, courses);
    }
    const calendars = new Map();
    const calendar = id => { if (!calendars.has(id)) calendars.set(id, new Map()); return calendars.get(id); };
    const place = (lesson, time) => {
      lesson.time = time;
      lesson.teacherCalendar.set(time, lesson);
      lesson.roomCalendar.set(time, lesson);
    };
    const result = [];
    const order = [...courses].sort((a, b) => (teacherLoads.get(b.teacherId) + roomLoads.get(b.roomId)) - (teacherLoads.get(a.teacherId) + roomLoads.get(a.roomId)));
    for (const course of order) for (let count = 0; count < course.count; count++) {
      const tc = calendar(`t:${course.teacherId}`), rc = calendar(`r:${course.roomId}`);
      const times = Array.from({ length: capacity }, (_, time) => time);
      const score = time => {
        const day = time % state.days.length;
        const teacherDay = [...tc.keys()].filter(value => value % state.days.length === day).length;
        const roomDay = [...rc.keys()].filter(value => value % state.days.length === day).length;
        const repeat = [...rc.values()].filter(value => value.time % state.days.length === day && value.courseId === course.id).length;
        return repeat * 100 + Math.max(0, teacherDay - 4) * 40 + teacherDay * 6 + roomDay * 3 + Math.floor(time / state.days.length);
      };
      times.sort((a, b) => score(a) - score(b));
      let target = times.find(time => !tc.has(time) && !rc.has(time));
      if (target === undefined) {
        const first = times.find(time => !tc.has(time));
        target = times.find(time => !rc.has(time));
        if (first === undefined || target === undefined) throw Error('تعذّر توزيع الحصص ضمن السعة المحددة.');
        const swaps = [];
        let current = target, cal = tc, entry;
        while ((entry = cal.get(current))) {
          const next = current === first ? target : first;
          swaps.push({ entry, next });
          cal = cal === entry.teacherCalendar ? entry.roomCalendar : entry.teacherCalendar;
          current = next;
        }
        for (const { entry } of swaps) { entry.teacherCalendar.delete(entry.time); entry.roomCalendar.delete(entry.time); }
        for (const { entry, next } of swaps) place(entry, next);
      }
      const lesson = { id: `${course.id}:${count}`, courseId: course.id, teacherId: course.teacherId, roomId: course.roomId, kind: 'lesson', teacherCalendar: tc, roomCalendar: rc };
      place(lesson, target); result.push(lesson);
    }
    return result.map(({ time, teacherCalendar, roomCalendar, ...lesson }) => ({ ...lesson, day: time % state.days.length, slot: Math.floor(time / state.days.length) }));
  }
  // Allocate weekly requirements to days first. Each day's bipartite graph can
  // then be coloured exactly with the configured number of periods. This removes
  // the huge number of equivalent per-period choices in the old search.
  function allocateDays(state, courses, attempt, smart = false, allowSingles = false) {
    const teachers=state.teachers,rooms=state.rooms,remaining=courses.map(c=>c.count),assigned=[],goldenPlan=new Map();
    if(smart)for(let i=0;i<teachers.length;i++){const load=courses.filter(c=>c.teacherId===teachers[i].id).reduce((sum,c)=>sum+c.count,0);if(!load)continue;const candidates=earlyDays(state,teachers[i],load);if(!candidates.length)return null;goldenPlan.set(teachers[i].id,candidates[(i+attempt)%candidates.length]);}
    let seed=attempt+1;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const order=state.days.map((_,day)=>day);
    // Different orders avoid committing every attempt to the same early-day allocation.
    if(attempt)for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
    for(let position=0;position<order.length;position++){
      const day=order[position],future=order.slice(position+1),source=0,tStart=1,rStart=tStart+teachers.length,sink=rStart+rooms.length,ss=sink+1,tt=sink+2;
      const graph=Array.from({length:tt+1},()=>[]),balance=Array(tt+1).fill(0);
      function edge(from,to,cap){const a={to,cap,rev:graph[to].length},b={to:from,cap:0,rev:graph[from].length};graph[from].push(a);graph[to].push(b);return a;}
      let invalid=false;
      function bounded(from,to,lower,upper){if(lower>upper||lower<0){invalid=true;return null;}balance[from]-=lower;balance[to]+=lower;const e=edge(from,to,upper-lower);return{e,lower,capacity:upper-lower};}
      function maxflow(start,end){let total=0;
        while(true){const level=Array(graph.length).fill(-1),queue=[start];level[start]=0;for(let q=0;q<queue.length;q++)for(const e of graph[queue[q]])if(e.cap>0&&level[e.to]<0){level[e.to]=level[queue[q]]+1;queue.push(e.to);}if(level[end]<0)return total;
          const cursor=Array(graph.length).fill(0);
          function push(node,amount){if(node===end)return amount;for(;cursor[node]<graph[node].length;cursor[node]++){const e=graph[node][cursor[node]];if(e.cap>0&&level[e.to]===level[node]+1){const flow=push(e.to,Math.min(amount,e.cap));if(flow){e.cap-=flow;graph[e.to][e.rev].cap+=flow;return flow;}}}return 0;}
          let flow;while((flow=push(start,100000)))total+=flow;
        }
      }
      const tIndices=new Map(teachers.map((t,i)=>[t.id,i])),rIndices=new Map(rooms.map((r,i)=>[r.id,i]));
      const tLoads=Array(teachers.length).fill(0),rLoads=Array(rooms.length).fill(0);
      courses.forEach((c,i)=>{tLoads[tIndices.get(c.teacherId)]+=remaining[i];rLoads[rIndices.get(c.roomId)]+=remaining[i];});
      const teacherOrder=teachers.map((t,i)=>({i,priority:tLoads[i]/Math.max(1,future.filter(d=>dayCapacity(state,t,d)>0).length+(dayCapacity(state,t,day)>0?1:0)),tie:random()})).sort((a,b)=>b.priority-a.priority||a.tie-b.tie);
      for(const {i} of teacherOrder){
        const attend=teachingDays(state,teachers[i]),futureDays=future.filter(d=>dayCapacity(state,teachers[i],d)>0).length;
        const weekly=courses.filter(c=>c.teacherId===teachers[i].id).reduce((sum,c)=>sum+c.count,0);
        let slots=smart?Math.min(5,dayCapacity(state,teachers[i],day)):dayCapacity(state,teachers[i],day);
        const dailyMinimum=smart&&!allowSingles&&weekly>=attend.length*2?2:1;
        if(smart&&slots&&weekly){
          if(attempt<100)slots=Math.min(slots,Math.ceil(weekly/attend.length));
          const golden=goldenPlan.get(teachers[i].id);
          if(day===golden)slots=Math.min(slots,Array.from({length:Math.min(4,state.periods)},(_,slot)=>slot).filter(slot=>availableAt(teachers[i],day,slot)).length);
        }
        const reserve=smart&&weekly?futureDays*dailyMinimum:0;
        const futureCapacity=future.reduce((sum,d)=>sum+(smart?Math.min(5,dayCapacity(state,teachers[i],d)):dayCapacity(state,teachers[i],d)),0);
        bounded(source,tStart+i,Math.max(smart&&slots&&weekly?dailyMinimum:0,tLoads[i]-futureCapacity),Math.min(slots,tLoads[i]-reserve));
      }
      const courseOrder=courses.map((c,i)=>({i,tie:random()})).sort((a,b)=>attempt?a.tie-b.tie:remaining[b.i]-remaining[a.i]);
      const links=Array(courses.length);
      for(const {i} of courseOrder){const c=courses[i],t=tIndices.get(c.teacherId),futureDays=future.filter(d=>dayCapacity(state,teachers[t],d)>0).length;
        const attend=teachingDays(state,teachers[t]).length,minimum=smart?Math.floor(c.count/attend):0,maximum=smart?Math.ceil(c.count/attend):state.periods,hasDay=dayCapacity(state,teachers[t],day)>0;
        links[i]=bounded(tStart+t,rStart+rIndices.get(c.roomId),hasDay?Math.max(minimum,remaining[i]-futureDays*maximum):0,hasDay?Math.min(maximum,remaining[i]-futureDays*minimum):0);
      }
      for(let i=0;i<rooms.length;i++)bounded(rStart+i,sink,Math.max(0,rLoads[i]-future.length*state.periods),Math.min(state.periods,rLoads[i]));
      if(invalid)return null;
      const circulation=edge(sink,source,100000);let demand=0;
      for(let i=0;i<=sink;i++){if(balance[i]>0){edge(ss,i,balance[i]);demand+=balance[i];}else if(balance[i]<0)edge(i,tt,-balance[i]);}
      if(maxflow(ss,tt)!==demand)return null;
      circulation.cap=0;graph[source][circulation.rev].cap=0;
      for(const edges of graph)for(const e of edges)if(e.to===ss||e.to===tt)e.cap=0;
      for(const e of [...graph[ss],...graph[tt]])e.cap=0;
      maxflow(source,sink);
      const daily=courses.flatMap((c,i)=>{const link=links[i],count=link.lower+link.capacity-link.e.cap;remaining[i]-=count;return count?[{...c,count}]:[];});
      let partial;try{partial=generate({...state,days:[state.days[day]],teachers:teachers.map(t=>({...t,offDays:[],blockedSlots:[...new Set([...(t.blockedSlots??[]).filter(position=>position.startsWith(day+':')).map(position=>'0:'+position.split(':')[1]),...(smart&&goldenPlan.get(t.id)===day?Array.from({length:Math.max(0,state.periods-4)},(_,i)=>'0:'+(i+4)):[])])]})),courses:daily,lessons:[]});}catch{return null;}
      assigned.push(...partial.map(lesson=>({...lesson,id:`${day}:${lesson.id}`,day})));
    }
    return remaining.every(count=>count===0)?assigned:null;
  }
  async function generateAsync(state, signal, update=()=>{}, { searchMs = 45000 } = {}) {
    update('التحقق من الإسنادات وأيام التفريغ',0,100);
    const problems=readiness(state);if(problems.length)throw Error(problems.map(p=>`${p.teacher} · ${p.room}: ${p.reason}`).join('؛ '));
    signal.throwIfAborted();
    await new Promise(resolve=>setTimeout(resolve,0));signal.throwIfAborted();
    const courses=state.courses.filter(c=>c.enabled&&c.count>0);
    for(const teacher of state.teachers){const load=courses.filter(c=>c.teacherId===teacher.id).reduce((sum,c)=>sum+c.count,0),days=teachingDays(state,teacher).length;if(load&&load<days)throw Error(`${teacher.name} لديه ${load} حصص فقط مقابل ${days} أيام حضور. لا يمكن ملء كل الأيام دون إضافة حصص؛ حدّد أيام تفريغه أو راجع إسناداته.`);}
    let bestResult,bestScore=Infinity,solutions=0,swaps=0,shownProgress=5;const improveDeadline=Date.now()+searchMs;
    function report(lessons,attempt,changes,text){
      swaps+=changes;const summary=distributionSummary(state,lessons).filter(t=>t.daily.some(d=>d.count));
      const eligible=summary,achieved=eligible.filter(t=>t.golden>=1).length;
      const counts=summary.map(t=>t.seventh),gap=counts.length?Math.max(...counts)-Math.min(...counts):0;
      const target=5+75*((eligible.length?achieved/eligible.length:1)+(gap<=1?1:1/gap))/2;
      shownProgress=Math.max(shownProgress,Math.min(89,Math.floor(target)));
      update(text,shownProgress,100,{attempt,swaps,golden:achieved,eligible:eligible.length,seventhGap:gap});
    }
    for(let attempt=0;attempt<400;attempt++){
      if(attempt>=200&&bestResult)break;
      signal.throwIfAborted();update(`${attempt<200?'توزيع حصتين على الأقل عندما يكفي النصاب':'فحص استثناءات الحصة الواحدة بعد تعثر التوزيع المتوازن'} · المحاولة ${attempt%200+1} من 200`,shownProgress,100);
      const result=allocateDays(state,courses,attempt%200,true,attempt>=200);if(result){
        signal.throwIfAborted();report(bestResult||result,attempt+1,0,`موازنة السابعة والانصراف المبكر · مقارنة التوزيع ${++solutions}`);await new Promise(resolve=>setTimeout(resolve,0));const improved=await improveWeekly(state,result,signal,(candidate,changes,text)=>report(bestResult&&weeklyQuality(state,bestResult)<weeklyQuality(state,candidate)?bestResult:candidate,attempt+1,changes,text)),score=weeklyQuality(state,improved);
        if(score<bestScore){bestResult=improved;bestScore=score;}
        const n=new Set(improved.map(l=>l.teacherId)).size,total=improved.filter(l=>l.slot===6).length,low=n?Math.floor(total/n):0,remainder=n?total%n:0;
        const ideal=20*((n-remainder)*low*low+remainder*(low+1)*(low+1));
        if(score===ideal||Date.now()>improveDeadline){report(bestResult,attempt+1,0,score===ideal?'تحقق اليوم الذهبي لجميع المعلمين وتوازن التوزيع':'التحقق من اليوم الذهبي للجميع قبل اعتماد أفضل نتيجة');update('التحقق من أفضل توزيع دون إسقاط أي حصص',90,100);return requireGolden(state,bestResult);}
      }
      if(attempt%4===0)await new Promise(resolve=>setTimeout(resolve,0));
    }
    if(bestResult){update('التحقق الإلزامي من اليوم الذهبي لجميع المعلمين',90,100);return requireGolden(state,bestResult);}
    throw Error('لم يُعثر على توزيع يحقق توزيع المواد على الأيام وحضور المعلمين مع القيود الحالية. لم تُحذف حصص أو تُضف أيام تفريغ. راجع تعارض الإسنادات وأيام الحضور.');
  }
  function weeklyQuality(state,lessons,policies) {
    let score=0;const seventh=[];
    for(const teacher of state.teachers){const own=lessons.filter(l=>l.teacherId===teacher.id&&l.kind!=='duty');if(!own.length)continue;
      const policy=policies?.get(teacher.id),days=policy?.days||teachingDays(state,teacher);
      let golden=0;for(const day of days){const daily=own.filter(l=>l.day===day),last=Math.max(-1,...daily.map(l=>l.slot));if(!daily.length)score+=100000;else if(last<=3)golden++;}
      const attendance=days.length;
      if(own.length>=attendance*2)score+=days.filter(day=>own.filter(l=>l.day===day).length===1).length*500;
      if(policy?policy.early:earlyDays(state,teacher,own.length).length){
        if(!golden)score+=1000000;
        if(!golden){const distance=state.days.map((_,day)=>own.filter(l=>l.day===day)).filter(list=>list.length&&list.length<=4).map(list=>list.filter(l=>l.slot>=4).length);if(distance.length)score+=Math.min(...distance)*200;}
      }
      seventh.push(own.filter(l=>l.slot===6).length);
    }
    score+=seventh.reduce((sum,count)=>sum+count*count*20,0);
    return score;
  }
  function distributionSummary(state,lessons=state.lessons) {
    return state.teachers.map(teacher=>{
      const own=lessons.filter(l=>l.teacherId===teacher.id&&l.kind!=='duty');
      const daily=state.days.map((_,day)=>{const list=own.filter(l=>l.day===day),scheduled=lessons.filter(l=>l.teacherId===teacher.id&&l.day===day);return{count:list.length,last:Math.max(-1,...scheduled.map(l=>l.slot))+1,off:dayCapacity(state,teacher,day)===0};});
      const golden=daily.filter(d=>!d.off&&d.last>0&&d.last<=4).length,attendance=daily.filter(d=>!d.off).length;
      const notes=[];
      if(own.length){
        if(daily.some(d=>!d.off&&!d.count))notes.push('يوجد يوم حضور بلا حصص؛ لم يحدده المستخدم كتفريغ');
        if(daily.some(d=>d.count>5))notes.push('يوجد يوم يتجاوز خمس حصص؛ يلزم إعادة توزيعه');
        if(own.length>=attendance*2&&daily.some(d=>!d.off&&d.count===1))notes.push('يوجد يوم بحصة واحدة؛ قيود الخانات أو إسنادات الفصول منعت استكمال التوزيع بحصتين على الأقل');
        if(!golden)notes.push(!earlyDays(state,teacher,own.length).length?'شرط اليوم الذهبي غير متحقق: النصاب أو الخانات الممنوعة لا تسمح بيوم ينتهي عند الرابعة أو قبلها':'شرط اليوم الذهبي غير متحقق: لا يوجد يوم تنتهي حصص المعلم فيه عند الرابعة أو قبلها');
      }
      return{teacherId:teacher.id,name:teacher.name,daily,golden,seventh:own.filter(l=>l.slot===6).length,notes};
    });
  }
  async function improveWeekly(state,input,signal,onImprove=()=>{}) {
    const policies=new Map(state.teachers.map(t=>[t.id,{days:teachingDays(state,t),early:earlyDays(state,t,input.filter(l=>l.teacherId===t.id&&l.kind!=='duty').length).length>0}]));
    let lessons=input,score=weeklyQuality(state,lessons,policies);
    // Swapping the two period colours of a complete connected component keeps
    // both teacher and classroom conflict-free and leaves each day's subjects intact.
    for(let pass=0;pass<12;pass++){
      signal.throwIfAborted();let changed=false;
      for(let day=0;day<state.days.length;day++){
        let changes=0,lastChange='';
        for(let a=0;a<state.periods;a++)for(let b=a+1;b<state.periods;b++){
        const group=lessons.filter(l=>l.day===day&&(l.slot===a||l.slot===b)),pending=new Set(group.map(l=>l.id));
        while(pending.size){const first=pending.values().next().value,component=new Set([first]),queue=[group.find(l=>l.id===first)];pending.delete(first);
          for(let q=0;q<queue.length;q++)for(const l of group)if(pending.has(l.id)&&(l.teacherId===queue[q].teacherId||l.roomId===queue[q].roomId)){pending.delete(l.id);component.add(l.id);queue.push(l);}
          if(queue.some(l=>!availableAt(state.teachers.find(t=>t.id===l.teacherId),day,l.slot===a?b:a)))continue;
          const candidate=lessons.map(l=>component.has(l.id)?{...l,slot:l.slot===a?b:a}:l),next=weeklyQuality(state,candidate,policies);
          if([...new Set(queue.map(l=>l.teacherId))].some(id=>hasGolden(lessons,id)&&!hasGolden(candidate,id)))continue;
          if(next<score){lessons=candidate;score=next;changed=true;changes++;const names=[...new Set(queue.map(l=>state.teachers.find(t=>t.id===l.teacherId)?.name))].slice(0,3).join('، ');lastChange=`آخر تعديل: تبديل الحصتين ${a+1} و${b+1} لدى ${names}`;}
        }
      }
        signal.throwIfAborted();onImprove(lessons,changes,changes?`${state.days[day]} · ${changes} تحسينات مقبولة · ${lastChange}`:`فحص بدائل ${state.days[day]} ومقارنتها بأفضل توزيع`);await new Promise(resolve=>setTimeout(resolve,0));
      }
      await new Promise(resolve=>setTimeout(resolve,0));if(!changed)break;
    }
    return lessons;
  }
  function generateWithAvailability(state, courses) {
    const capacity = state.days.length * state.periods, calendars = new Map(), result = [];
    const cal = id => { if (!calendars.has(id)) calendars.set(id,new Set()); return calendars.get(id); };
    const tasks = courses.map(course => ({course,remaining:course.count,last:-1,
      teacher:cal('t:'+course.teacherId),room:cal('r:'+course.roomId),
      allowed:Array.from({length:capacity},(_,time)=>time).filter(time=>availableAt(state.teachers.find(t=>t.id===course.teacherId),time%state.days.length,Math.floor(time/state.days.length)))}));
    let nodes=0,timedOut=false;const deadline=Date.now()+3000;
    function search() {
      if (++nodes%128===0 && (nodes>180000 || Date.now()>deadline)) {timedOut=true;return false;}
      let chosen,choices,best=Infinity;
      for (const task of tasks.filter(task=>task.remaining)) {
        const free=task.allowed.filter(time=>time>task.last&&!task.teacher.has(time)&&!task.room.has(time));
        if(free.length<task.remaining)return false;
        const slack=free.length-task.remaining;
        if(slack<best){best=slack;chosen=task;choices=free;}
      }
      if(!chosen)return true;
      const {course}=chosen;
      const score=time=>{const day=time%state.days.length,teacherDay=result.filter(l=>l.teacherId===course.teacherId&&l.day===day),repeat=teacherDay.filter(l=>l.courseId===course.id).length;return repeat*100+Math.max(0,teacherDay.length-4)*40+teacherDay.length*6+Math.floor(time/state.days.length);};
      choices.sort((a,b)=>score(a)-score(b));
      for(const time of choices){
        const last=chosen.last;chosen.last=time;chosen.remaining--;chosen.teacher.add(time);chosen.room.add(time);
        result.push({id:`${course.id}:${chosen.remaining}`,courseId:course.id,teacherId:course.teacherId,roomId:course.roomId,kind:'lesson',day:time%state.days.length,slot:Math.floor(time/state.days.length)});
        if(search())return true;
        result.pop();chosen.teacher.delete(time);chosen.room.delete(time);chosen.remaining++;chosen.last=last;
        if(timedOut)return false;
      }
      return false;
    }
    if(!search())throw Error(timedOut?'لم يكتمل العثور على توزيع بعد المحاولات والبحث الإضافي. هذا لا يثبت استحالة الجدول؛ احتُفظ بالإسنادات وأيام التفريغ والمسودة الحالية.':'لا يوجد توزيع يحقق احتياج الحصص مع أيام التفريغ المحددة. راجع نصاب المعلمين والفصول.');
    return result;
  }
  function movePlanner(state,sourceId) {
    const index={teachers:new Map(state.teachers.map(t=>[t.id,t])),rooms:new Map(state.rooms.map(r=>[r.id,r])),courses:new Map(state.courses.map(c=>[c.id,c])),lessons:new Map(),teacherSlots:new Map(),roomSlots:new Map(),byTeacher:new Map(),baseErrors:issues(state).some(i=>i.type==='error')};
    for(const l of state.lessons){index.lessons.set(l.id,l);index.teacherSlots.set(`${l.teacherId}:${l.day}:${l.slot}`,l);if(l.kind!=='duty')index.roomSlots.set(`${l.roomId}:${l.day}:${l.slot}`,l);if(!index.byTeacher.has(l.teacherId))index.byTeacher.set(l.teacherId,[]);index.byTeacher.get(l.teacherId).push(l);}
    return (teacherId,day,slot)=>proposal(state,sourceId,teacherId,day,slot,index);
  }
  function proposal(state, sourceId, teacherId, day, slot, prepared) {
    if(!prepared)return movePlanner(state,sourceId)(teacherId,day,slot);
    const source = prepared.lessons.get(sourceId);
    if (!source) return { errors: [{ text: 'الحصة غير موجودة.' }], warnings: [] };
    const other=l=>l?.id===sourceId?undefined:l;
    const clicked = other(prepared.teacherSlots.get(`${teacherId}:${day}:${slot}`));
    const classroomOccupant = source.kind==='duty'?null:other(prepared.roomSlots.get(`${source.roomId}:${day}:${slot}`));
    const teacherOccupant = other(prepared.teacherSlots.get(`${source.teacherId}:${day}:${slot}`));
    const target=clicked||teacherOccupant||classroomOccupant;
    const describe=lesson=>`${prepared.teachers.get(lesson.teacherId)?.name||'معلم غير محدد'} · ${lesson.kind==='duty'?'انتظار':prepared.courses.get(lesson.courseId)?.subject||'مادة غير محددة'} · ${prepared.rooms.get(lesson.roomId)?.name||''}`;
    const context=[classroomOccupant?`الفصل ${prepared.rooms.get(source.roomId)?.name} لديه في هذا الوقت: ${describe(classroomOccupant)}`:'',teacherOccupant&&teacherOccupant.id!==classroomOccupant?.id?`المعلم صاحب الحصة مشغول في الوقت المطلوب: ${describe(teacherOccupant)}`:''].filter(Boolean);
    if (source.kind === 'duty' && target) return { errors: [{ text: 'انقل حصة الانتظار إلى خانة فارغة.' }], warnings: [] };
    if (source.kind === 'duty' && teacherId !== source.teacherId) return {errors:[{text:'اختر خانة فارغة في جدول المعلم نفسه لنقل حصة انتظاره.'}],warnings:[]};
    if (source.day === day && source.slot === slot) return { errors: [{ text: 'هذا هو التوقيت الحالي للحصة؛ اختر توقيتًا آخر.' }], warnings: [],target,context };
    const replacements=new Map([[source.id,{...source,day,slot}]]);if(target)replacements.set(target.id,{...target,day:source.day,slot:source.slot});
    const mapped=lesson=>replacements.get(lesson.id)||lesson;
    const affected = new Set([source.teacherId, target?.teacherId]);
    const relevant=prepared.baseErrors?state.lessons:[...affected].flatMap(id=>prepared.byTeacher.get(id)||[]);
    const all = issues(state, relevant.map(mapped), affected);
    const errors=all.filter(issue=>issue.type==='error');
    for(const moved of replacements.values()){
      for(const conflict of [prepared.teacherSlots.get(`${moved.teacherId}:${moved.day}:${moved.slot}`),moved.kind==='duty'?null:prepared.roomSlots.get(`${moved.roomId}:${moved.day}:${moved.slot}`)])if(conflict&&!replacements.has(conflict.id))errors.push({type:'error',text:`يتعارض ${describe(moved)} مع ${describe(conflict)} في ${state.days[moved.day]}، الحصة ${moved.slot+1}`});
    }
    for(const id of affected){const before=(prepared.byTeacher.get(id)||[]).filter(l=>l.kind!=='duty'),after=before.map(mapped);for(const d of new Set([source.day,day])){const count=after.filter(l=>l.day===d).length;if(count>5&&count>before.filter(l=>l.day===d).length)errors.push({type:'error',text:`التعديل يجعل ${prepared.teachers.get(id)?.name} لديه ${count} حصص دراسية يوم ${state.days[d]}؛ الحد الأعلى خمس حصص.`});}}
    for(const id of affected){const before=prepared.byTeacher.get(id)||[],after=before.map(mapped);if(before.some(l=>l.kind!=='duty')&&hasGolden(before,id)&&!hasGolden(after,id))errors.push({type:'error',text:`التعديل يلغي اليوم الذهبي الوحيد للمعلم ${prepared.teachers.get(id)?.name}؛ يجب بقاء يوم تنتهي حصصه فيه عند الرابعة أو قبلها.`});}
    const action=target?`تبديل ${describe(source)} مع ${describe(target)} بين ${state.days[source.day]} الحصة ${source.slot+1} و${state.days[day]} الحصة ${slot+1}`:`نقل ${describe(source)} إلى ${state.days[day]} الحصة ${slot+1}`;
    return { get lessons(){return state.lessons.map(mapped);}, errors, warnings: all.filter(issue => issue.type === 'warning' && affected.has(issue.teacherId)), target,context,action };
  }
  function duties(state) {
    const lessons = state.lessons.filter(item => item.kind !== 'duty');
    const missing = [];
    for (const teacher of state.teachers) {
      const requested = teacher.duties ?? 0;
      const early = state.days.map((_,day)=>{const regular=lessons.filter(l=>l.teacherId===teacher.id&&l.day===day&&l.kind!=='duty');return{day,last:Math.max(-1,...regular.map(l=>l.slot))};}).filter(item=>item.last>=0&&item.last<=3);
      for (let index = 0; index < requested; index++) {
        const candidates = [];
        for (let day = 0; day < state.days.length; day++) for (let slot = 0; slot < state.periods; slot++) {
          if (!available(teacher, day)) continue;
          if(early.some(item=>item.day===day&&slot>item.last))continue;
          const daily = lessons.filter(item => item.teacherId === teacher.id && item.day === day);
          if (daily.some(item => item.slot === slot)) continue;
          const dutyCount = lessons.filter(item => item.kind === 'duty' && item.day === day && item.slot === slot).length;
          const last = Math.max(-1, ...daily.map(item => item.slot));
          candidates.push({ day, slot, score: dutyCount * 12 + daily.length * 3 + Math.abs(slot - Math.max(last, 3)) });
        }
        candidates.sort((a, b) => a.score - b.score);
        if (!candidates.length) { missing.push(teacher.name); break; }
        const { day, slot } = candidates[0];
        lessons.push({ id: `duty:${teacher.id}:${index}`, teacherId: teacher.id, roomId: '', courseId: '', kind: 'duty', day, slot });
      }
    }
    return { lessons, missing };
  }
  function validate(value, scope) {
    if (!value || value.schema !== 1 || value.schoolId !== scope || !Array.isArray(value.days) || value.days.length !== 5 || value.days.some(day => typeof day !== 'string') || ![7, 8].includes(value.periods)) throw Error('النسخة ليست مشروع جدول صالحًا لهذه المدرسة.');
    if (typeof value.schoolName !== 'string' || typeof value.effectiveDate !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value.effectiveDate) || new Date(value.effectiveDate+'T12:00:00Z').getUTCDay() !== 0) throw Error('اسم المدرسة أو تاريخ بداية الأسبوع غير صالح.');
    for (const field of ['teachers', 'rooms', 'courses', 'lessons']) {
      if (!Array.isArray(value[field]) || value[field].length > 10000 || new Set(value[field].map(item => item?.id)).size !== value[field].length) throw Error('بيانات النسخة الاحتياطية غير مكتملة.');
      if (value[field].some(item => !item || typeof item.id !== 'string' || !item.id || item.id.length > 512)) throw Error('معرّفات غير صالحة في النسخة.');
    }
    if (value.teachers.some(item => typeof item.name !== 'string' || !Number.isInteger(item.duties) || item.duties < 0 || item.duties > 40) || value.rooms.some(item => typeof item.name !== 'string')) throw Error('بيانات المعلمين أو الفصول غير صالحة.');
    if (value.teachers.some(item => item.offDays !== undefined && (!Array.isArray(item.offDays) || new Set(item.offDays).size !== item.offDays.length || item.offDays.some(day => !Number.isInteger(day) || day<0 || day>=value.days.length)))) throw Error('أيام تفريغ المعلمين غير صالحة.');
    if(value.teachers.some(t=>t.blockedSlots!==undefined&&(!Array.isArray(t.blockedSlots)||new Set(t.blockedSlots).size!==t.blockedSlots.length||t.blockedSlots.some(position=>typeof position!=='string'||! /^[0-4]:[0-7]$/.test(position)))))throw Error('الخانات الممنوعة للمعلمين غير صالحة.');
    for (const course of value.courses) if (typeof course.subject !== 'string' || typeof course.enabled !== 'boolean' || !Number.isInteger(course.count) || course.count < 0 || course.count > 40 || !value.teachers.some(item => item.id === course.teacherId) || !value.rooms.some(item => item.id === course.roomId)) throw Error('إسناد غير صالح في النسخة.');
    if (issues(value).some(item => item.type === 'error')) throw Error('النسخة تتضمن تعارضات أو إسنادات غير صالحة.');
    const counts = new Map();
    for (const lesson of value.lessons.filter(item => item.kind !== 'duty')) counts.set(lesson.courseId, (counts.get(lesson.courseId) ?? 0) + 1);
    if (value.courses.some(course => (counts.get(course.id) ?? 0) > course.count)) throw Error('حصص موزعة أكثر من احتياج الإسناد.');
    if (value.transferLog !== undefined && (!Array.isArray(value.transferLog) || value.transferLog.some(item => !item || typeof item.roomId !== 'string' || typeof item.date !== 'string'))) throw Error('سجل النقل غير صالح.');
    return structuredClone(value);
  }
  return { key, short, available, availableAt, isActivity, importActivities, readiness, weeklyCounts, issues, generate, generateAsync, goldenProblems, distributionSummary, movePlanner, proposal, duties, validate };
})();
