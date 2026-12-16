'use strict';
let port;
const $=id=>document.getElementById(id);
const controls=['name','dept','principal','students','teachers'], fields=['person','detail','day','target'];
let schools=[],sid=0,school={},catalog={},page='admin',group='الكل',current,dirty=false,timer;
const paper=$('paper'),nav=[...document.querySelectorAll('nav button')];
function note(msg){$('notice').textContent=msg;$('notice').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('notice').hidden=true,3800)}
function choices(el,pairs){el.replaceChildren(...pairs.map(([v,t])=>new Option(t,v)))}
// Memory only. Each draft belongs to the lifetime of this forms frame.
const drafts=new Map();
function remember(){
 if(!current||!dirty)return;
 drafts.set(current.id,{nodes:[...paper.childNodes],inputs:fields.map(k=>$(k).value),orientation:$('orientation').value});
}
function restore(){
 const d=drafts.get(current.id);
 if(!d)return;
 $('target').value=d.inputs[3];people();
 fields.forEach((k,i)=>$(k).value=d.inputs[i]);
 $('orientation').value=d.orientation;
 paper.replaceChildren(...d.nodes);dirty=true;updateLogo();setOrientation();refreshBindings();
}
function refreshBindings(){
 if(!current)return;
 if(!dirty){fill();return}
 const original=[...paper.childNodes];
 fill();
 const fresh=new Map([...paper.querySelectorAll('[data-bind]')].map(e=>[e.dataset.bind,e]));
 const meta=paper.querySelector('.meta');
 paper.replaceChildren(...original);
 for(const el of paper.querySelectorAll('[data-bind]')){
  const next=fresh.get(el.dataset.bind);
  if(el.textContent===el.dataset.initial){
   if(next)el.replaceWith(next);
   else if(el.classList.contains('meta'))el.remove();
  }
 }
 if(meta&&!paper.querySelector('.meta'))paper.querySelector('h2')?.after(meta);
 dirty=true;
}

function schoolForm(i){controls.forEach(k=>$(k).value=schools[i]?.[k]||'');$('profiles').value=i}
function initSchools(){choices($('profiles'),[...schools.map((s,i)=>[i,s.name||'المدرسة النشطة'])]);schoolForm(schools[sid]?sid:-1);$('org').textContent=school.name||'الإدارة المدرسية'}
$('profiles').onchange=e=>schoolForm(+e.target.value);

