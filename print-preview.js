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
  const printButton = document.querySelector('button');
  if (printButton) printButton.disabled = true;
  for (const logo of document.querySelectorAll('img[data-ministry-logo]')) {
    logo.src = chrome.runtime.getURL('icons/ministry-of-education.png');
  }
  await Promise.all([...document.images].map(image => image.decode().catch(() => {
    image.replaceWith(document.createTextNode(image.alt));
  })));
  if (printButton) {
    printButton.disabled = false;
    printButton.addEventListener('click', () => window.print());
  }
  window.print();
})().catch(() => { document.body.textContent = 'تعذّر فتح معاينة الطباعة. أعد المحاولة من التقرير.'; });
