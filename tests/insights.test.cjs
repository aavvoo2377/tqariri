const test=require('node:test'),assert=require('node:assert/strict');
require('../noor-insights.js');
require('../school-insights.js');
require('../timetable-engine.js');
global.XLSX=require('../vendor/sheetjs/xlsx.full.min.js');
const N=TaqareeriNoorInsights,M=TaqareeriInsights;
const key=v=>String(v||'').trim();
function mark(a,b,missing=[],away=false,room='1'){
  return N.readRecord(key,{leafLabels:['','أ (60)','ب (40)'],subject:'علوم'},['أ',a,b,'001'],['اسم الطالب','','','رقم الطالب'],[1,2],'أول',room,'أ',away,missing);
}
test('zero, absent, unknown and blank are distinct',()=>{
 const data=[mark('0','0'),mark('','',[],true),mark('—','20'),mark('','24',['أ'])];
 const report=N.analyze(data,'progress',50);
 assert.deepEqual(report.rows[0].slice(3),[6,1,1,'75%','ناقص']);
 assert.equal(report.risk,1);
 assert.equal(report.excluded,3);
});
test('only definite percentages enter averages and risk threshold is strict',()=>{
 const data=[mark('60','40'),mark('20','30'),mark('9','40'),mark('61','20'),mark('20','30',[],false,'2')];
 assert.deepEqual(N.analyze(data,'mean',50).rows[0].slice(3),[3,66.33,100,49,1,0,0,0,2]);
 assert.equal(N.analyze(data,'risk',50).rows.length,1);
 assert.equal(N.analyze(data,'mean',50).rows.length,2);
});
test('Word has RTL table, landscape and escaped Arabic',()=>{
 const bytes=N.documentBytes('علوم','اسم','ملاحظة',['م','الاسم'],[[1,'أ < ب & ج']],'landscape');
 const zip=XLSX.CFB.read(new Uint8Array(bytes),{type:'buffer'});
 const xml=new TextDecoder().decode(XLSX.CFB.find(zip,'/word/document.xml').content);
 assert.match(xml,/bidiVisual/);assert.match(xml,/landscape/);assert.match(xml,/أ &lt; ب &amp; ج/);
});
const state={schoolId:'s',schoolName:'مدرسة',schema:1,days:['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس'],periods:7,effectiveDate:'2026-12-20',
 teachers:[{id:'t',name:'أحمد',duties:0}],rooms:[{id:'r',name:'أول أ'}],courses:[{id:'c',subject:'علوم',teacherId:'t',roomId:'r',count:1,enabled:true}],lessons:[]};
const row=['الأحد','1','أول أ','علوم','أحمد','أول'], school={ordinals:['الأولى'],breakPeriod:()=>false};
test('draft only; reject missing, ambiguous and duplicate slots',()=>{
 assert.equal(M.transfer(state,[row],school).lessons.length,1);
 assert.equal(state.lessons.length,0);
 assert.throws(()=>M.transfer(state,[],school));
 assert.throws(()=>M.transfer({...state,teachers:[...state.teachers,{name:'أحمد',id:'t2',duties:0}]},[row],school));
 assert.throws(()=>M.transfer({...state,courses:[{...state.courses[0],count:2}]},[row,row],school));
});
test('one available substitute cannot cover two classes at once',()=>{
 global.TaqareeriTeacherAssignments={scopedTeacherId:t=>t.name};
 const rows=['a','b','c','d'].map((name,i)=>({name,days:[{periods:[i<2?{subject:'س'}:null,i>=2?{subject:'ص'}:null],error:i===3?'unread':''}]}));
 const result=M.allocate(rows,new Set([0,1]),0,null,rows,school,'s');
 assert.deepEqual(result.map(x=>x[4]),['c','يحتاج تحديد بديل']);
});

