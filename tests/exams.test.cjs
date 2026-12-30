const test=require('node:test');
const assert=require('node:assert/strict');
require('../exam-engine.js');
require('../exam-data.js');
require('../exam-handouts.js');
require('../exam-print.js');
const E=ExamEngine;
const date='2026-12-27';
async function schoolList(records,entries=[],classes=[]){
  const school={loadTeachers:async()=>({teachers:[{name:'معلم'}],schoolName:'مدرسة'})};
  const data={
    listLoginStudents:async(_,scope,options)=>{
      assert.ok(options.includeReportIds&&options.temporary);
      return {records};
    },
    listPlanClasses:async()=>({records:classes.map(name=>({name}))}),
    examEvidence:async()=>entries,
    listSubjectClasses:async()=>[]
  };
  return E.collect(school,data,'test',new AbortController().signal,()=>{});
}
test('homonyms keep their own room, unresolved cards never inherit a namesake’s seat',async()=>{
  const name='طالب تجريبي';
  const p=await schoolList([
    {name,studentIds:['a1111'],classroom:''},
    {name,studentIds:['b1111'],classroom:'بلا فصل',listedClass:false},
    {name,studentIds:['c1111'],classroom:'ثاني م 2'},
    {name,studentIds:['d1111'],classroom:''}
  ],[{name,studentIds:['a1111'],classroom:'المرحلة المتوسطة- الصف الأول المتوسط- مقررات العام الدراسي- أول م 4'}]);
  assert.deepEqual(p.students.map(s=>s.issue||p.rooms[s.r].name),['أول م 4','بلا فصل','ثاني م 2','تعذّر التحقق من الفصل']);
  for(const room of p.rooms)room.grade=E.grade(room.name,1);
  const groups=E.group({...p,first:1,places:[],special:[]});
  assert.deepEqual(groups.flatMap(g=>g.members.map(s=>s.id)),[0,2]);
  assert.doesNotMatch(JSON.stringify(p),/1111/);
});
test('different namesake IDs in a single room remain distinct, repeated records count once',async()=>{
  const name='طالب تجريبي',classroom='أول م 1';
  const p=await schoolList([{name,key:'0111111111',classroom},{name,key:'0222222222',classroom},
    {name,key:'0111111111',classroom},{name,studentIds:['abc'],classroom},{name,studentIds:['abc'],classroom}]);
  assert.equal(p.students.length,3);
  assert.doesNotMatch(JSON.stringify(p),/0111111111|0222222222|abc/);
});
test('room conflicts stay outside the plan and matching names alone cannot place anyone',async()=>{
  const name='طالب تجريبي';
  const p=await schoolList([{name,key:'01',classroom:'أول م 1'},{name,key:'02',classroom:''}],
    [{name,key:'01',studentIds:[],classroom:'أول م 2'},{name,key:'03',studentIds:[],classroom:'أول م 3'}]);
  assert.deepEqual(p.students.map(s=>s.issue),['تعارضت بيانات الطالب','تعذّر التحقق من الفصل']);
  assert.ok(p.partial);
});
test('class selectors use short natural order without changing room indices or stored full titles',async()=>{
  const full='المرحلة المتوسطة- الصف الأول المتوسط- مقررات العام الدراسي - أول م 2';
  const p=await schoolList([{name:'طالب',classroom:'أول م 2'}],[],['ثالث م 1','أول م 10','أول م 1',full,'ثاني م 2']);
  assert.equal(p.rooms[0].full,full);
  assert.deepEqual(E.orderedRooms(p.rooms).map(r=>r.name),['أول م 1','أول م 2','أول م 10','ثاني م 2','ثالث م 1']);
  assert.equal(p.rooms[p.students[0].r].name,'أول م 2');
  assert.equal(E.short(full),'أول م 2');
});
function plan(){
  return {stage:1,school:'تجربة',year:'1448',roles:[],first:100,special:[],places:[],match:true,perRoom:1,reserve:1,
    rooms:['الأول','الثاني'].map((grade,id)=>({name:grade,id,grade})),
    students:Array.from({length:60},(_,id)=>({id,r:id%2,name:'طالب '+id})),
    teachers:Array.from({length:9},(_,id)=>({id,name:'معلم '+id,off:[],links:[],courses:id===0?'علوم، رياضيات':''})),
    dates:[{date,periods:[{start:'07:30',end:'09:00',subjects:{الأول:'علوم',الثاني:'لغة عربية'}}]}]};
}
function pages(p,key){
  const groups=E.group(p);
  return ExamPrint.pages(p,groups,E.duty(p,groups),key);
}
test('legacy and multi-counselor plans fill only the official rapporteur field',()=>{
  const p=plan();
  p.roles[4]='أحمد الأول';p.roles[5]='رائد النشاط';
  const sheet=()=>pages(p,1)[0].fields.map(f=>f.text);
  assert.ok(sheet().includes('أحمد الأول'));
  p.extraCounselors=['محمد الثاني','علي الثالث'];
  p.counselorIndex=1;
  assert.ok(sheet().includes('محمد الثاني')&&!sheet().includes('أحمد الأول'));
  p.counselorIndex='all';
  assert.ok(sheet().includes('أحمد الأول، محمد الثاني، علي الثالث'));
  assert.ok(sheet().includes('رائد النشاط'));
  assert.equal(pages(p,1).length,2);
  assert.equal(E.counselors(JSON.parse(JSON.stringify(p))),E.counselors(p));
  p.extraCounselors.push('احمد الأول');
  assert.throws(()=>E.counselors(p),/تكرّر/);
});
test('grading and both printed forms keep each subject within its grade',()=>{
  const p=plan();
  p.rooms.push({name:'أول ث 1',grade:''},{name:'أول م 2',grade:'الأول'});
  p.dates[0].periods[0].subjects.الثاني='علوم';
  [22,18,18,24,10,12].forEach((weeklyLoad,i)=>{
    Object.assign(p.teachers[i],{weeklyLoad,links:[{r:i===4?2:i%2,subject:'علوم'}]});
  });
  p.teachers[0].links.push({r:3,subject:'علوم'});
  p.teachers[1].exempt=true;p.teachers[5].manual=true;
  const teams=E.grading(p);
  assert.deepEqual(teams.map(t=>t.grade),['الأول','الثاني']);
  assert.deepEqual(teams.map(t=>t.reviewer.id),[2,1]);
  assert.deepEqual(teams.map(t=>t.graders.map(t=>t.id)),[[0],[3]]);
  assert.deepEqual(teams.map(t=>t.teachers.map(t=>t.id)),[[0,2],[1,3]]);
  for(const k of [6,42]){
    const list=pages(p,k);
    assert.equal(list.length,2);
    for(const [i,sheet] of list.entries()){
      const texts=sheet.fields.map(f=>f.text);
      assert.ok(texts.includes(k===6?'علوم ('+teams[i].grade+')':teams[i].grade+' المتوسط'));
      for(const t of p.teachers){
        assert.equal(texts.some(v=>v.startsWith(t.name)),teams[i].teachers.includes(t));
      }
      if(k===42)assert.deepEqual(texts.filter(v=>v.includes('(مراجع)')),[teams[i].reviewer.name+' (مراجع)']);
    }
  }
  p.teachers[3].weeklyLoad=13;
  assert.deepEqual(E.grading(p).map(t=>t.reviewer.id),[2,3]);
});
test('only direct subject and grade assignments qualify even after editing a stage-wide course list',()=>{
  const p=plan();
  const link=(r,subject)=>({r,subject});
  Object.assign(p.teachers[0],{links:[link(0,'علوم'),link(1,'لغة عربية')],weeklyLoad:17});
  Object.assign(p.teachers[1],{links:[link(0,'علوم')],edited:true,courses:'علوم، لغة عربية'});
  Object.assign(p.teachers[2],{links:[link(1,'علوم'),link(0,'لغة عربية')],weeklyLoad:2});
  Object.assign(p.teachers[3],{edited:true,courses:'علوم، لغة عربية',weeklyLoad:1});
  const [a,b]=E.grading(p);
  assert.ok(a.reason&&b.reason);
  assert.equal(a.reviewer,null);assert.equal(b.reviewer,null);
  assert.deepEqual(b.graders.map(t=>t.id),[0]);
  p.teachers[1].weeklyLoad=15;
  assert.equal(E.grading(p)[0].reviewer.id,1);
  assert.equal(E.grading(p)[1].reviewer,null);
  p.teachers[0].links.pop();
  assert.equal(E.grading(p)[1].teachers.length,0);
  assert.ok(!pages(p,42)[1].fields.some(f=>f.text.includes('معلم ')));
});
test('a teacher covering both grades can review either, rotating equal loads and deduplicating repeated exams',()=>{
  const p=plan();
  p.dates[0].periods[0].subjects.الثاني='علوم';
  p.dates.push({...p.dates[0],date:'2026-12-28'});
  for(const t of p.teachers.slice(0,2)){
    t.links=[{r:0,subject:'علوم'},{r:1,subject:'علوم'}];
    t.weeklyLoad=16;
  }
  assert.deepEqual(E.grading(p).map(t=>t.reviewer.id),[0,1]);
  assert.equal(pages(p,42).length,2);
});
test('school week and grade labels',()=>{
  assert.deepEqual(E.dates('2026-12-31',2),['2026-12-31','2027-01-03']);
  assert.equal(E.grade('الصف الأول المتوسط - أول م ١',1),'الأول');
  assert.equal(E.grade('ثاني م ٢',2),'');
  assert.equal(E.grade('الصف الخامس الابتدائي - ٥ / ١',0),'الخامس');
});
test('Hijri dates keep year first and exam durations reflect each period',()=>{
  const p=plan();
  const examples=[['07:45','ربع ساعة'],['08:00','نصف ساعة'],['08:15','ثلاثة أرباع ساعة'],['08:30','ساعة'],['08:45','ساعة وربع'],['09:00','ساعة ونصف'],['09:30','ساعتان'],['09:50','ساعتان و20 دقيقة'],['10:30','ثلاث ساعات']];
  for(const [end,label] of examples){
    p.dates[0].periods[0].end=end;
    const daily=pages(p,25)[0].fields;
    assert.equal(daily.find(f=>f.x===181).text,'1448/07/18 هـ');
    assert.equal(daily.find(f=>f.x===219).text,label);
    assert.ok(pages(p,9)[0].fields.some(f=>f.text===label));
  }
  assert.ok(pages(p,'reserve')[0].rows.flatMap(r=>r.cells).some(f=>f.text==='1448/07/18 هـ'));
  assert.ok(pages(p,11)[0].fields.some(f=>f.text==='07:30'));
});
test('special committees follow normal ones, no duplicate students or seats',()=>{
  const p=plan();p.special=['أ','ب'];p.students[0].special=1;p.students[1].special=0;
  const groups=E.group(p);
  assert.deepEqual(groups.map(g=>[g.n,g.members.length]),[[1,29],[2,29],[3,1],[4,1]]);
  assert.equal(new Set(groups.flatMap(g=>g.members.map(s=>s.id))).size,60);
  assert.equal(groups.at(-1).members[0].seat,159);
  p.students[1].id=0;assert.throws(()=>E.group(p));
});
test('mixed groups respect capacity, one envelope per grade and room',()=>{
  const p={...plan(),mix:true,count:3,capacity:19};
  assert.throws(()=>E.group(p));p.capacity=20;
  assert.deepEqual(E.group(p).map(g=>g.members.length),[20,20,20]);
  const list=pages(p,21);assert.equal(list.length,6);
  assert.ok(list.every(a=>a.fields.some(f=>f.x===85&&f.text==='10')));
});
test('teacher restrictions apply all day, reserve must be explicitly allowed',()=>{
  const p=plan();p.teachers=p.teachers.slice(0,5);
  p.teachers[1].off=[date];p.teachers[2].exempt=true;
  p.dates[0].periods.push({start:'10:00',end:'11:00',subjects:{الأول:'دين',الثاني:'دين'}});
  const run=()=>E.duty(p,E.group(p));
  for(const r of run())assert.deepEqual(r.reserve,[]);
  p.allowReserve=true;
  for(const r of run()){
    assert.deepEqual(r.reserve,['معلم 0']);
    assert.deepEqual(r.jobs.flatMap(j=>j.staffIds).sort(),[3,4]);
  }
});
test('page breaks and separate daily reserve sheets even in full exports',()=>{
  const p=plan();p.reserve=4;
  assert.equal(pages(p,23).length,4);
  assert.equal(pages(p,25).length,1);
  assert.equal(pages(p,'reserve').length,1);
  const all=pages(p,'all'),daily=all.filter(a=>a.n===29);
  assert.equal(daily.length,1);
  assert.equal(all.filter(page=>page.kind==='reserve').length,1);
  for(const page of daily)assert.notEqual(page.fields.some(f=>f.x===134),page.fields.some(f=>f.x===136));
  assert.deepEqual(all.filter(a=>[14,15,16].includes(a.n)).map(a=>a.n),[15]);
  assert.equal(all.filter(a=>a.n===50).length,1);
  assert.ok(all.find(a=>a.n===15).fields.some(f=>f.text==='علوم'));
  assert.equal(new Set(all.map(a=>a.n)).size,53);
});
test('all eligible teachers go to reserve, ignoring legacy limits and numbering across pages',()=>{
  const p=plan();p.reserve=0;
  for(let id=9;id<27;id++)p.teachers.push({id,name:'معلم '+id,links:[],off:[]});
  p.teachers[26].off=[date];p.teachers[25].exempt=true;
  for(const allow of [false,true]){
    p.allowReserve=allow;
    const [r]=E.duty(p,E.group(p)),main=r.jobs.flatMap(j=>j.staffIds);
    assert.equal(r.reserveIds.length,allow?23:22);
    assert.equal(r.reserveIds.includes(0),allow);
    assert.ok(r.reserveIds.every(id=>id<25&&!main.includes(id)));
    const sheets=pages(p,'reserve');
    const rows=sheets.flatMap(pg=>pg.rows).filter(row=>row.cells[2]?.text==='احتياط');
    assert.deepEqual(rows.map(row=>row.cells[1].text),r.reserve);
    assert.deepEqual(rows.map(row=>+row.cells[0].text),r.reserve.map((_,i)=>i+1));
    const totals=sheets.flatMap(pg=>pg.rows).filter(row=>row.cells[0].text==='إجمالي معلمي الاحتياط');
    assert.equal(totals.length,1);
    assert.equal(+totals[0].cells[1].text,r.reserve.length);
    assert.ok(totals[0].cells[3].text.includes(r.start+' – '+r.end));
  }
});
test('no reserve pages if zero, long rosters and dates span pages',()=>{
  const p={...plan(),mix:true,count:20,capacity:3,reserve:0};
  p.dates.push({...p.dates[0],date:'2027-01-03'});
  assert.equal(pages(p,'reserve').length,0);
  assert.equal(pages(p,25).length,4);
  assert.equal(pages(p,11).length,2);
});
test('collection deduplicates by identity and omits school links and student identifiers',async()=>{
  const school={loadTeachers:async()=>({teachers:[{name:'معلم'}],schoolName:'مدرسة'})};
  const row={name:'طالب',key:'internalKey',classroom:'أول م 1'};
  const data={listLoginStudents:async()=>({records:[row,row,{...row,key:'second'}]}),listPlanClasses:async()=>({records:[{name:row.classroom}]}),
    listSubjectClasses:async()=>[1,2].map(i=>({name:row.classroom,daysRead:new Set([0,1,2,3,4]),slots:new Map(['0:0','1:'+i].map(slot=>[slot,{subject:'علوم',teacher:'معلم'}]))}))};
  const p=await E.collect(school,data,'s',new AbortController().signal,()=>{});
  assert.equal(p.students.length,2);
  assert.equal(p.teachers[0].weeklyLoad,3);
  assert.deepEqual(p.teachers[0].links,[{r:0,subject:'علوم',slots:['0:0','1:1','1:2']}]);
  assert.ok(!JSON.stringify(p).includes('internalKey'));
});
test('one question preparation assignment per teacher, summed across parallel classes of a grade',()=>{
  const p=plan();
  p.rooms.push({name:'أول م ٢',grade:'الأول'});
  p.dates[0].periods[0].subjects.الثاني='علوم';
  p.dates[0].periods.push({start:'10:00',end:'11:00',subjects:{الأول:'رياضيات'}});
  p.teachers[0].links=[
    {r:1,subject:'علوم',slots:['0:0','0:1','0:2']},
    {r:0,subject:'علوم',slots:['1:1','1:2']},
    {r:2,subject:'علوم',slots:['2:0','2:1']},
    {r:0,subject:'رياضيات',slots:['3:0','3:1']}
  ];
  const {tasks,uncovered}=E.questionAssignments(p);
  assert.deepEqual(tasks,[{name:'معلم 0',id:0,grade:'الأول',subject:'علوم',load:4}]);
  assert.equal(uncovered.length,2);
  for(const key of [7,8]){
    const text=pages(p,key).flatMap(page=>page.fields.map(f=>f.text));
    assert.equal(text.filter(v=>v==='علوم').length,1);assert.ok(!text.includes('رياضيات'));
  }
  assert.ok(pages(p,17)[0].fields.some(f=>f.text==='رياضيات'));
  const old=structuredClone(p);
  old.teachers[0].links.forEach(l=>delete l.slots);
  assert.equal(E.questionAssignments(old).unresolved.length,1);
  assert.equal(E.restoreLoads(old,p),4);
  assert.deepEqual(E.questionAssignments(old).tasks,tasks);
});
test('balance reassigns an earlier session when later days have limited staff',()=>{
  const p=plan();p.teachers=p.teachers.slice(0,4);p.match=false;p.reserve=0;
  p.dates.push({...p.dates[0],date:'2026-12-28'});
  p.teachers[2].off=['2026-12-28'];p.teachers[3].off=['2026-12-28'];
  const runs=E.duty(p,E.group(p));
  assert.deepEqual(E.dutyTotals(p,runs).map(x=>x.main),[1,1,1,1]);
  assert.deepEqual(runs[0].jobs.flatMap(j=>j.staffIds).sort(),[2,3]);
});
test('both reserve and invigilation rotate without double booking',()=>{
  const p=plan();p.match=false;
  p.dates=E.dates(date,9).map(date=>({date,periods:p.dates[0].periods}));
  const runs=E.duty(p,E.group(p));
  for(const r of runs)assert.equal(new Set([...r.reserveIds,...r.jobs.flatMap(j=>j.staffIds)]).size,9);
  for(const t of E.dutyTotals(p,runs)){assert.equal(t.main,2);assert.equal(t.reserve,7)}
});
test('form 18 uses the optional delivery date on each page and no assumed day',()=>{
  const p=plan();
  p.teachers=Array.from({length:32},(_,id)=>({...p.teachers[1],id}));
  assert.equal(pages(p,18)[0].fields.find(f=>f.x===219).text,'1448/__/__ هـ');
  p.recordsDate=date;
  assert.deepEqual(pages(p,18).map(page=>page.fields.filter(f=>f.text==='1448/07/18 هـ').length),[26,6]);
});
test('form 17 follows all actual courses even without a scheduled exam',()=>{
  const p=plan();
  p.rooms.push({id:2,name:'أول م 2',grade:'الأول'},{id:3,name:'ثاني ث 1',grade:'',track:'عام'});
  p.teachers[0].exempt=true;
  p.teachers[0].links=['التفكير الناقد','الفنية','المهارات','البدنية','الرقمية'].map(subject=>({r:0,subject}));
  p.teachers[0].links.push({r:2,subject:'الفنية'},{r:1,subject:'الفنية'});
  p.teachers[1].links=[{r:3,subject:'مهارات البحث'}];
  p.teachers[2].manual=true;p.teachers[2].links=[{r:0,subject:'إضافي'}];
  const list=pages(p,17);
  assert.equal(list.length,3);
  assert.equal(list.flatMap(page=>page.fields).filter(f=>f.text==='الفنية').length,2);
  assert.ok(list[2].fields.some(f=>f.text==='مهارات البحث'));
  assert.ok(list[2].fields.some(f=>f.text==='الثاني ثانوي'));
  assert.ok(!list.flatMap(page=>page.fields).some(f=>f.text==='إضافي'));
});
test('records use the selected exam and the latest input without leaking names between forms',()=>{
  const p=plan(),groups=E.group(p),runs=E.duty(p,groups);
  const current={};
  for(const k of [30,35]){
    const id=JSON.stringify([k,date,0,'الأول','علوم']);
    const print=()=>ExamPrint.pages(p,groups,runs,k,new Map([[id,current]]),id)[0];
    current['اسم الطالب']='طالب أول';
    assert.ok(print().fields.some(f=>f.text==='طالب أول'));
    current['اسم الطالب']='طالب ثان';
    const page=print();
    assert.equal(page.examDate,date);
    assert.ok(page.fields.some(f=>f.text==='طالب ثان'));
    assert.ok(!page.fields.some(f=>f.text==='طالب أول'));
    current['اسم الطالب']='';
    assert.ok(!print().fields.some(f=>f.text==='طالب ثان'));
  }
});
test('opening minutes have exactly one grade and one subject per sheet, in the right period',()=>{
  const p=plan();
  p.dates[0].periods.push({start:'10:00',end:'11:00',subjects:{الأول:'علوم',الثاني:'علوم'}});
  const sheets=pages(p,27);
  assert.deepEqual(sheets.map(page=>page.fields.filter(f=>[138,66].includes(f.x)).map(f=>f.text)),[
    ['علوم','الأول المتوسط'],['لغة عربية','الثاني المتوسط'],['علوم','الأول المتوسط'],['علوم','الثاني المتوسط']
  ]);
  assert.deepEqual(sheets.map(page=>page.fields.find(f=>f.x===138).y),[118.5,118.5,314,314]);
  assert.equal(pages(p,'all').filter(page=>page.n===31).length,4);
});

