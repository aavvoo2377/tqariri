// Read-only Noor grade reports. Keep form state scoped to a single dialog session.
globalThis.TaqareeriGradeReader = ({element, button, clean, key, dialog, results, notify, officialURL,
  reportIndexURL, menuCommand, destination, sourceDocuments, gradeGrid, display, analysis}) => {
  const controller = new AbortController();
  const {signal} = controller;
  const area = element('div',null,{class:'report-settings grade-reader'});
  const controls = element('div',null,{class:'report-settings'});
  const title = element('h2',analysis?.title || 'متابعة الدرجات غير المرصودة');
  const cancel = button('إيقاف',()=>controller.abort());
  const retry = button('بحث جديد',()=>{ controller.abort(); startAgain(); });
  const startAgain = () => area.dispatchEvent(new Event('restart'));
  area.append(title,controls,cancel);
  results.replaceChildren(area);
  results.hidden=false;
  results.scrollIntoView({block:'nearest'});
  const alive = () => !signal.aborted && results.contains(area);
  const dispose = () => controller.abort();
  dialog.addEventListener('close',dispose,{once:true,signal});
  const observer = new MutationObserver(()=>{if(!results.contains(area)) dispose();});
  observer.observe(results,{childList:true});
  signal.addEventListener('abort',()=>{
    observer.disconnect();
    if(results.contains(area)){
      controls.replaceChildren();
      cancel.replaceWith(retry);
      if(dialog.open) notify('warning','توقّف جلب الدرجات.');
      else results.replaceChildren();
    }
  },{once:true});

  const fieldPatterns = {
    year:/academicYear|studyYear|schoolYear|ddlYear|العام الدراسي|السنه الدراسيه/i,
    term:/semester|ddlTerm|الفصل الدراسي/i,
    period:/period|marking|ddlMarkType|ddlTestType|ddlExamType|ddlEvaluationType|الفتره|الدوره|فترات/i,
    room:/section|classroom|division|الشعبه|^الفصل$/i,
    subject:/subject|course|الماده|المقرر/i,
    grade:/gradelevel|ddlClass|ddlGrade|classid|^class$|^grade$|^الصف|الصف الدراسي/i
  };
  let periodName='';
  const periodWords=option=>key(option.text).replace(/[-–ـ:()]/g,' ').replace(/\s+/g,' ').trim();
  function periodList(node){
    const labels=options(node).map(periodWords);
    return labels.some(t=>/(?:^| )(?:ال)?فتره (?:الاولي|الاولى|الثانيه|الثالثه|الرابعه|[1-9])/.test(t));
  }
  // Response documents are immutable. Cache control discovery, never student rows.
  const fieldsByDocument=new WeakMap();
  function field(doc,kind) {
    let fields=fieldsByDocument.get(doc);
    if(!fields || fields.binding!==periodName){
      fields={binding:periodName};
      fieldsByDocument.set(doc,fields);
    }
    if(!Object.hasOwn(fields,kind)) fields[kind]=findField(doc,kind);
    return fields[kind];
  }
  function findField(doc,kind) {
    if(kind==='period' && periodName) return [...doc.querySelectorAll('select[name]')].find(n=>n.name===periodName);
    const candidates = [...doc.querySelectorAll('select[name]')].filter(node=>{
      if(node.name===periodName) return false;
      const previous=node.closest('td')?.previousElementSibling;
      const label=key(node.labels?.[0]?.textContent || node.getAttribute('aria-label') || node.title ||
        (previous && !previous.querySelector('select,input') ? previous.textContent : '')).replace(/[:*]/g,'').trim();
      const name=node.name.split('$').at(-1);
      const isPeriod=/^(?:نوع |اسم |رقم )?(?:الفتره|فتره التقويم|فتره التقييم|الفترات)/.test(label)
        || periodList(node);
      const match=isPeriod?'period':Object.keys(fieldPatterns).find(k=>fieldPatterns[k].test(name))
        || Object.keys(fieldPatterns).find(k=>label && fieldPatterns[k].test(label));
      return match===kind;
    });
    const populated=candidates.filter(x=>!x.disabled && options(x).length);
    if(kind==='period' && populated.length>1){
      const exact=populated.filter(periodList);
      return exact.length===1?exact[0]:undefined;
    }
    return populated[0] || candidates.find(x=>!x.disabled) || candidates[0];
  }
  function options(node) {
    return [...(node?.options || [])].filter(o=>!o.disabled && o.value.trim() && o.value!=='-1' &&
      !/^(?:اختر|حدد|الكل|جميع |كل |الرجاء|يرجى|لا يوجد|لا توجد|$)/.test(key(o.text).replace(/^[- ]+/,'').trim()));
  }
  function checkedURL(url, base) {
    const target=officialURL(url,base);
    if(!target || /login|logout|signout/i.test(target.pathname)) throw Error('تعذّر التحقق من رابط تقرير نور.');
    return target;
  }
  async function load(url,body) {
    signal.throwIfAborted();
    const response=await fetch(checkedURL(url.href),{method:body?'POST':'GET',body,credentials:'same-origin',
      mode:'same-origin',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(25000)])});
    if(!response.ok) throw Error('لم يستجب تقرير نور ('+response.status+').');
    const base=checkedURL(response.url || url.href);
    const doc=new DOMParser().parseFromString(await response.text(),'text/html');
    if(doc.querySelector('input[type=password]')) throw Error('انتهت جلسة نور. سجّل الدخول من جديد.');
    return {doc,base};
  }
  function post(page,node,values={},target=node.name,argument='') {
    const form=node.form || node.closest('form') || page.doc.querySelector('form:has([name=__VIEWSTATE])');
    if(!form) throw Error('لم يظهر نموذج البحث في نور.');
    const body=new URLSearchParams();
    if(target==='OperationOnMenu'){
      for(const input of form.querySelectorAll('input[type=hidden][name]:not(:disabled)')) body.append(input.name,input.value);
    } else {
      for(const [name,value] of new FormData(form)) if(typeof value==='string') body.append(name,value);
    }
    body.set('__EVENTTARGET',target || '');
    body.set('__EVENTARGUMENT',argument);
    body.delete('__ASYNCPOST');
    const context={};
    if(target!=='OperationOnMenu'){
      for(const kind of ['year','term','grade','period']){
        const select=field(page.doc,kind);
        if(!select && page.context?.[kind]) context[kind]=page.context[kind];
        if(!select || select.form!==form) continue;
        const value=values[select.name] ?? select.value;
        if(!options(select).some(o=>o.value===value)) continue;
        body.set(select.name,value);
        context[kind]=value;
      }
    }
    for(const [name,value] of Object.entries(values)) body.set(name,value);
    return load(checkedURL(form.getAttribute('action') || page.base.href,page.base),body)
      .then(next=>({...next,context}));
  }
  async function enter(page,node) {
    const arg=menuCommand(node);
    if(arg) return post(page,node,{},'OperationOnMenu',arg);
    const url=destination(node,page.base);
    if(!url) throw Error('تعذّر فتح رابط التقرير.');
    return load(url);
  }
  async function discover() {
    const queue=sourceDocuments().map(doc=>({doc,base:new URL(doc.baseURI),menu:true}));
    const seen=new Set();
    let indexTried=false;
    for(let step=0;step<12;step++){
      signal.throwIfAborted();
      if(!queue.length){
        if(indexTried) break;
        indexTried=true;
        queue.push(await load(reportIndexURL()));
      }
      const job=queue.shift();
      const page=typeof job==="function" ? await job().catch(()=>null) : job;
      if(!page) continue;
      if(!page.menu && field(page.doc,'term') && (field(page.doc,'grade') || field(page.doc,'subject')
        || /subject/i.test(page.base.pathname)) && !page.doc.querySelector('input[type=password]')) return page;
      const links=[...page.doc.querySelectorAll('a, [data-menu-url], [onclick]')].filter(n=>destination(n,page.base));
      const choices=[];
      for(const node of links){
        const text=key(node.textContent || node.title || node.getAttribute('aria-label'));
        const url=destination(node,page.base);
        if(/ادخال|تعديل|حذف|اعتماد|حفظ/.test(text)) continue;
        const rank=/subject|course/i.test(url.pathname) && /report/i.test(url.pathname) && /درج|رصد|نتائج|كشف/.test(text) ? 0 :
          /(?:كشف|تقرير|بيان|نتائج).*(?:درج|رصد).*(?:ماده|مقرر)|درجات الطلاب حسب الماده|كشف رصد الدرجات|كشف درجات الطلاب|نتائج الطلاب حسب الماده/.test(text) ? 1 :
          /^(تقارير الدرجات|تقارير الطلاب|تقارير الاختبارات|تقارير النتائج|تقارير رصد الدرجات|التقارير|الاختبارات|تقارير الدرجات والمهارات)$/.test(text) ? 2 : -1;
        const id=menuCommand(node)||url.href;
        if(rank<0 || seen.has(id)) continue;
        seen.add(id);
        choices.push({rank,open:()=>enter(page,node)});
      }
      queue.push(...choices.sort((a,b)=>a.rank-b.rank).map(c=>c.open));
    }
    throw Error('لم يظهر كشف درجات المادة ضمن تقارير هذا الدور في نور.');
  }

  const pickers={};
  for(const [kind,label] of Object.entries({term:'الفصل الدراسي',period:'الفترة',grade:'الصف',room:'الفصل'})){
    const wrap=element('label',label+' ');
    const select=element('select',null,{'aria-label':label});
    pickers[kind]=select;
    wrap.append(select);
    controls.append(wrap);
  }
  // Some Noor reports load a further choice between the grade and the classroom.
  const branchLabel=element('label');
  const branch=element('select',null,{'aria-label':'خيار الصف في نور'});
  branchLabel.hidden=true;
  controls.insertBefore(branchLabel,pickers.period.parentElement);
  controls.insertBefore(pickers.grade.parentElement,branchLabel);
  let branchSource=null;
  function dependentMenu(before,after){
    const grade=field(after.doc,'grade'),room=field(after.doc,'room'),subject=field(after.doc,'subject');
    if(!grade?.form || options(room).length || options(subject).length) return null;
    const selects=[...grade.form.querySelectorAll('select[name]')];
    const end=[room,subject].map(n=>selects.indexOf(n)).find(i=>i>selects.indexOf(grade));
    const menus=selects.slice(selects.indexOf(grade)+1,end).filter(n=>{
      if(n.disabled || !options(n).length || n===field(after.doc,'period') || n===field(after.doc,'term')) return false;
      const old=[...before.doc.querySelectorAll('select[name]')].find(prev=>prev.name===n.name);
      return (!old || old.disabled || !options(old).length) && /postback/i.test(n.getAttribute('onchange')||'');
    });
    if(menus.length>1) throw Error('ظهر أكثر من خيار تابع للصف في نور. لم يتم اختيار أي منها تلقائيًا.');
    return menus[0];
  }
  function resetBranch(){
    branchSource=null;
    branchLabel.hidden=true;
    branch.replaceChildren();
  }
  const run=button('جلب جميع المواد',()=>execute(search));
  if(analysis?.configure) analysis.configure(controls);
  controls.append(run);
  const binding=element('label','حدّد قائمة الفترة من خيارات نور ');
  const menu=element('select',null,{'aria-label':'قائمة الفترة في نور'});
  binding.append(menu);
  binding.hidden=true;
  area.append(binding);
  function bindPeriod(pages){
    const found=new Map();
    for(const {doc} of pages){
      const known=['year','term','grade','room','subject'].map(k=>field(doc,k));
      for(const node of doc.querySelectorAll('select[name]')){
        const choices=options(node);
        if(known.includes(node) || found.has(node.name) || !choices.length || choices.length>10 ||
           /student|person|teacher|user|school|identity/i.test(node.name)) continue;
        if(!choices.every(o=>/^(?:[1-9]|(?:ال)?(?:فتره|دور|تقويم|تقييم|مرحله|اختبار|الاول|الثاني|الثالث|الرابع|الخامس|السادس|نهائي|منتصف|نهايه|اعمال|درجات))/.test(periodWords(o))) &&
            !/mark|score|grade|period|exam|test|evaluation/i.test(node.name)) continue;
        found.set(node.name,node);
      }
    }
    if(!found.size) return false;
    menu.replaceChildren(new Option('اختر القائمة المطابقة للفترة',''));
    for(const [name,node] of found) menu.append(new Option(options(node).slice(0,4).map(o=>clean(o.text)).join(' · '),name));
    binding.hidden=false;
    menu.onchange=()=>{
      if(!menu.value) return;
      periodName=menu.value;
      setOptions('period',found.get(periodName));
      binding.hidden=true;
      notify('success','اختر الفترة من القائمة لإكمال الجلب.');
    };
    return true;
  }
  const setOptions=(kind,node)=>{
    const picker=pickers[kind];
    picker.replaceChildren(new Option(kind==='room'?'كل الفصول':'اختر',''));
    for(const opt of options(node)) picker.append(new Option(clean(opt.text),opt.value));
    picker.disabled=picker.length<2;
  };
  function state() {
    for(const [kind,select] of Object.entries(pickers)) select.disabled=select.length<2;
    branch.disabled=false;
    run.disabled=!pickers.term.value || !pickers.grade.value || !pickers.period.value || !basePage;
  }
  let basePage,termPage,initial;
  async function execute(task){
    if(!alive()) return;
    for(const item of [...Object.values(pickers),branch,run]) item.disabled=true;
    retry.remove();
    try { await task(); }
    catch(error){
      if(alive()){
        notify('warning',error.name==='TimeoutError'?'انتهت مهلة استجابة نور.':error.message);
        area.append(retry);
      }
    } finally { if(alive()) state(); }
  }
  async function choose(page,kind,value,force=false){
    const node=field(page.doc,kind);
    if(!node || !options(node).some(o=>o.value===value)) throw Error('الخيار المطلوب غير متاح في نور: '+(pickers[kind]?.getAttribute('aria-label')||'المادة'));
    if(!force && node.value===value) return page;
    const next=await post(page,node,{[node.name]:value});
    validate(next,{[kind]:value});
    return next;
  }
  async function changeTerm(){
    basePage=termPage=null;
    resetBranch();
    periodName='';
    binding.hidden=true;
    for(const k of ['room','grade','period']) setOptions(k,null);
    if(!pickers.term.value) return;
    notify('progress','جلب الصفوف والفترات من نور…');
    termPage=await choose(initial,'term',pickers.term.value,true);
    setOptions('grade',field(termPage.doc,'grade'));
    const termPeriod=field(termPage.doc,'period');
    setOptions('period',termPeriod?.disabled ? null : termPeriod);
    if(!field(termPage.doc,'period')) bindPeriod([termPage]);
    if(!pickers.grade.options[1]) throw Error('لم تصل قائمة الصفوف من نور.');
    notify('success','اختر الصف لقراءة الفصول والمواد.');
  }
  async function changeGrade(fromBranch=false){
    basePage=null;
    setOptions('room',null);
    if(!fromBranch){
      resetBranch();
      if(!options(field(termPage.doc,'period')).length) setOptions('period',null);
    } else setOptions('period',null);
    if(!pickers.grade.value) return;
    notify('progress','تجهيز الفصول والمواد…');
    let page=fromBranch?branchSource.page:termPage;
    binding.hidden=true;
    const period=pickers.period.value;
    const periodNode=field(page.doc,'period');
    if(period && options(periodNode).some(o=>o.value===period) && periodNode.getAttribute('onchange')?.includes('PostBack')) page=await choose(page,'period',period);
    if(!fromBranch && period && options(field(page.doc,'period')).some(o=>o.value===period)){
      const node=field(page.doc,'grade');
      if(!node || !options(node).some(o=>o.value===pickers.grade.value)) throw Error('تغيّرت قائمة الصفوف في نور.');
      page=await post(page,node,{[node.name]:pickers.grade.value,[field(page.doc,'period').name]:period});
    } else if(!fromBranch) page=await choose(page,'grade',pickers.grade.value,true);
    const gradePage=page;
    const selected={grade:pickers.grade.value,term:pickers.term.value};
    validate(page,selected);
    const dependent=fromBranch?branchSource.node:dependentMenu(termPage,page);
    if(dependent){
      if(!fromBranch){
        branchSource={page,node:dependent};
        const previous=dependent.closest('td')?.previousElementSibling;
        const label=clean(dependent.labels?.[0]?.textContent || dependent.getAttribute('aria-label') ||
          dependent.title || (previous && !previous.querySelector('select,input')?previous.textContent:'')).replace(/[:*]/g,'').trim();
        branchLabel.replaceChildren(label && label.length<45 ? label : 'خيار الصف في نور',branch);
        branch.replaceChildren(new Option('اختر',''));
        for(const opt of options(dependent)) branch.append(new Option(clean(opt.text),opt.value));
        branchLabel.hidden=false;
        if(branch.options.length===2) branch.selectedIndex=1;
      }
      if(!branch.value){
        notify('warning','اختر من القائمة الإضافية بعد الصف حتى تظهر المواد والفترات.');
        return;
      }
      page=await post(page,dependent,{[dependent.name]:branch.value});
      validate(page,selected);
      validateBranch(page);
    }
    const gradePeriod=field(page.doc,'period');
    if(!gradePeriod && !period && !pickers.period.options[1] && bindPeriod([gradePage,termPage])){
      notify('warning','اختر قائمة الفترة المطابقة قبل البحث.');
      return;
    }
    if(!gradePeriod?.disabled && options(gradePeriod).length){
      setOptions('period',gradePeriod);
      if(options(gradePeriod).some(o=>o.value===period)) pickers.period.value=period;
      if(!pickers.period.value && !options(field(page.doc,'subject')).length && !options(field(page.doc,'room')).length){
        notify('success','اختر الفترة لاستكمال جلب الفصول والمواد.');
        return;
      }
    }
    if(!options(field(page.doc,'subject')).length && !options(field(page.doc,'room')).length){
      const form=field(page.doc,'grade')?.form || field(page.doc,'period')?.form;
      const lookup=[...(form?.querySelectorAll('input[type=submit],button,input[type=image]')||[])]
        .find(n=>n.name && (/^(بحث|عرض|التالي|عرض المواد|عرض المقررات)$/.test(key(n.value||n.textContent||n.alt||n.title)) || /btnSearch$/i.test(n.name)));
      if(lookup){
        const args=lookup.type==='image'?{[lookup.name+'.x']:'1',[lookup.name+'.y']:'1'}:{[lookup.name]:lookup.value};
        const phase=field(page.doc,'period');
        if(phase && pickers.period.value) args[phase.name]=pickers.period.value;
        page=await post(page,lookup,args,'');
        validate(page,selected);
      }
    }
    const pages=[page,gradePage,termPage];
    const phases=pages.map(p=>field(p.doc,'period')).filter(n=>n && !n.disabled);
    if(!phases.some(node=>options(node).length)){
      for(const subject of options(field(page.doc,'subject'))){
        notify('progress','قراءة فترات نور من المادة: '+subject.text);
        const sample=await choose(page,'subject',subject.value,true);
        validate(sample,selected);
        validateBranch(sample);
        const list=field(sample.doc,'period');
        if(list && !list.disabled && options(list).length){
          phases.push(list);
          break;
        }
      }
    }
    const phase=phases.find(node=>options(node).length);
    setOptions('period',phase);
    if(options(phase).some(o=>o.value===period)) pickers.period.value=period;
    if(!pickers.period.options[1]){
      if(bindPeriod(pages)) return notify('warning','حدّد قائمة الفترة من خيارات نور ثم اختر الفترة.');
      throw Error('لم تظهر قائمة الفترات في الردود المقروءة من نور.');
    }
    setOptions('room',field(page.doc,'room'));
    const subjects=options(field(page.doc,'subject'));
    if(!subjects.length && !pickers.room.options[1]) throw Error('لم تصل المواد أو الفصول للصف المحدد.');
    basePage=page;
    notify('success','الفصول المتاحة: '+(pickers.room.length-1)+' · المواد الظاهرة: '+subjects.length);
  }
  pickers.term.onchange=()=>execute(changeTerm);
  pickers.grade.onchange=()=>execute(changeGrade);
  branch.onchange=()=>execute(()=>changeGrade(true));
  pickers.period.onchange=()=>execute(async()=>{
    if(pickers.grade.value && (!basePage || options(field(termPage.doc,'period')).length)) await changeGrade(!!branchSource);
  });
  function validateBranch(page){
    if(!branchSource) return;
    const node=[...page.doc.querySelectorAll('select[name]')].find(n=>n.name===branchSource.node.name);
    if(!node || node.value!==branch.value || key(node.selectedOptions[0]?.text)!==key(branch.selectedOptions[0]?.text))
      throw Error('لم يؤكد نور اختيار القائمة التابعة للصف.');
  }
  function validate(page,values){
    for(const [kind,value] of Object.entries(values)){
      const node=field(page.doc,kind);
      const actual=node?node.value:page.context?.[kind];
      if(actual!==value){
        const label=pickers[kind]?.getAttribute('aria-label') || (kind==='year'?'العام الدراسي':'المادة');
        throw Error('لم يؤكد نور اختيار '+label+' في هذه الخطوة. لم تُعتمد بيانات غير مطابقة.');
      }
    }
  }
  async function readSubject(page,subject,room,values) {
    const prepared=page;
    const doc=prepared.doc;
    const button=[...doc.querySelectorAll('input[type=submit],input[type=button],button,a,input[type=image]')]
      .find(n=>/^(بحث|عرض|عرض التقرير|عرض النتائج)$/.test(key(n.value||n.textContent||n.title||n.alt)) && n.closest('form')===field(doc,'subject').form);
    if(!button) throw Error('زر البحث غير متاح.');
    validateBranch(prepared);
    const expected={...values,subject:subject.value};
    const periods=options(field(doc,'period')).filter(o=>key(o.text)===key(pickers.period.selectedOptions[0].text));
    if(periods.length===1) expected.period=periods[0].value;
    else if(periods.length>1) throw Error('تكرر مسمى الفترة لهذه المادة.');
    if(room) expected.room=room.value;
    const formValues={};
    for(const [kind,value] of Object.entries(expected)){
      const node=field(doc,kind);
      if(!node && prepared.context?.[kind]===value) continue;
      const choices=options(node).filter(o=>o.value===value);
      const label=kind==='subject'?subject.text:kind==='room'?room.text:pickers[kind].selectedOptions[0]?.text;
      if(choices.length!==1 || key(choices[0].text)!==key(label)) throw Error('تغيّرت خيارات البحث في نور.');
      formValues[node.name]=value;
    }
    const cmd=button.getAttribute('href')||button.getAttribute('onclick')||'';
    const target=/__doPostBack\(['"]([^'"]+)/.exec(cmd)?.[1] || button.name;
    if(!target) throw Error('لم يتم التعرف على إجراء البحث.');
    if(button.type==='submit') formValues[button.name]=button.value;
    if(button.type==='image'){formValues[target+'.x']='1';formValues[target+'.y']='1';}
    const result=await post(prepared,button,formValues,target);
    validate(result,expected);
    validateBranch(result);
    for(const [kind,value] of Object.entries(expected)){
      const node=field(result.doc,kind);
      if(!node && ['term','grade'].includes(kind)) continue;
      const label=kind==='subject'?subject.text:kind==='room'?room.text:pickers[kind].selectedOptions[0]?.text;
      if(!node || node.value!==value || key(node.selectedOptions[0]?.text)!==key(label)) throw Error('تعذّر تأكيد مسمّى الاختيار في نتيجة نور.');
    }
    const grids=[...result.doc.querySelectorAll('table')].map(t=>gradeGrid(t,/^(?:اسم الطالب(?: الكامل)?|اسم الطالبه|الطالب|الطالبه)$/)).filter(Boolean);
    if(grids.length>1) throw Error('ظهرت عدة جداول طلاب لنفس الاختيار. يلزم التحقق من التغطية.');
    if(!grids.length) throw Error('لم يظهر جدول طلاب قابل للتحقق.');
    if(result.doc.querySelector('[href*="Page$"],[onclick*="Page$"]')) throw Error('الكشف متعدد الصفحات ولم تتأكد تغطيته.');
    const names=new Set([...result.doc.querySelectorAll('[data-teacher-name],select[id*="teacher" i] option:checked')].map(n=>clean(n.dataset.teacherName||n.textContent)).filter(n=>n&&!/اختر|الكل|جميع/.test(n)));
    return grids.map(grid=>({...grid,teacher:names.size===1?[...names][0]:'',room:room?.text,subject:subject.text}));
  }
  async function search(){
    results.querySelector('details')?.remove();
    const text=k=>pickers[k].selectedOptions[0].text;
    const values={term:pickers.term.value,grade:pickers.grade.value,period:pickers.period.value};
    const rooms=[...pickers.room.options].slice(1).filter(o=>!pickers.room.value || o.selected);
    const failures=[],data=[],records=[];
    let success=0;
    if(!rooms.length) rooms.push(null);
    if(new Set(rooms.map(o=>key(o?.text))).size!==rooms.length) throw Error('أسماء الفصول متكررة. حدّد فصلًا واحدًا لتفادي دمجها.');
    // Keep five independent requests in flight at most, with no batch barriers.
    async function runPool(tasks,work){
      let next=0;
      async function worker(){
        while(next<tasks.length){
          signal.throwIfAborted();
          const task=tasks[next++];
          await work(task);
        }
      }
      await Promise.all(Array.from({length:Math.min(5,tasks.length)},worker));
    }
    const jobs=[];
    let ready=0,done=0;
    notify('progress','جلب قوائم المواد من نور…',0);
    await runPool(rooms,async room=>{
      const roomName=room?.text || 'كل الفصول';
      try {
        const page=room ? await choose(basePage,'room',room.value) : basePage;
        const subjects=options(field(page.doc,'subject'));
        if(new Set(subjects.map(o=>key(o.text))).size!==subjects.length) throw Error('تكررت مسميات المواد. لم تُدمج النتائج.');
        if(!subjects.length) throw Error('لا توجد مواد متاحة.');
        for(const item of subjects) jobs.push({page,room,roomName,item});
      } catch(error){
        signal.throwIfAborted();
        failures.push(roomName+' — '+error.message);
      }
      notify('progress','قوائم المواد · '+(++ready)+' من '+rooms.length,8*ready/rooms.length);
    });
    // Each subject starts with its own classroom's form and retains its room through search.
    await runPool(jobs,async ({page,room,roomName,item})=>{
      try {
        const prepared=await choose(page,'subject',item.value,true);
        if(room) validate(prepared,{room:room.value});
        const grids=await readSubject(prepared,item,room,values);
        const batch=[];
        const rows=grids.flatMap(grid=>extract(grid,text('grade'),batch));
        records.push(...batch);
        data.push(...rows);
        success++;
      } catch(error){
        signal.throwIfAborted();
        failures.push(roomName+' / '+item.text+' — '+error.message);
      }
      notify('progress',roomName+' · '+item.text+' · فُحص '+(++done)+' من '+jobs.length,8+91*done/jobs.length);
    });
    if(!alive()) return;
    const note=[text('term'),text('period'),text('grade'),...(branchSource?[branch.selectedOptions[0].text]:[]),text('room'),'الكشوف المقروءة: '+success,
      failures.length?'قراءة جزئية · تعذر '+failures.length+' من الكشوف أو الفصول':''].filter(Boolean).join(' · ');
    if(analysis && records.length) analysis.render(records,note,failures.length>0);
    else if(data.length) display(data,note,failures.length?'warning':'success');
    else notify(failures.length?'warning':'success',note+' · '+(success?'لم يظهر نقص في البنود المقروءة.':'لم يمكن التحقق من الدرجات.'));
    if(failures.length){
      const list=element('details',null,{class:'report-settings',open:''});
      list.append(element('summary','تفاصيل القراءة الجزئية'));
      for(const message of failures) list.append(element('p',message));
      results.prepend(list);
    }
    if(data.length || (analysis && records.length)) results.prepend(retry);
  }
  function extract(grid,year,batch){
    const labels=grid.headings.map(key);
    const name=labels.findIndex(h=>/^(اسم الطالب(?: الكامل)?|اسم الطالبه|الطالب|الطالبه)$/.test(h));
    const room=labels.findIndex(h=>/^(اسم |رقم )?(الفصل|الشعبه)$/.test(h));
    const absent=labels.findIndex(h=>/^(الغياب|حاله الطالب|حاله الحضور)$/.test(h));
    const columns=[];
    for(const [index,label] of labels.entries()){
      if([name,room,absent].includes(index) || /مجموع|النهايه|الحد الاعل|الحد الادن|الدرجه العظمى|الدرجه الكبرى|الدرجه الصغرى|الهوية|الهويه|المعدل|النسبه|السجل|التقدير|الملاحظات|الترتيب/.test(label)) continue;
      if(/تقويم|تقييم|اختبار|مشارك|تفاعل|مهام|واجب|تحريري|شفهي|شفوي|مشروع|نشاط|انشطه|اعمال|تطبيقي|عملي|اداء|درجه|درجات|مهار|استماع|قراءه|تحدث|كتابه|حفظ|تلاوه|املاء|بحوث|بحث|مواظبه/.test(label)) columns.push(index);
    }
    if(name<0 || !columns.length || (!grid.room && room<0)) throw Error('لم تتأكد أعمدة الفصل أو بنود التقييم.');
    const rows=[];
    let students=0;
    for(const row of grid.rows){
      if(!row[name] || key(row[name])===labels[name] || /^(المجموع|الاجمالي|المتوسط)$/.test(key(row[name]))) continue;
      students++;
      const away=absent>=0 && /^(غ|غائب[هة]?|متغيب[هة]?|غياب)( |$)/.test(key(row[absent]));
      if(away && !analysis) continue;
      const section=room>=0?row[room]:grid.room;
      if(!section || (grid.room && key(section).replace(/^الفصل /,'')!==key(grid.room).replace(/^الفصل /,''))) throw Error('الفصل في الكشف لا يطابق المطلوب.');
      const items=columns.filter(i=>/^(?:|غير مرصود[هة]?|لم يرصد|لم ترصد|لم يتم الرصد|لم يتم رصدها)$/.test(key(row[i]))).map(i=>grid.leafLabels[i] || grid.headings[i]);
      if(analysis) batch.push(analysis.record(grid,row,labels,columns,year,section,row[name],away,items));
      if(away) continue;
      if(items.length) rows.push([row[name],year,section,grid.subject,items.length,items.join('\n')]);
    }
    if(!students) throw Error('لم تتأكد صفوف الطلاب.');
    return rows;
  }
  execute(async()=>{
    notify('progress','البحث عن تقرير درجات المواد في نور…');
    initial=await discover();
    const year=field(initial.doc,'year');
    if(year){
      const current=options(year).find(o=>o.selected) || (options(year).length===1 && options(year)[0]);
      if(!current) throw Error('لم يتحدد العام الدراسي في نور.');
      initial=await choose(initial,'year',current.value,true);
    }
    setOptions('term',field(initial.doc,'term'));
    if(!pickers.term.options[1]) throw Error('لم تظهر الفصول الدراسية في نور.');
    notify('success','اختر الفصل الدراسي والفترة والصف.');
  });
  return area;
};