$('apply').onclick=()=>{
 const data=Object.fromEntries(controls.map(k=>[k,$(k).value.trim()]));
 if(!data.name)return note('أدخل اسم المدرسة');
 let i=+$('profiles').value;if(i<0)i=schools.length;
 schools[i]=data;sid=i;school=data;initSchools();note('تم اعتماد بيانات المدرسة');
};
let planForms=null,usingPlan=false;
const list=()=>usingPlan?planForms:Object.values(catalog).filter(d=>d.exam===(page==='exam'));
function go(p){
 remember();cancel();
 usingPlan=false;$('examSets').hidden=p!=='exam';
 $('classic').className='primary';$('plan').className='';
 dirty=false;page=p;group='الكل';$('query').value='';
 nav.forEach(x=>x.classList.toggle('active',x.dataset.page===page));
 $('heading').textContent=nav.find(x=>x.dataset.page===p).firstChild.nodeValue;
 for(const k of ['saved','school'])$(k).hidden=k!==p;
 $('library').hidden=$('actions').hidden=['saved','school'].includes(p);
 if(p==='school'){initSchools();requestNames('students');requestNames('teachers');progress()}else filters();
}
function setup(){nav.forEach((x,i)=>{x.onclick=()=>go(x.dataset.page);if(i<2)x.querySelector('b').textContent=Object.values(catalog).filter(d=>d.exam===!!i).length});
}
function filters(){
 $('tabs').replaceChildren(...['الكل',...new Set(list().map(d=>d.group))].map(g=>{
 let b=document.createElement('button');b.textContent=g;b.classList.toggle('active',g===group);
 b.onclick=()=>{remember();dirty=false;group=g;$('query').value='';filters()};return b}));
 search();
}
const norm=s=>s.replace(/[إأآ]/g,'ا').replace(/[ًٌٍَُِّْـ]/g,'').toLowerCase();
function search(){
 cancel();const q=norm($('query').value.trim());
 const rows=list().filter(d=>(group==='الكل'||d.group===group)&&norm(d.title+' '+d.id).includes(q));
 $('total').textContent=rows.length+' نموذج';
 $('results').replaceChildren(...rows.map(d=>{
   const item=document.createElement('button');
   item.textContent=d.title;
   item.title=d.title+' · '+d.id;
   item.dataset.key=d.id;
   item.onclick=()=>{
     if(current?.id===d.id)return;
     $('forms').value=d.id;
     $('forms').dispatchEvent(new Event('change'));
   };
   return item;
 }));
 $('results').scrollTop=0;
 if(!rows.length){
   $('results').textContent='لا توجد نتائج';
   $('forms').replaceChildren();
 }
 if(!rows.length){$('forms').add(new Option('لا توجد نتائج',''));paper.textContent='جرّب عبارة أخرى';current=null;$('actions').hidden=$('fill').disabled=$('reset').disabled=true;return}
 choices($('forms'),[['','اختر النموذج'],...rows.map(d=>[d.id,d.title+' · '+d.id])]); paper.textContent='اختر نموذجًا من القائمة لعرضه هنا';
}
$('query').oninput=()=>{remember();dirty=false;search()};
$('forms').onchange=()=>{remember();dirty=false;select()};
async function select(){cancel();const entry=list().find(x=>x.id===$('forms').value);if(!entry){paper.textContent='اختر نموذجًا من القائمة لعرضه هنا';return}$('heading').textContent=entry.title;
 for(const item of $('results').children)if(item.dataset.key===entry.id)item.setAttribute('aria-current','true');
 const token=serial;paper.textContent='جارٍ تجهيز النموذج…';try{const result=usingPlan?entry:await loadForm(entry);if(token!==serial)return;current=result;$('orientation').value='';paper.contentEditable='true';}catch{if(token===serial){paper.textContent='تعذر تحميل النموذج أو التحقق منه. أعد المحاولة.';$('again').hidden=false}return}
 $('actions').hidden=$('fill').disabled=$('reset').disabled=false;
 $('target').value=current.target||(current.group==='الطلاب'||['F056','F057','F060'].includes(current.id)?'طالب':current.group==='المعلمون'?'معلم':'عام');
 people();fill();restore();
}
let directory=[];
function people(keep=false){
 const type=$('target').value; $('fetchNames').hidden=!port||type==='عام';
 $('level').hidden=$('who').hidden=type==='عام';
 progress();if(!keep)$('person').value=$('detail').value='';
 if(type!=='عام'&&!keep)requestNames(type==='طالب'?'students':'teachers');
 directory=(school[type==='طالب'?'students':'teachers']||'').split(/\r?\n/).filter(Boolean).map(x=>x.split(/\s*[,،\t]\s*/));
 choices($('people'),directory.map(([n,d])=>[n+(d?' · '+d:''),n]));
}
$('person').oninput=()=>{let found=directory.find(([n,d])=>n+(d?' · '+d:'')===$('person').value);$('detail').value=found?.[1]||''};
$('target').onchange=()=>{people();refreshBindings()};
$('day').value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
function add(parent,tag,text){let el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
function fill(){
 if(!current)return;
 const person=$('target').value==='عام'?'':$('person').value.split(' · ')[0].trim(),detail=$('target').value==='عام'?'':$('detail').value,student=$('target').value==='طالب';
 const values={principal:school.principal,person,school_name:school.name,education_department:school.dept};
 const sub=s=>s.replace(/\{\{(\w+)\}\}/g,(_,k)=>values[k]||'………………');
 paper.replaceChildren();
 const mast=add(paper,'div','');mast.className='mast';
 const identity=add(mast,'div',['المملكة العربية السعودية','وزارة التعليم',''].join('\n'));
 identity.className='identity';
 add(identity,'span',school.dept||'إدارة التعليم ………………').className='department';identity.append('\n');
 add(identity,'span',school.name||schoolPlaceholder).className='school-name';
 const date=$('day').value;
 if(date){
  const d=new Date(date+'T12:00:00Z');
  const format=calendar=>new Intl.DateTimeFormat('ar-SA',{calendar,numberingSystem:'latn',timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'}).formatToParts(d).filter(x=>['day','month','year'].includes(x.type)).map(x=>x.value).join('/');
  add(mast,'div',format('islamic-umalqura')+' هـ\n'+format('gregory')+' م').className='form-date';
 }
 updateLogo();
 add(paper,'h2',current.title);
 const meta=[person&&$('target').value+' / '+person,detail,school.principal&&'مدير المدرسة / '+school.principal].filter(Boolean).join('     •     ');
 if(meta)add(paper,'div',meta).className='meta';
 setOrientation();
 let filled=false,tableIndex=0;
 for(const block of current.blocks){
 if(typeof block==='string'){add(paper,'p',sub(block));continue}
 let table=add(paper,'table',''),body=add(table,'tbody',''),headers={};
 block.forEach((row,i)=>{
 let tr=add(body,'tr','');
 row.forEach(([raw,w,h,col],j)=>{
 let text=sub(raw);
 const label=(row[j-1]?.[0]||'').replace(/[:/\s]+$/,'').trim();
 if(text)headers[col]=text;
 else if(/^(اسم )?المدرسة$/.test(label))text=school.name||'';
 else if(/^(اسم )?(مدير|قائد)ة? المدرسة$/.test(label))text=school.principal||'';
 else if(/^(إدارة التعليم|الإدارة التعليمية)$/.test(label))text=school.dept||'';
 else if(i>0&&!filled&&person&&/^(اسم الطالب|اسم المعلم|اسم الموظف|الاسم)$/.test(headers[col])){text=person;filled=true}
 else if(i===1&&detail&&['الفصل','الصف و الشعبة','المادة'].includes(headers[col]))text=detail;
 let td=add(tr,i?'td':'th',text);td.colSpan=w;td.rowSpan=h;
 })});
 layoutTable(table,block,tableIndex++);
 }
 for(const selector of ['.school-name','.form-date','.meta','p','th','td','.department']){
  paper.querySelectorAll(selector).forEach((el,i)=>{el.dataset.bind=selector+i;el.dataset.initial=el.textContent});
 }
 dirty=false;
}
paper.oninput=()=>{dirty=true;};
paper.onpaste=e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))};
paper.ondrop=e=>e.preventDefault();
$('fill').onclick=refreshBindings;
$('reset').onclick=()=>{drafts.delete(current.id);fill()};
function updateLogo(){
 const mast=paper.querySelector('.mast');
 if(!mast)return;
 mast.querySelector('.ministry-logo')?.remove();
 if(!$('logo').checked)return;
 const img=new Image();
 img.className='ministry-logo';
 img.alt='شعار وزارة التعليم';
 img.draggable=false;
 img.src='../icons/ministry-of-education.png';
 mast.prepend(img);
}
$('logo').onchange=updateLogo;
$('print').onclick=async()=>{
 try{await paper.querySelector('.ministry-logo')?.decode();window.print()}
 catch{note('تعذر تحميل شعار الوزارة')}
};
$('word').onclick=()=>word(paper,current.title);
for(const key of ['person','detail','day'])$(key).addEventListener('input',refreshBindings);