test('course declarations omit activity periods without removing academic courses or changing the timetable',()=>{
  const p=plan(),links=['نشاط','النشاط','(نشاط)','حصة النشاط','نشاط طلابي','النشاط المدرسي'].map(subject=>({r:0,subject}));
  p.teachers[0].links=[...links,{r:0,subject:'العلوم'}];
  p.teachers[1].links=links.slice(0,3);
  p.teachers=p.teachers.slice(0,2);
  const before=structuredClone(p.teachers);
  assert.deepEqual(E.courseDeclarations(p).map(t=>t.rows.map(r=>r.subject)),[['العلوم']]);
  assert.deepEqual(p.teachers,before);
});
test('basic stages omit stale track values from committee lists and declarations',()=>{
  for(const stage of [0,1,2]){
    const p=plan();p.stage=stage;
    p.teachers[0].links=[{r:0,subject:'علوم'}];
    p.rooms.forEach((r,i)=>{r.track='مسار تجريبي';r.grade=E.grades[stage][i%3]});
    for(const key of [17,23]){
      const list=pages(p,key);
      assert.ok(list.length);
      assert.equal(list.some(pg=>pg.fields.some(f=>f.text==='مسار تجريبي')),stage===2);
    }
  }
});

test('roll calls split mixed committees by grade, subject and period with an individual signature cell',()=>{
  const p=plan();
  Object.assign(p,{count:1,mix:true,capacity:60,places:['المكتبة']});
  p.dates[0].periods.push({start:'10:00',end:'11:00',subjects:{الأول:'علوم'}});
  const sheets=pages(p,'register');
  assert.equal(sheets.length,6);
  const cells=(pg,i)=>pg.rows[i].cells.map(c=>c.text);
  assert.deepEqual(cells(sheets[0],5),['اللجنة 1','المقر  المكتبة','عدد الطلاب  30']);
  assert.deepEqual(cells(sheets[2],6),['لغة عربية','الثاني المتوسط']);
  assert.equal(cells(sheets[4],7)[2],'الفترة 2');
  for(const [j,sheet] of sheets.entries()){
    const rows=sheet.rows.slice(10,-2);
    assert.equal(rows.length,j%2?8:22);
    assert.equal(sheet.rows[9].cells.at(-1).text,'توقيع الطالب');
    for(const row of rows){
      assert.equal(row.cells.at(-1).text,'');
      assert.equal(row.cells[3].text,j===2||j===3?'الثاني':'الأول');
    }
  }
});
test('labels and doors preserve the assigned seats of each committee, including special ones',()=>{
  const p=plan();
  p.special=['المكتبة'];p.students[0].special=0;
  const groups=E.group(p),labels=pages(p,'labels'),doors=pages(p,'doors');
  assert.equal(doors.length,3);
  assert.equal(labels.length,5);
  const seats=labels.flatMap(l=>l.rows.filter(r=>r.height===26).flatMap(r=>r.cells.filter(c=>c.size===16).map(c=>Number(c.text))));
  assert.deepEqual(seats,groups.flatMap(g=>g.members.map(m=>m.seat)));
  assert.deepEqual(doors[2].rows[9].cells.map(c=>c.text),['المكتبة','1']);
  const pack=ExamPrint.pages(p,[groups[2]],E.duty(p,groups),'pack');
  assert.deepEqual(pack.map(pg=>pg.kind),['summary','register','labels','doors']);
  const summary=pack[0].rows;
  const header=summary.findIndex(row=>row.cells[0].text==='اللجنة');
  assert.deepEqual(summary[header].cells.map(c=>c.text),['اللجنة','المقر','أول رقم','آخر رقم','الطلاب']);
  const seat=String(groups[2].members[0].seat);
  assert.deepEqual(summary[header+1].cells.map(c=>c.text),['اللجنة 3','المكتبة',seat,seat,'1']);
  for(const page of [...pack,...labels,...doors]){
    assert.ok(page.rows.every(r=>r.cells.reduce((a,c)=>a+c.width,0)===100));
    assert.ok(page.rows.reduce((a,r)=>a+r.height,0)<page.h);
  }
});

