globalThis.TaqareeriAlertText = message => {
  if (!/extension context invalidated|receiving end does not exist|message port closed before a response|message channel closed before a response/i.test(message || '')) return message;
  const site = location.hostname === 'noor.moe.gov.sa' ? 'نور' : 'مدرستي';
  return 'انقطع اتصال الصفحة بالإضافة. حدّث صفحة ' + site + ' ثم أعد فتح الخدمة. إذا كنت قد أرسلت طلبًا، تحقّق من حالته قبل تكراره.';
};
globalThis.TaqareeriPrint = (content, counts, date, result, titleText = 'تقرير التحضير اليومي', customStyles = '', preparePreview) => {
  const isolated = location.hostname === 'noor.moe.gov.sa';
  const preview = isolated ? {
    document: document.implementation.createHTMLDocument(),
    CSSStyleSheet,
    print() {
      void chrome.runtime.sendMessage({
        type: 'taqareeri:print-noor',
        title: doc.title,
        html: doc.body.innerHTML,
        css: Array.from(styles.cssRules, rule => rule.cssText).join('\n'),
      }).then(opened => {
        if (!opened) throw Error('Preview unavailable');
      }).catch(() => {
        content.dispatchEvent(new Event('taqareeri-print-failed'));
      });
    },
  } : window.open('about:blank', '_blank');
  if (!preview) return false;
  preview.opener = null;
  const doc = preview.document;
  doc.documentElement.lang = 'ar';
  doc.documentElement.dir = 'rtl';
  doc.title = `${titleText} - ${date}`;
  const styles = new preview.CSSStyleSheet();
  styles.replaceSync(`
    @page { size: A4 landscape; margin: 11mm; }
    * { box-sizing: border-box; }
    body { color: #172c31; margin: 0; font: 9.5pt/1.35 Dubai, Arial, sans-serif; }
    h1 { font-size: 16pt; margin: 0 0 4pt; }
    p { margin: 0 0 7pt; }
    .counts { margin-bottom: 8pt; }
    .counts span { display: inline-block; border: 1px solid #b7c9c5; margin: 0 0 3pt 4pt; padding: 2pt 5pt; }
    table { border-collapse: collapse; table-layout: fixed; width: 100%; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th, td { border: .5pt solid #a7b8b8; padding: 4pt 5pt; vertical-align: top; overflow-wrap: anywhere; text-align: right; }
    thead th { padding: 3pt 4pt; background: #e9f2ef; color: #133d40; font-size: 8.5pt; font-weight: 500; }
    .teacher-name { width: 19%; }
    .row-number { width: 3em; text-align: center; white-space: nowrap; font-variant-numeric: tabular-nums; }
    tbody th { font-weight: 600; }
    .weekly-prep-table :is(th, td) { text-align: center; vertical-align: middle; }
    .weekly-prep-table :is(.teacher-name, th[scope="row"]) { text-align: right; vertical-align: top; }
    td small { display: block; font-size: 8pt; margin-top: 2pt; }
    .sync { background: #deecfc; color: #15426e; print-color-adjust: exact; }
    .async, .day-prepared { background: #d9f2e5; color: #155038; print-color-adjust: exact; }
    td.unprepared { background: #fbe2db; color: #802c19; print-color-adjust: exact; }
    td .unprepared { color: #802c19; }
    .activity-marker { display: inline-block; border-radius: 4px; padding: 1px 5px; background: #dceeff; color: #164b72; print-color-adjust: exact; }
    .no-schedule { background: #fff3e7; color: #a44817; font-weight: 600; print-color-adjust: exact; }
    .holiday { background: #fff0ae; color: #604600; font-weight: 650; print-color-adjust: exact; }
    .weekly-breakdown { display: none; }
    .weekly-print-subjects { display: block; color: #456263; font-size: 8pt; font-weight: 400; margin-top: 2pt; }
    .audit-section h2 { margin: 10pt 0 5pt; font-size: 13pt; break-after: avoid; }
    .audit-table :is(th, td) { text-align: center; vertical-align: middle; }
    .audit-table tbody :is(th, td) { padding-block: 3pt; }
    .audit-table :is(thead th:first-child, tbody th) { text-align: right; }
    .audit-table thead th:first-child { width: 61%; }
    .audit-table thead th:nth-child(2) { width: 14%; }
    .audit-table .student-without-class > * { background: #fbe2db; color: #802c19; print-color-adjust: exact; }
    @media screen {
      body { margin: 18px auto; padding: 0 16px; max-width: 1240px; }
      button { font: inherit; padding: 5px 12px; cursor: pointer; margin-bottom: 12px; }
    }
    @media print {
      button, .report-print-status { display: none; }
      thead { print-color-adjust: exact; }
      thead th { white-space: nowrap; }
      .audit-section + .audit-section { break-before: page; }
    }
    ${customStyles}
  `);
  if (!isolated) doc.adoptedStyleSheets = [styles];
  const printButton = doc.createElement('button');
  printButton.type = 'button';
  printButton.textContent = 'طباعة أو حفظ PDF';
  const printStatus = doc.createElement('p');
  printStatus.className = 'report-print-status';
  printStatus.setAttribute('role', 'status');
  printStatus.hidden = true;
  function showPrintStatus(message) {
    if (preview.closed) return;
    if (isolated) {
      content.dispatchEvent(new Event('taqareeri-print-failed'));
      return;
    }
    printStatus.textContent = message;
    printStatus.hidden = false;
  }
  function printReport() {
    if (preview.closed) return;
    printStatus.hidden = true;
    try {
      preview.print();
    } catch {
      showPrintStatus('تعذّر فتح نافذة الطباعة. جرّب الطباعة مرة أخرى من هذه المعاينة.');
    }
  }
  printButton.addEventListener('click', printReport);
  const title = doc.createElement('h1');
  title.textContent = titleText;
  const summary = doc.createElement('p');
  summary.textContent = result;
  summary.hidden = !result;
  const totals = doc.importNode(counts, true);
  totals.removeAttribute('id');
  totals.hidden = false;
  const contentCopy = doc.importNode(content, true);
  contentCopy.removeAttribute('id');
  doc.body.replaceChildren(printButton, printStatus, title, summary, totals, contentCopy);
  try {
    const ready = preparePreview?.(contentCopy);
    if (typeof ready?.then === 'function') {
      printButton.disabled = true;
      void Promise.resolve(ready).then(() => {
        if (preview.closed) return;
        printButton.disabled = false;
        printReport();
      }).catch(() => {
        if (preview.closed) return;
        printButton.disabled = false;
        showPrintStatus('لم يكتمل تجهيز المعاينة. يمكنك المحاولة من جديد عبر زر الطباعة.');
      });
    } else printReport();
  } catch {
    showPrintStatus('لم يكتمل تجهيز المعاينة. يمكنك المحاولة من جديد عبر زر الطباعة.');
  }
  return true;
};