const ids={"F001": "1BsGNnNpXdRBFFtZuGOYckaBZXBhz-gQx", "F002": "1qkl7OGusPqjJymm5wV8yo3NI3MyKMBQz", "F003": "1Ks85utGrtQMLtu4_pWpSmtCnsctC24n9", "F004": "1wg4uAwIoM32SfIGuTwE9bAQcal6bxoAz", "F005": "1FoEucYzsxRu1PrGSC2BJECWWCSA4w_JB", "F007": "1F3xb761t7gNhQpN2JVaVGtapK6pHGBkL", "F011": "1uJ-Lb2pWxFr5jsfp7TQ9_f_2bnR56P4Q", "F024": "1YyLRU5JEDCssVLTQqvCAsTI6Am7EkBBQ", "F025": "1HxbM_PMPvqCFKf2qgObXp4yUiRRxgJCQ", "F026": "1rx-Zk8LDQGHfdcqICPQf89FmKxwMcWbq", "F027": "15m2Oto5ICFE4Cl6taFSOlpXTbMn6sdT1", "F029": "1_0z1TiYElPi5fBbbtKGTmpIWScr3ioja", "F030": "1jeYHR74XUqXrNtF1NP-PXuqkXWh29LX_", "F031": "1VuTPfEm9RkWt-P2YoayZlrHLEKyqdi_o", "F032": "1F0-rMngAkKVFpoNTKBD8MLb_8KXZjkWX", "F033": "1yNL2fTJCUBKO0_4OGaFaEdF3PLrR0a9b", "F034": "12k9AI45x1ju63hIBn5xluSOaAFPgZVVg", "F035": "16WhC-TDP-20Gtt9SJeIj_E3lxWr6gJlY", "F036": "11B0KS0WhtPCsZ5osaTq_wroWH9a3plwm", "F040": "1Pt6rFzpJ42wuvb037wvrpXp8rqzp3iTx", "F052": "1RUu2jZSwTHlZuJPvldch4zMVo_W-XHR-", "F053": "1eyU4FWNe6UTtGXpUCNT8SZUhp6xvHPSP", "F008": "1K6WXdoZ3mew_F05JItVWP3IM4_KpzrYP", "F009": "1A2Zdt9WdWDVFfaeupqvj_67NgEdkyUrl", "F010": "1ZA_TqeL9YEcFhDFryRu_gXHSVkXZMrSk", "F015": "1i7WqV9V31WA_OBppagfvAfQVrSISzPeK", "F018": "1XlnEc3OtCkYdK1_3fs8GpnODj4VMfudC", "F019": "1wD2u1n2f2-ipCDP9CQBk2YigTRj4jF2w", "F020": "1NMjshyUAs01Mitap4jeEBsivdfVydiYc", "F021": "1YKQZgiI8M_Fo63VJb_m117o59qnrjwcl", "F022": "1OpjIl1YWemmfU473N2E09LuMmARgoXud", "F023": "1i0pvcTSETF0Uj_DWzKG5_kneBd-V4PMq", "F041": "1mAL7cbhSr1N3xapogXDkIK5XiY4UGTLK", "F047": "1v9ppi6WPT7CxFFT7hPg8Mlmo4Yclai0V", "F048": "1pGUgdQDIP8pkembB1XwbtpynuptDolaH", "F049": "1J3K0b1iwMzkqDsKMmqBcUUcGbkWMau3R", "F050": "10U7FkM5GYSrtjdiTJetwJGNh2pOwenuf", "F051": "1taRC9ssb3n3uNpCkTsU_5Qsds7zEkkwo", "F061": "1ecryVaUaTLnZdBEpARWexUGws1S3gbSk", "F062": "1-AsO4uQ7Ai5n1KuQfsR0ffvSasntTCoL", "F063": "1p6bcg21UFzDBPQUgKLagLcnjIywwqXfk", "F064": "1f2Rw8LDU4hR6Ua16R8OeweBcVivuUl4x", "F006": "1cy_HE7b_YiM3A3X9fQtVdUIheQ2xhaiY", "F012": "19Tnli4r29UoIbl44oFQe_5xPljX6rMdk", "F013": "1BDrYOkUNAQwj9S_gPc6J1UWg8Tix0D2O", "F014": "1A_RMmFryqBax_bXSJWLY4FW9mrUYNOkV", "F016": "189z8TJ1ukhfMyPMk80W3Nyx-Js6at-Ns", "F017": "1Ys4rIAWtZ_CoARY1anKW70NerVJ3t4q5", "F028": "1Zs2dVLTawz8kVAP_DTn4QK8gwSu0mx4e", "F037": "18bQMPuZCohAlrkbyBGZlkwPjhhZFUGZl", "F044": "1y2Z_B6oCMwxj9WLNok1zihtqfueSXpCv", "F045": "1sWP39yi6fjHjAT3PvnPEo1tm2HKKU1XK", "F046": "1VsAyc3Yp1jqLJreudWK226WXY5rTqeI4", "F065": "1Z-hKR4S7lliNfJ__iKf3KN7C5lyF_5dk", "F066": "1gIHbBAiOuLJz86ubP0XQnPcoZJXwmGLL", "F067": "1DREN62OSWmn5BfwVb6-V7ufEil2D-1md", "F068": "1HQ1TQgoCM_xQnZg6OnFnuI7WJDzSL9LO", "F069": "1bEPkYZdxcwVmvHaicSgqjzGfr5LXxsHJ", "F070": "1KtrCFCPjoMFySPAZqf-D39JWaUMqzRbA", "F071": "1Fa8DbKlszfPHCsmsANrPqMMrnmnYKMrr", "F072": "1IxY6ujftvUGjwk1mXAW-ThYuI5WSu8Qq", "F073": "1PXAUfrhdWvkNOIrv2XjV2RDHPeGBPyIM", "F038": "1ciPPvOeVDsTLmhIHiKPu8ozELRlBSx7W", "F039": "1MA-EN2ePuhMEGnUg3G1jcxSIzFGYWGR5", "F042": "14gXbVRGc7NBgIWWGdGWcyltcxvz4q1wZ", "F043": "1_ejR03hSejurx8svn3dwdNZHOEKopzXs", "F055": "1CVfm5UIdU0WAKCkRBVJB5ucAiFmTdx2V", "F056": "12uVh2insajk_tzYwKPNDHlajrCtHk9MB", "F057": "1bK3VdHW0IN45o96W2eDverF8oJZSeTMg", "F058": "1S2kKvEmEhIi7ZwfYWkMxITM5MYUhyUzd", "F059": "1B8IA5w1L1lAKh49qeDqpGSAFfJ6hfWas", "F060": "1Fz6_S4lbBLRQ004g4zry2jgm4AGebtv0", "F054": "1Jc0clIOkD-v0628w6POAvrv2uHyfRNXs"};
let serial=0,controller;
function cancel(){
 $('heading').textContent=page==='exam'?'نماذج الاختبارات':'النماذج الإدارية';
 $('results').querySelector('[aria-current]')?.removeAttribute('aria-current');
 serial++;controller?.abort();controller=new AbortController();
 $('fetchNames').hidden=true;current=null;paper.replaceChildren();paper.contentEditable='false';
 $('actions').hidden=$('fill').disabled=$('reset').disabled=$('again').hidden=true;
}
async function remote(id,sha){
 const r=await fetch('https://drive.usercontent.google.com/download?id='+id+'&export=download&confirm=t',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});
 if(!r.ok)throw Error();
 const bytes=await r.arrayBuffer();
 if(bytes.byteLength>512000)throw Error();
 if(sha&&Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')!==sha)throw Error();
 return JSON.parse(new TextDecoder().decode(bytes));
}
async function loadForm(item){
 const d=await remote(ids[item.id],item.sha256);
 if(d.id!==item.id||d.title!==item.title||d.group!==item.group||d.exam!==item.exam||!Array.isArray(d.blocks)||!d.blocks.length)throw Error();
 for(const block of d.blocks)if(typeof block!=='string'&&(!Array.isArray(block)||block.some(r=>!Array.isArray(r)||r.some(c=>!Array.isArray(c)||typeof c[0]!=='string'||!c.slice(1,4).every(n=>Number.isInteger(n)&&n>=0&&n<1000)))))throw Error();
 return d;
}
async function start(){
 cancel();$('status').textContent='جارٍ تجهيز الفهرس…';
 try{
 const index=await remote('1yzg8g9BQeY0_zYfyNWnZUz3hfwxdnW1A');
 const items={};
 for(const x of index){
 if(!Object.hasOwn(ids,x.id)||items[x.id]||typeof x.title!=='string'||typeof x.group!=='string'||typeof x.exam!=='boolean'||!(/^[0-9a-f]{64}$/).test(x.sha256))throw Error();
 items[x.id]=x;
 }
 if(Object.keys(items).length!==Object.keys(ids).length)throw Error();
 catalog=items;setup();initSchools();go('admin');$('status').hidden=true;
 }catch{$('status').textContent='تعذر قراءة فهرس النماذج. تحقق من الاتصال.';$('again').hidden=false}
}
$('again').onclick=()=>Object.keys(catalog).length?select():start();
const schoolPlaceholder='مدرسة ………………';
start();
window.addEventListener('message',event=>{
 if(port||event.origin!=='https://schools.madrasati.sa'||event.source!==parent||!event.ports[0])return;
 port=event.ports[0];
 const {name,dept,principal,scope}=event.data;
 school={name,dept,principal};schools=[school];sid=0;
 initSchools();
 refreshBindings();
 port.onmessage=({data:{type,rows,name,dept,principal,incomplete}})=>{
  pending.delete(type);
  let changed=false;
  for(const [key,value] of Object.entries({name,dept,principal})){
   if(value&&!school[key]){
    school[key]=value;changed=true;
    if(!$(key).value)$(key).value=value;
   }
  }
  if(changed){
   $('org').textContent=school.name||'الإدارة المدرسية';
   $('profiles').options[0].textContent=school.name||'المدرسة النشطة';
   refreshBindings();
  }
  states[type]=rows.length?(incomplete?'قراءة جزئية · ':'')+rows.length:'تعذّرت القراءة';
  if(rows.length){
   const text=rows.join('\n');
   if(!$(type).value||$(type).value===school[type])$(type).value=text;
   school[type]=text;
   if((type==='students'?'طالب':'معلم')===$('target').value)people(true);
  }else if(page!=='school')note('تعذّر جلب الأسماء. تأكد من اختيار المدرسة وصلاحية الحساب.');
  progress();
 };
 if(scope){
  requestNames('teachers');
  if(page==='school'||(current&&$('target').value==='طالب'))requestNames('students');
 }else note('اختر المدرسة في مدرستي ثم أعد فتح النماذج');
});
const pending=new Set(),states={};
function requestNames(type,refresh=false){
 if(!port||pending.has(type)||(!refresh&&school[type]))return;
 pending.add(type);
 port.postMessage(type);
 progress();
}
function progress(){
 const state=k=>pending.has(k)?'جارٍ الجلب…':states[k]||'—';
 $('loadState').textContent='المعلمون · '+state('teachers')+'   |   الطلاب · '+state('students');
 $('fetchNames').disabled=pending.has($('target').value==='طالب'?'students':'teachers');
 $('reloadNames').disabled=!!pending.size;
}
$('reloadNames').onclick=()=>{requestNames('teachers',true);requestNames('students',true)};
$('fetchNames').onclick=()=>requestNames($('target').value==='طالب'?'students':'teachers',true);
$('classic').onclick=()=>go('exam');
$('plan').onclick=async()=>{
 remember();
 dirty=false;cancel();
 const token=serial;
 $('plan').disabled=true;
 try{
  if(!planForms){
   note('جارٍ تجهيز نماذج خطة الاختبارات…');
   const forms=await remote('128f5ZdcLgPqv8gOjCNxiNOe9YlFB6toe','dccdede72ea27893a0c760c471efafaabf46a5c3b2becc481334b4a8e872012d');
   if(token!==serial)return;
   planForms=forms;
   nav.find(x=>x.dataset.page==='exam').querySelector('b').textContent=Object.values(catalog).filter(x=>x.exam).length+forms.length;
  }
  usingPlan=true;group='الكل';$('query').value='';
  $('classic').className='';$('plan').className='primary';
  filters();note('خطة الاختبارات 1447هـ · '+planForms.length+' نموذجًا');
 }catch{
  if(token===serial){filters();note('تعذر تحميل خطة 1447هـ. تحقق من توفر ملف الخطة ثم أعد المحاولة.')}
 }finally{$('plan').disabled=false}
};
