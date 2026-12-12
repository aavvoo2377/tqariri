const test = require('node:test');
const assert = require('node:assert/strict');
require('../timetable-engine.js');
const E = globalThis.TaqareeriTimetableEngine;
function state(n=6, periods=7) {
  return {schema:1,schoolId:'school',schoolName:'اختبار',effectiveDate:'2026-12-06',periods,
    days:['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس'],
    teachers:Array.from({length:n},(_,i)=>({id:`t${i}`,name:`معلم ${i}`,duties:0})),
    rooms:Array.from({length:n},(_,i)=>({id:`r${i}`,name:`فصل ${i}`})),courses:[],lessons:[]};
}
test('dense cyclic school schedules with 7 and 8 periods preserve every assignment without conflicts',()=>{
  for(const periods of [7,8])for(let seed=0;seed<30;seed++){
    const s=state(12,periods),capacity=periods*5;
    for(let t=0;t<12;t++)for(let k=0;k<capacity;k++){
      const room=(t+k*7+seed)%12;
      const id=`${t}:${room}`;let course=s.courses.find(c=>c.id===id);
      if(!course){course={id,teacherId:`t${t}`,roomId:`r${room}`,subject:`مادة ${room}`,count:0,enabled:true};s.courses.push(course);}course.count++;
    }
    s.lessons=E.generate(s);
    assert.equal(s.lessons.length,12*capacity);
    assert.deepEqual(E.issues(s).filter(i=>i.type==='error'),[]);
    for(const course of s.courses)assert.equal(s.lessons.filter(l=>l.courseId===course.id).length,course.count);
    assert.doesNotThrow(()=>E.validate(s,'school'));
  }
});
test('generation rejects impossible teacher and room loads',()=>{
  const s=state();s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'رياضيات',count:36,enabled:true}];
  assert.throws(()=>E.generate(s));
  s.courses[0].count=20;s.courses.push({...s.courses[0],id:'d',teacherId:'t1'});assert.throws(()=>E.generate(s),/الفصل/);
});
test('empty teacher cell discovers the classroom teacher and proposes a valid time swap',()=>{
  const s=state();s.courses=[{id:'a',teacherId:'t0',roomId:'r0',subject:'علوم',count:1,enabled:true},{id:'b',teacherId:'t1',roomId:'r0',subject:'رياضيات',count:1,enabled:true}];
  s.lessons=[{id:'a0',courseId:'a',teacherId:'t0',roomId:'r0',kind:'lesson',day:0,slot:0},{id:'b0',courseId:'b',teacherId:'t1',roomId:'r0',kind:'lesson',day:0,slot:1}];
  const automatic=E.proposal(s,'a0','t0',0,1);assert.equal(automatic.errors.length,0);assert.equal(automatic.target.id,'b0');assert(automatic.context.some(text=>text.includes('معلم 1')));
  const swap=E.proposal(s,'a0','t1',0,1);assert.equal(swap.errors.length,0);
  assert.equal(swap.lessons[0].teacherId,'t0');assert.equal(swap.lessons[0].slot,1);assert.equal(swap.lessons[1].teacherId,'t1');assert.equal(swap.lessons[1].slot,0);
  const free=E.proposal(s,'a0','t2',2,1);assert.equal(free.errors.length,0);assert.equal(free.lessons[0].teacherId,'t0');assert.equal(free.lessons[0].day,2);
  assert.equal(s.lessons[0].slot,0);
});
test('automatic classroom swap explains the conflict when the other teacher is busy at the original time',()=>{
  const s=state(3);s.courses=[{id:'a',teacherId:'t0',roomId:'r0',subject:'علوم',count:1,enabled:true},{id:'b',teacherId:'t1',roomId:'r0',subject:'رياضيات',count:1,enabled:true},{id:'c',teacherId:'t1',roomId:'r1',subject:'لغة',count:1,enabled:true}];
  s.lessons=[{id:'a0',courseId:'a',teacherId:'t0',roomId:'r0',kind:'lesson',day:0,slot:0},{id:'b0',courseId:'b',teacherId:'t1',roomId:'r0',kind:'lesson',day:1,slot:1},{id:'c0',courseId:'c',teacherId:'t1',roomId:'r1',kind:'lesson',day:0,slot:0}];
  const before=structuredClone(s),p=E.proposal(s,'a0','t0',1,1);assert.equal(p.target.id,'b0');assert(p.context.some(t=>t.includes('معلم 1')&&t.includes('رياضيات')));assert(p.errors.some(e=>e.text.includes('معلم 1')));assert.deepEqual(s,before);
  s.lessons=s.lessons.filter(l=>l.id!=='c0');s.teachers[1].offDays=[0];assert(E.proposal(s,'a0','t0',1,1).errors.some(e=>e.text.includes('مفرغ')));
});
test('warns about six lessons, repeated subject and early finishing',()=>{
  const s=state();s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'علوم',count:6,enabled:true}];
  s.lessons=Array.from({length:6},(_,slot)=>({id:String(slot),teacherId:'t0',roomId:'r0',courseId:'c',kind:'lesson',day:0,slot}));
  assert(E.issues(s).some(i=>i.text.includes('تتجاوز خمس')));assert(E.issues(s).some(i=>i.text.includes('مرات')));
  s.lessons=s.lessons.slice(0,3);assert(E.issues(s).some(i=>i.text.includes('يوم ذهبي')));
});
test('duty distribution never displaces regular lessons and reports insufficient capacity',()=>{
  const s=state();s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'علوم',count:34,enabled:true}];s.lessons=E.generate(s);s.teachers[0].duties=2;s.teachers[1].duties=4;
  const before=structuredClone(s.lessons),result=E.duties(s);assert.deepEqual(result.lessons.filter(l=>l.kind!=='duty'),before);assert.deepEqual(result.missing,['معلم 0']);
  assert.deepEqual(E.issues(s,result.lessons).filter(i=>i.type==='error'),[]);
  s.lessons=result.lessons;assert.equal(E.duties(s).lessons.length,result.lessons.length);
});
test('backups reject wrong school, invalid ids, disabled assignments and conflicting lessons',()=>{
  const s=state();assert.throws(()=>E.validate(s,'other'));
  s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'علوم',count:2,enabled:true}];s.lessons=E.generate(s);
  const restored=E.validate(s,'school');restored.teachers[0].name='تغيير';assert.notEqual(s.teachers[0].name,'تغيير');
  s.lessons[1].day=s.lessons[0].day;s.lessons[1].slot=s.lessons[0].slot;assert.throws(()=>E.validate(s,'school'));
  s.lessons=[];s.courses[0].enabled=false;s.lessons=[{id:'a',courseId:'c',teacherId:'t0',roomId:'r0',kind:'lesson',day:0,slot:0}];assert.throws(()=>E.validate(s,'school'));
});
test('teacher release days constrain generation, moves, duties, and restored backups',()=>{
  const s=state(3);s.teachers[0].offDays=[1,3,4];s.teachers[0].duties=3;
  s.courses=[{id:'a',teacherId:'t0',roomId:'r0',subject:'علوم',count:8,enabled:true},{id:'b',teacherId:'t1',roomId:'r0',subject:'رياضيات',count:12,enabled:true},{id:'c',teacherId:'t2',roomId:'r1',subject:'لغة',count:10,enabled:true}];
  s.lessons=E.generate(s);assert.equal(s.lessons.length,30);assert(!s.lessons.some(l=>l.teacherId==='t0'&&[1,3,4].includes(l.day)));
  s.lessons=E.duties(s).lessons;assert(!s.lessons.some(l=>l.teacherId==='t0'&&[1,3,4].includes(l.day)));
  assert.deepEqual(E.issues(s).filter(i=>i.type==='error'),[]);
  const lesson=s.lessons.find(l=>l.teacherId==='t0'&&l.kind==='lesson');assert(E.proposal(s,lesson.id,'t0',1,6).errors.some(i=>i.text.includes('مفرغ')));
  assert.deepEqual(E.validate(s,'school').teachers[0].offDays,[1,3,4]);
  const invalid=structuredClone(s);invalid.teachers[0].offDays=[-1];assert.throws(()=>E.validate(invalid,'school'));
  s.courses[0].count=15;assert.throws(()=>E.generate(s),/المتاح 14/);
});
test('release days can make classroom load impossible despite individual teacher capacity',()=>{
  const s=state(2);s.teachers.forEach(t=>t.offDays=[1,2,3,4]);
  s.courses=[{id:'a',teacherId:'t0',roomId:'r0',subject:'علوم',count:5,enabled:true},{id:'b',teacherId:'t1',roomId:'r0',subject:'لغة',count:5,enabled:true}];
  assert.throws(()=>E.generate(s),/لا يوجد توزيع|تعذّر إيجاد توزيع/);
});
test('waiting periods move to free cells of the same teacher and respect days off',()=>{
  const s=state();s.teachers[0].offDays=[2];s.teachers[0].duties=1;
  s.lessons=[{id:'wait',kind:'duty',teacherId:'t0',roomId:'',courseId:'',day:0,slot:0}];
  const move=E.proposal(s,'wait','t0',1,6);assert.equal(move.errors.length,0);assert.equal(move.lessons[0].day,1);assert.equal(move.lessons[0].slot,6);
  assert(E.proposal(s,'wait','t0',2,0).errors.length);assert(E.proposal(s,'wait','t1',0,0).errors.length);
  s.lessons.push({id:'other',kind:'duty',teacherId:'t0',roomId:'',courseId:'',day:0,slot:1});assert(E.proposal(s,'wait','t0',0,1).errors.length);
});
test('weekly counts match class and subject ids instead of shortened display names',()=>{
  const s=state(1);s.teachers[0].name='عبدالمجيد رعيان المعلم';s.rooms[0].platformId='12';s.rooms[0].fullName='المرحلة - ثالث م 1';
  s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'العلوم',subjectId:'101',count:7,enabled:true}];
  const grid={classroomId:'12',name:'اسم مختلف',daysRead:new Set([0,1,2,3,4]),slots:new Map(Array.from({length:4},(_,i)=>[i+':0',{subject:'علوم',subjectId:'101',teacher:''}]))};
  assert.equal(E.weeklyCounts(s,[grid],[],true).get('c'),4);
  assert.equal(E.weeklyCounts(s,[grid],[],false).size,0);
  assert.equal(E.weeklyCounts(s,[{...grid,classroomId:'99'}],[],true).size,0);
  assert.equal(E.weeklyCounts(s,[{...grid,daysRead:new Set([0,1])}],[],true).size,0);
  assert.equal(s.courses[0].count,7);
});
test('teacher calendar fallback ignores partial or empty weeks and ambiguous identities',()=>{
  const s=state(1);s.rooms[0].platformId='12';s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'العلوم',subjectId:'101',count:7,enabled:true}];
  const row={teacherId:'t0',days:Array.from({length:5},()=>({periods:[{subjectId:'101',classroomId:'12'}]}))};
  assert.equal(E.weeklyCounts(s,[],[row]).get('c'),5);
  const partial=structuredClone(row);partial.days[2].error='تعذرت القراءة';assert.equal(E.weeklyCounts(s,[],[partial]).size,0);
  const empty={teacherId:'t0',days:Array.from({length:5},()=>({periods:[]}))};assert.equal(E.weeklyCounts(s,[],[empty]).size,0);
  const unknown=structuredClone(row);unknown.days[0].periods.push({classroomId:'12'});assert.equal(E.weeklyCounts(s,[],[unknown]).size,0);
  assert.equal(E.weeklyCounts(s,[],[row,row]).size,0);
  assert.equal(s.courses[0].count,7);
});
test('generation readiness names the exact missing assignment and reports release-day capacity',()=>{
  const s=state(2);s.teachers[0].offDays=[1,2,3,4];s.courses=[{id:'zero',teacherId:'t1',roomId:'r1',subject:'علوم',count:0,enabled:true},{id:'over',teacherId:'t0',roomId:'r0',subject:'رياضيات',count:9,enabled:true}];
  const issues=E.readiness(s),missing=issues.find(i=>i.courseId==='zero');assert.equal(missing.teacher,'معلم 1');assert.equal(missing.room,'فصل 1');assert.equal(missing.subject,'علوم');assert(missing.reason.includes('غير محدد'));
  assert(issues.some(i=>i.teacherId==='t0'&&i.reason.includes('المتاح 5')));
  s.courses[0].enabled=false;assert(!E.readiness(s).some(i=>i.courseId==='zero'));
});
test('activity shown in a platform timetable becomes one weekly assignment per teacher and class',()=>{
  const s=state(2);s.rooms[0].platformId='12';s.rooms[1].platformId='13';
  const grids=[{classroomId:'12',name:'فصل 0',slots:new Map([['0:0',{subject:'(نشاط)',teacher:'معلم 0'}],['1:0',{subject:'نشاط',teacher:'معلم 0'}],['2:0',{subject:'نشاط',teacher:'غير معروف'}]])}];
  assert.equal(E.importActivities(s,grids),1);assert.equal(s.courses.length,1);assert.equal(s.courses[0].count,1);assert.equal(s.courses[0].teacherId,'t0');assert.equal(s.courses[0].roomId,'r0');
  const rows=[{teacherId:'t0',days:[{periods:[{subject:'نشاط',classroomId:'13'}]}]}];
  assert.equal(E.importActivities(s,grids,rows),2);assert.equal(s.courses.length,2);assert(s.courses.every(c=>c.count===1));
  E.importActivities(s,grids,rows);assert.equal(s.courses.length,2);
  s.courses[0].count=0;E.importActivities(s,[],[]);assert.equal(s.courses[0].count,1);
});
test('dense 770-period school with visiting teachers generates without changing release days',async()=>{
  const s=state(52);s.rooms=s.rooms.slice(0,22);
  for(let i=0;i<8;i++){s.teachers[i].offDays=[1,2,4];s.teachers[44+i].offDays=[0,3];}
  const requirements=new Map();
  for(let day=0;day<5;day++)for(let slot=0;slot<7;slot++)for(let r=0;r<22;r++){
    let t=r+(slot%2)*22;if(r<8&&slot%2===0&&[1,2,4].includes(day))t=44+r;
    const room=(r+day)%22,id=`${t}:${room}`;
    if(!requirements.has(id))requirements.set(id,{id,teacherId:`t${t}`,roomId:`r${room}`,subject:`مادة ${t%6}`,count:0,enabled:true});requirements.get(id).count++;
  }
  s.courses=[...requirements.values()];const before=structuredClone(s),updates=[];
  s.lessons=await E.generateAsync(s,new AbortController().signal,(text,done)=>updates.push(done),{searchMs:500});
  assert.equal(s.lessons.length,770);assert.deepEqual(E.issues(s).filter(i=>i.type==='error'),[]);
  assert.deepEqual(s.teachers,before.teachers);assert.deepEqual(s.courses,before.courses);
  for(const course of s.courses)assert.equal(s.lessons.filter(l=>l.courseId===course.id).length,course.count);
  assert(updates.length>0);
});
test('asynchronous generation respects cancellation without mutating the project',async()=>{
  const s=state(1);s.teachers[0].offDays=[1];s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'علوم',count:10,enabled:true}];const before=structuredClone(s),controller=new AbortController();controller.abort();
  await assert.rejects(E.generateAsync(s,controller.signal));assert.deepEqual(s,before);
});
test('six weekly periods use five days, exactly one double day and at least one golden day',async()=>{
  const s=state(3);s.courses=s.teachers.map((t,i)=>({id:'c'+i,teacherId:t.id,roomId:'r'+i,subject:'رياضيات',count:6,enabled:true}));
  s.lessons=await E.generateAsync(s,new AbortController().signal);
  for(const teacher of s.teachers){const counts=s.days.map((_,day)=>s.lessons.filter(l=>l.teacherId===teacher.id&&l.day===day).length).sort();assert.deepEqual(counts,[1,1,1,1,2]);}
  assert(E.distributionSummary(s).every(t=>t.golden>=1&&t.daily.every(d=>d.count>0)));
  s.teachers.forEach(t=>t.duties=2);const withDuties=E.duties(s);for(const t of E.distributionSummary(s)){const early=t.daily.findIndex(d=>d.last>0&&d.last<=4);assert(!withDuties.lessons.some(l=>l.teacherId===t.teacherId&&l.day===early&&l.slot>=t.daily[early].last));}
});
test('automatic improvement balances the seventh period and preserves at least one golden day per teacher',async()=>{
  const s=state(10);s.rooms=s.rooms.slice(0,6);const courses=new Map();
  for(let day=0;day<5;day++)for(let slot=0;slot<7;slot++)for(let r=0;r<6;r++){const t=(r+slot+2*day)%10,id=`${t}:${r}`;if(!courses.has(id))courses.set(id,{id,teacherId:'t'+t,roomId:'r'+r,subject:'مادة '+t,count:0,enabled:true});courses.get(id).count++;}
  s.courses=[...courses.values()];const events=[];s.lessons=await E.generateAsync(s,new AbortController().signal,(text,done,total,detail)=>{if(detail)events.push(detail);},{searchMs:6000});
  const summary=E.distributionSummary(s);assert(summary.every(t=>t.golden>=1&&t.daily.every(d=>d.count>0)));assert(Math.max(...summary.map(t=>t.seventh))-Math.min(...summary.map(t=>t.seventh))<=1);assert.deepEqual(E.issues(s).filter(i=>i.type==='error'),[]);
  assert(events.some(e=>e.swaps>0));assert(events.at(-1).golden===events.at(-1).eligible);
});
test('insufficient weekly load is explained instead of automatically freeing an attendance day',async()=>{
  const s=state(1);s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'علوم',count:3,enabled:true}];await assert.rejects(E.generateAsync(s,new AbortController().signal),/3 حصص فقط مقابل 5 أيام/);assert.equal(s.lessons.length,0);assert.equal(s.teachers[0].offDays,undefined);
});
test('five-period daily maximum and two-period minimum are respected; low loads may use singles',async()=>{
  for(const load of [5,10,24]){
    const s=state(1);s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'رياضيات',count:load,enabled:true}];s.lessons=await E.generateAsync(s,new AbortController().signal,()=>{},{searchMs:200});
    const counts=s.days.map((_,day)=>s.lessons.filter(l=>l.day===day).length);assert(counts.every(n=>n<=5));assert(counts.every(n=>n>=(load>=10?2:1)));assert.equal(counts.reduce((a,b)=>a+b),load);
  }
  const impossible=state(1);impossible.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'رياضيات',count:26,enabled:true}];await assert.rejects(E.generateAsync(impossible,new AbortController().signal),/المتاح 25/);
});
test('blocked lesson cells constrain generation, optimisation and manual moves but do not block waiting',async()=>{
  const s=state(2);s.teachers[0].blockedSlots=['0:4','1:0','3:6','4:3','4:4'];s.courses=s.teachers.map((t,i)=>({id:'c'+i,teacherId:t.id,roomId:'r'+i,subject:'علوم',count:10,enabled:true}));
  s.lessons=await E.generateAsync(s,new AbortController().signal,()=>{},{searchMs:500});assert(!s.lessons.some(l=>l.teacherId==='t0'&&s.teachers[0].blockedSlots.includes(`${l.day}:${l.slot}`)));assert(E.distributionSummary(s).every(t=>t.daily.every(d=>d.count>=2&&d.count<=5)));
  const source=s.lessons.find(l=>l.teacherId==='t0');assert(E.proposal(s,source.id,'t0',0,4).errors.some(e=>e.text.includes('ممنوعة')));
  const free=s.days.flatMap((_,day)=>Array.from({length:7},(_,slot)=>({day,slot}))).find(p=>!s.lessons.some(l=>l.teacherId==='t0'&&l.day===p.day&&l.slot===p.slot)&&!(p.day===0&&p.slot===4));
  s.lessons.push({id:'w',teacherId:'t0',roomId:'',courseId:'',kind:'duty',...free});const waiting=E.proposal(s,'w','t0',0,4);assert.equal(waiting.errors.length,0);s.lessons=waiting.lessons;assert.doesNotThrow(()=>E.validate(s,'school'));
  const invalid=structuredClone(s);invalid.teachers[0].blockedSlots=['9:0'];assert.throws(()=>E.validate(invalid,'school'));
});
test('manual sixth regular period is blocked while a waiting period remains independent',()=>{
  const s=state(1);s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'علوم',count:6,enabled:true}];s.lessons=Array.from({length:5},(_,slot)=>({id:'a'+slot,teacherId:'t0',roomId:'r0',courseId:'c',kind:'lesson',day:0,slot}));s.lessons.push({id:'six',teacherId:'t0',roomId:'r0',courseId:'c',kind:'lesson',day:1,slot:0},{id:'w',teacherId:'t0',roomId:'',courseId:'',kind:'duty',day:2,slot:0});
  assert(E.movePlanner(s,'six')('t0',0,5).errors.some(e=>e.text.includes('الحد الأعلى خمس')));assert.equal(E.movePlanner(s,'w')('t0',0,5).errors.length,0);
});