test('summary relay rejects wrong school, second scope, unrelated tabs and revoked sharing',async()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 let route,source,action,now=0;
 const buttons={},box={append(){}};
 const chrome={runtime:{id:'test',onMessage:{addListener:f=>source=f}},storage:{session:{get:async()=>({})}},
   tabs:{query:async()=>[{id:9,url:'https://noor.moe.gov.sa/Noor/Home.aspx'}],
    sendMessage:async(id,m)=>new Promise(reply=>source(m,{id:'test'},reply)),onRemoved:{addListener(){}},onUpdated:{addListener(){}}}};
 const ctx=vm.createContext({URL,chrome,location:{href:'home'},window:{addEventListener(){}},Date:class extends Date{static now(){return now}},setTimeout(){}});
 vm.runInContext(fs.readFileSync(require.resolve('../noor-insights.js'),'utf8'),ctx);
 ctx.TaqareeriNoorInsights.install({grades:box,attendance:box,exams:box,local:f=>f,button:(n,f)=>buttons[n]={click:f,dataset:{},remove(){}},
   results:{prepend:b=>action=b},show(){},notify(){},key,student:/الطالب/,grade:/الصف/,section:/الفصل/,
   headerOptions:{school:'المثال'},reportFromNoor:async()=>({headings:['الطالب','التاريخ','الحاله','رقم الهويه'],rows:[['شخص','2026-12-20','غياب','123']]})});
 chrome.runtime.onMessage.addListener=f=>route=f;
 vm.runInContext(fs.readFileSync(require.resolve('../noor-placement-bridge.js'),'utf8'),ctx);
 await buttons['تحليل الغياب'].click();action.click();
 const pull=(scope,school='المثال',url='https://schools.madrasati.sa/')=>new Promise(reply=>route({type:'tq:summary',school,scope},{frameId:0,tab:{id:8},url},reply));
 assert.equal((await pull('a','غيرها')).ok,false);
 assert.equal((await pull('a','المثال','https://example.org')).ok,false);
 const result=await pull('a');
 assert.equal(result.reports.attendance.data.total,1);
 assert.equal(JSON.stringify(result).includes('شخص'),false);
 assert.equal((await pull('b')).ok,false);
 action.click();
 assert.equal((await pull('a')).ok,false);
 await buttons['تحليل الغياب'].click();action.click();now=3600001;
 assert.equal((await pull('a')).ok,false);
});

test('late cover is manual only and absent or excluded staff never appear',()=>{
 global.TaqareeriTeacherAssignments={scopedTeacherId:t=>t.name};
 const rows=['a','b','c','d'].map((name,i)=>({name,days:[{periods:[i>=2?{}:null,i<2?{}:null,null]}]}));
 const result=M.allocate(rows,new Set([0,1]),0,null,rows,school,'s',new Set([0,1,2]));
 assert.equal(result.length,2);
 for(const item of result){assert.equal(item.i,undefined);assert.deepEqual(item.candidates,[2]);}
});

test('second standby in a day is available manually only',()=>{
 global.TaqareeriTeacherAssignments={scopedTeacherId:t=>t.name};
 const rows=[{name:'a',days:[{periods:[{},{},null]}]},{name:'b',days:[{periods:[null,null,{}]}]}];
 const result=M.allocate(rows,new Set([0]),0,null,rows,school,'s');
 assert.deepEqual(result.map(x=>x.i),[1,undefined]);
 assert.deepEqual(result[1].candidates,[1]);
});

test('assignment matching accepts unique first and last names and guards collisions',()=>{
 const a={name:'تركي عبدالله العسيري'},b={name:'تركي أحمد العسيري'};
 const single=M.assignmentLookup([a]);
 assert.equal(single('تركي العسيري'),a);
 assert.equal(single('تركي القرشي'),undefined);
 assert.equal(single('محمد العسيري'),undefined);
 const both=M.assignmentLookup([a,b]);
 assert.equal(both('تركي العسيري'),null);
 assert.equal(both('تركي أحمد العسيري'),b);
});

test('manager counts activity once even when marked unprepared',()=>{
 const rows=[{subject:'(نشاط)'},{subject:'غير متاحة',calendarSubject:'حصة النشاط الطلابي'},{title:'النشاط المدرسي'},{subject:'علوم',title:'نشاط عملي في العلوم'}];
 assert.deepEqual(rows.map(r=>M.managerPrepared({...r,state:'unprepared'})),[true,true,true,false]);
 assert.equal(M.managerPrepared({state:'sync'}),true);
});