test('form 3 keeps only the school header once even when multiple committees have names',()=>{
  const p=plan();
  p.roles=E.roles.map((_,i)=>'مسؤول '+i);
  p.term='الأول';p.round='الأول';
  p.teachers[0].links=[{r:0,subject:'علوم'}];
  p.teachers[1].links=[{r:1,subject:'لغة عربية'}];
  for(const key of [3,'all']){
    const forms=pages(p,key).filter(page=>page.n===5);
    assert.equal(forms.length,1);
    assert.deepEqual(forms[0].fields.map(f=>f.text),[p.school,'1448 هـ',p.term,p.round]);
  }
});
test('chair uses the most subject periods in that grade, reviewer comes last across pages',()=>{
  const p=plan();
  [2,1,5,4,3].forEach((n,id)=>Object.assign(p.teachers[id],{weeklyLoad:id+6,links:[{r:0,subject:'العلوم',slots:Array.from({length:n},(_,i)=>'0:'+i)}]}));
  p.teachers[5].links=[{r:1,subject:'علوم',slots:Array(8).fill(1)}];
  const [team]=E.grading(p);
  assert.equal(team.chair.id,2);
  assert.equal(team.chairLoad,5);
  assert.equal(team.reviewer.id,0);
  for(const k of [4,6])assert.ok(pages(p,k)[0].fields.some(f=>f.text==='معلم 2'));
  const rows=pages(p,42).flatMap(pg=>pg.fields.filter(f=>f.x===306));
  assert.equal(rows.length,5);
  assert.equal(rows.at(-1).text,'معلم 0 (مراجع)');
  assert.equal(rows.at(-1).y,162.15);
});
test('form 39 numbers active committees sequentially but preserves their numbers and candidates',()=>{
  const p=plan();
  Object.assign(p,{mix:true,count:60,capacity:1});
  const list=pages(p,39);
  assert.equal(list.length,4);
  const fields=list.slice(2).flatMap(pg=>pg.fields);
  assert.deepEqual(fields.filter(f=>f.x===379.5).map(f=>+f.text),Array.from({length:30},(_,i)=>i+1));
  assert.deepEqual(fields.filter(f=>f.x===345).map(f=>+f.text),Array.from({length:30},(_,i)=>i+31));
  assert.deepEqual(fields.filter(f=>f.x===300&&f.y===466).map(f=>+f.text),[22,8]);
});
test('form 38 uses the current exam dates and unnumbered subjects even after rescheduling',()=>{
  const p=plan(),groups=E.group(p),previous=E.duty(p,groups);
  const period=p.dates[0].periods[0];
  p.dates=[
    {date:'2030-01-08',periods:[period,{...period,subjects:{الأول:'اللغة العربية'}}]},
    {date:'2030-01-10',periods:[{...period,subjects:{الأول:'الرياضيات'}}]},
    {date:'2030-01-13',periods:[{...period,subjects:{الأول:'اللغة الإنجليزية'}}]}
  ];
  const [first,second,next]=ExamPrint.pages(p,groups,previous,38);
  const dates=p.dates.map(d=>ExamPrint.hijri(d.date));
  for(const page of [first,second]){
    assert.equal(page.examDate,p.dates[0].date);
    assert.deepEqual(page.fields.filter(f=>f.y===128.5).map(f=>f.text),['1',dates[0],dates[1]]);
    assert.deepEqual(page.rows[1].cells.slice(2).map(c=>c.text),['','',dates[0],'',dates[1]]);
    assert.deepEqual(page.rows[2].cells.slice(1).map(c=>c.text),['المادة','','','علوم','اللغة العربية','','الرياضيات']);
  }
  assert.deepEqual(next.fields.filter(f=>f.y===128.5).map(f=>f.text),['2',dates[2],dates[2]]);
  assert.equal(next.rows[2].cells[2].text,'اللغة الإنجليزية');
});
test('scheduled dates drive the week, attendance, every assigned observer and daily records',()=>{
  const p=plan();
  p.dates=[{date:'2030-01-06',periods:p.dates[0].periods},{date:'2030-01-16',periods:[{start:'08:00',end:'09:00',subjects:{الأول:'الرياضيات'}}]}];
  const runs=E.duty(p,E.group(p)),dates=p.dates.map(d=>ExamPrint.hijri(d.date));
  assert.deepEqual(runs.map(r=>r.jobs.map(j=>j.subject)),[['علوم','لغة عربية'],['الرياضيات']]);
  assert.ok(runs.every(r=>r.jobs.every(j=>j.names.length===1&&j.names[0])));
  for(const k of [25,26,35,36,41]){
    const fields=pages(p,k).flatMap(pg=>pg.fields);
    for(const d of dates)assert.ok(fields.some(f=>f.text===d),k+' '+d);
  }
  const call=E.rollCalls(p,E.group(p),runs)[0];
  p.rollDates={[call.id]:'2030-01-07'};
  const changed=ExamPrint.hijri('2030-01-07');
  for(const k of [38,'register'])assert.ok(pages(p,k).some(pg=>pg.rows.some(row=>row.cells.some(c=>c.text===changed))));
  assert.ok(!pages(p,41).some(pg=>pg.fields.some(f=>f.text===changed)));
  p.rollDates[call.id]='2030-01-16';
  assert.throws(()=>pages(p,38),/تعارض/);
});