test('golden day is mandatory and impossible loads leave the previous draft untouched',async()=>{
  const s=state(1);s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'علوم',count:25,enabled:true}];
  s.lessons=[{id:'old',teacherId:'t0',roomId:'r0',courseId:'c',kind:'lesson',day:0,slot:0}];const before=structuredClone(s);
  await assert.rejects(E.generateAsync(s,new AbortController().signal),/اليوم الذهبي.*25.*24/);assert.deepEqual(s,before);
  s.courses[0].count=5;s.teachers[0].blockedSlots=s.days.flatMap((_,day)=>[0,1,2,3].map(slot=>`${day}:${slot}`));
  assert(E.readiness(s).some(p=>p.teacher==='معلم 0'&&p.reason.includes('جميع الخانات حتى الرابعة')));
});

test('a golden day may end before the third and manual moves cannot remove the last one',()=>{
  const s=state(1);s.courses=[{id:'c',teacherId:'t0',roomId:'r0',subject:'علوم',count:5,enabled:true}];
  s.lessons=s.days.map((_,day)=>({id:'l'+day,teacherId:'t0',roomId:'r0',courseId:'c',kind:'lesson',day,slot:day===0?0:4}));
  assert.equal(E.goldenProblems(s).length,0);assert.equal(E.distributionSummary(s)[0].golden,1);
  assert(E.proposal(s,'l0','t0',0,5).errors.some(e=>e.text.includes('اليوم الذهبي الوحيد')));
  s.lessons.push({id:'w',teacherId:'t0',roomId:'',courseId:'',kind:'duty',day:1,slot:0});
  assert(E.proposal(s,'w','t0',0,5).errors.some(e=>e.text.includes('اليوم الذهبي الوحيد')));
});
