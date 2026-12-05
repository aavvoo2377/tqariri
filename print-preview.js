void (async () => {
  const id = location.hash.slice(1);
  if (!/^print-[\da-f-]{36}$/i.test(id)) return;
  const { [id]: report } = await chrome.storage.session.get(id);
  await chrome.storage.session.remove(id);
  if (!report) {
    document.body.textContent = 'أعد فتح المعاينة من زر الطباعة في التقرير.';
    return;
  }
  const parsed = new DOMParser().parseFromString(report.html, 'text/html');
  document.title = report.title;
  const styles = new CSSStyleSheet();
  styles.replaceSync(report.css);
  document.adoptedStyleSheets = [styles];
  document.body.replaceChildren(...parsed.body.childNodes);
  document.querySelector('button')?.addEventListener('click', () => window.print());
  await Promise.allSettled([...document.images].map(image => image.decode()));
  window.print();
})().catch(() => { document.body.textContent = 'تعذّر فتح معاينة الطباعة. أعد المحاولة من التقرير.'; });