test('restore the third teacher of a parallel class and put the lowest weekly load last in form 42',()=>{
  const p=plan();
  p.rooms=[{id:0,name:'ثالث م 1',grade:'الثالث'},{id:1,name:'ثالث م 2',grade:'الثالث'},{id:2,name:'ثالث م 3',grade:''}];
  p.dates[0].periods[0].subjects={الثالث:'اللغة العربية'};
  [17,13,15].forEach((weeklyLoad,id)=>Object.assign(p.teachers[id],{
    weeklyLoad,exempt:id===2,edited:id===1,courses:'التربية الفنية',
    links:[{r:id,subject:'لغة عربية',slots:Array.from({length:id+2},(_,j)=>'1:'+j)}]
  }));
  const old=structuredClone(p);old.teachers[2].links=[];
  assert.equal(E.grading(old)[0].teachers.length,2);
  assert.equal(E.restoreLoads(old,p),1);
  assert.equal(E.restoreLoads(old,p),0);
  const [team]=E.grading(old);
  assert.equal(team.teachers.length,3);
  assert.equal(team.chair.id,2);
  assert.equal(team.reviewer.id,1);
  const names=pages(old,42)[0].fields.filter(f=>f.x===306);
  assert.deepEqual(names.map(f=>f.text),['معلم 0 (مصحح)','معلم 2 (مصحح)','معلم 1 (مراجع)']);
});

test('form 20 leaves the teacher field empty while form 19 still lists authors',()=>{
  const p=plan();p.teachers[0].links=[{r:0,subject:'علوم',slots:['0:2']}];
  assert.ok(pages(p,19)[0].fields.some(f=>f.text===p.teachers[0].name));
  for(const page of pages(p,20))assert.ok(!page.fields.some(f=>f.x===146&&f.y===347));
});
