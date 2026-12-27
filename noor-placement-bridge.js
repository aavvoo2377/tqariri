(() => {
  const noor = 'https://noor.moe.gov.sa';
  const madrasati = 'https://schools.madrasati.sa';
  const routeKey = id => 'noor-placement:' + id;
  const actions = new Set(['tq:summary','taqareeri:noor:check-connection', 'taqareeri:noor:open-placement', 'taqareeri:noor:pull-roster', 'taqareeri:noor:placement-status']);
  function inSite(url, origin) {
    try {
      const page = new URL(url);
      return page.origin === origin && (origin !== noor || /^\/Noor\//i.test(page.pathname)
        && !/\/(?:login|logout|logon|signout)(?:\.aspx)?\/?$/i.test(page.pathname));
    } catch { return false; }
  }
  async function getSource(target) {
    const key = routeKey(target.id);
    const saved = (await chrome.storage.session.get(key))[key];
    const tabs = await chrome.tabs.query({ url: noor + '/*' });
    const sources = tabs.filter(tab => inSite(tab.url, noor));
    const linked = sources.find(tab => tab.id === saved);
    if (linked) return linked;
    if (sources.length !== 1) throw Error(sources.length
      ? 'افتح الربط من تبويب نور الخاص بالمدرسة المطلوبة لتحديد مصدر الكشف.'
      : 'افتح نور على المدرسة المطلوبة أولًا.');
    return sources[0];
  }

  async function handle(message, sender) {
    const tab = sender.tab;
    if (sender.frameId !== 0 || !Number.isInteger(tab?.id)) throw Error('افتح الخدمة من تبويب المنصة مباشرة.');
    if(message.type==='tq:summary'){
      if(!inSite(sender.url,madrasati)||!message.scope||!message.school?.trim()) throw Error('تحقق من اسم المدرسة في مدرستي.');
      const source=await getSource(tab);
      const reports=await chrome.tabs.sendMessage(source.id,{type:'tq:read-summary',school:message.school,scope:message.scope},{frameId:0});
      if(!reports||!Object.keys(reports).length) throw Error('أتح ملخص نور أولًا بنفس اسم المدرسة.');
      return {ok:true,reports};
    }
    if (message.type === 'taqareeri:noor:check-connection') {
      if (!inSite(sender.url, noor)) throw Error('ابدأ فحص الاتصال من نور.');
      const tabs = await chrome.tabs.query({ url: madrasati + '/*' });
      if (!tabs.length) throw Error('افتح مدرستي في ملف Chrome نفسه وسجّل الدخول.');
      const replies = await Promise.all(tabs.map(candidate =>
        chrome.tabs.sendMessage(candidate.id, { type: 'taqareeri:noor:probe-madrasati' }, { frameId: 0 }).catch(() => null)));
      if (replies.some(reply => reply?.school)) return { ok: true };
      if (replies.some(Boolean)) throw Error('تقاريري متصلة بمدرستي. افتح لوحة المدرسة بحساب يتيح إدارتها، ثم أعد الفحص.');
      throw Error('تبويب مدرستي مفتوح لكن تقاريري لا تستجيب فيه. حدّث صفحة مدرستي وتأكد من تفعيل الإضافة لهذا الموقع.');
    }
    if (message.type === 'taqareeri:noor:open-placement') {
      if (!inSite(sender.url, noor)) throw Error('ابدأ الربط من واجهة نور.');
      const tabs = await chrome.tabs.query({ url: madrasati + '/*' });
      const schools = tabs.filter(candidate => /^https:\/\/schools\.madrasati\.sa\/SchoolManagment\//i.test(candidate.url ?? ''));
      if (schools.length > 1) {
        throw Error('توجد أكثر من صفحة مدرسة في مدرستي. افتح خدمة تسكين الطلاب من تبويب المدرسة المطلوبة واضغط «جلب من نور».');
      }
      const target = schools[0] ?? await chrome.tabs.create({ url: madrasati + '/', openerTabId: tab.id });
      await chrome.storage.session.set({ [routeKey(target.id)]: tab.id });
      if (schools.length === 1) {
        await chrome.tabs.update(target.id, { active: true });
        const result = await chrome.tabs.sendMessage(target.id, { type: 'taqareeri:noor:show-placement' }, { frameId: 0 }).catch(() => null);
        return { ok: true, opened: Boolean(result?.ok) };
      }
      return { ok: true, opened: false };
    }
    if (!inSite(sender.url, madrasati)) throw Error('افتح خدمة التسكين داخل مدرستي.');
    if (message.type === 'taqareeri:noor:pull-roster') {
      const source = await getSource(tab);
      const readRoster = () => chrome.tabs.sendMessage(source.id, { type: 'taqareeri:noor:read-placement-roster', term: message.term }, { frameId: 0 });
      let result;
      try {
        result = await readRoster();
      } catch (error) {
        if (!/receiving end does not exist/i.test(error.message)) {
          throw Error('انقطع اتصال تبويب نور أثناء طلب الكشف. أعد الجلب بعد اكتمال تحميل الصفحة.');
        }
        const current = await chrome.tabs.get(source.id);
        if (!inSite(current.url, noor)) throw Error('انتقل تبويب نور إلى صفحة أخرى. افتح صفحة المدرسة ثم أعد الجلب.');
        const scripts = chrome.runtime.getManifest().content_scripts.find(entry => entry.matches.includes(noor + '/*')).js;
        await chrome.scripting.executeScript({ target: { tabId: source.id, frameIds: [0] }, files: scripts });
        result = await readRoster();
      }
      if (result?.ok && result.terms?.length) {
        await chrome.storage.session.set({ [routeKey(tab.id)]: source.id });
        return { ok: true, terms: result.terms };
      }
      if (!result?.ok || !Array.isArray(result.students) || !result.students.length || result.students.length > 10000) {
        throw Error(result?.error || 'لم يصل كشف صالح للتسكين من نور.');
      }
      await chrome.storage.session.set({ [routeKey(tab.id)]: source.id });
      return { ok: true, students: result.students, schoolName: result.schoolName, term: result.term };
    }
    const { linked, total } = message;
    if (!Number.isInteger(linked) || !Number.isInteger(total) || linked < 0 || linked > total || total > 10000) {
      throw Error('حالة الربط غير صالحة.');
    }
    const key = routeKey(tab.id);
    const source = (await chrome.storage.session.get(key))[key];
    if (Number.isInteger(source)) {
      await chrome.tabs.sendMessage(source, { type: 'taqareeri:noor:display-placement-status', linked, total }, { frameId: 0 }).catch(() => {});
    }
    return { ok: true };
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (!actions.has(message?.type)) return;
    handle(message, sender).then(respond, error => respond({ ok: false, error: error.message }));
    return true;
  });
  function resetTarget(id, remove) {
    const key = routeKey(id);
    void chrome.storage.session.get(key).then(async values => {
      const source = values[key];
      if (!Number.isInteger(source)) return;
      if (remove) await chrome.storage.session.remove(key);
      await chrome.tabs.sendMessage(source, { type: 'taqareeri:noor:display-placement-status', linked: 0, total: 0 }, { frameId: 0 }).catch(() => {});
    }).catch(() => {});
  }
  chrome.tabs.onRemoved.addListener(id => resetTarget(id, true));
  chrome.tabs.onUpdated.addListener((id, changes) => {
    if (changes.status === 'loading') resetTarget(id, false);
  });
})();
