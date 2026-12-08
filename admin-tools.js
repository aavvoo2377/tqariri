globalThis.TaqareeriAdminTools = (shadow, school) => {
  function element(tag, text, attributes = {}) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  function button(text, action, primary = false) {
    const node = element('button', text, { type: 'button' });
    if (primary) node.className = 'primary';
    node.addEventListener('click', action);
    return node;
  }

  const styles = new CSSStyleSheet();
  styles.replaceSync(`
    .tq-admin .admin-form { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(175px,100%),1fr)); gap:12px; margin-block:12px; }
    .tq-admin .admin-form label { display:grid; gap:4px; align-content:start; }
    .tq-admin .admin-form[hidden] { display:none; }
    .tq-admin :is(input, select, textarea) { min-width:0; max-width:100%; border:1px solid #bfd3cd; border-radius:7px; padding:7px; font:inherit; background:white; color:#12393c; }
    .tq-admin textarea { min-height:70px; resize:vertical; }
    .tq-admin progress { width:100%; accent-color:#12665d; }
    .tq-admin .admin-results { max-height:58vh; overflow:auto; }
    .tq-admin .admin-results th { position:sticky; top:0; }
    .tq-admin .admin-results a, .tq-admin a { color:#0c6156; }
    .tq-admin .admin-assignment-link { display:inline-block; padding:5px 10px; border:1px solid #bfd3cd; border-radius:7px; text-decoration:none; }
    .tq-admin .admin-assignment-link:hover { background:#e5f2ee; }
    .tq-admin.assignment-dialog { width:min(1120px, calc(100vw - 28px)); }
    .assignment-dialog > header { padding:10px 16px; }
    .assignment-dialog > header h1 { font-size:18px; }
    .assignment-dialog .body { padding:12px 16px 16px; }
    .assignment-dialog .toolbar { gap:6px 10px; }
    .assignment-dialog .toolbar label { display:flex; flex:1 1 210px; align-items:center; gap:6px; font-size:13px; }
    .assignment-dialog .toolbar input { flex:1; width:0; padding:5px 8px; font-weight:400; }
    .assignment-dialog .toolbar button { padding:5px 9px; font-size:13px; }
    .assignment-dialog .body > [role="status"] { margin:8px 0; font-size:12px; color:#435d5c; }
    .assignment-dialog .admin-results:has(.admin-assignment-table) { border:1px solid #d1e1de; border-radius:9px; background:#fff; }
    .assignment-dialog .admin-assignment-table { table-layout:fixed; min-width:580px; font-size:13px; line-height:1.3; }
    .assignment-dialog .admin-assignment-table :is(th, td) { padding:4px 8px; text-align:center; vertical-align:middle; }
    .assignment-dialog .admin-assignment-table thead th { padding-block:7px; }
    .assignment-dialog .admin-assignment-table thead th:first-child { width:29%; text-align:start; }
    .assignment-dialog .admin-assignment-table thead th:nth-child(2) { width:32%; }
    .assignment-dialog .admin-assignment-table thead th:nth-child(3) { width:20%; }
    .assignment-dialog .admin-assignment-table tbody .assignment-teacher { position:static; text-align:start; }
    .assignment-dialog .admin-assignment-table tbody :is(th, td) { background:#fff; }
    .assignment-dialog .admin-assignment-table tbody:nth-of-type(even) :is(th, td) { background:#f3f8f6; }
    .assignment-dialog .admin-assignment-table tbody + tbody tr:first-child > * { border-top:1px solid #b4cbc5; }
    .assignment-dialog .admin-assignment-table .assignment-class { border-inline-end:1px solid #d1dddd; }
    .assignment-dialog .admin-assignment-link { padding:3px 7px; font-size:12px; background:#fff; }
    .assignment-dialog .admin-assignment-link:hover { background:#e5f2ee; }
    .tq-admin .admin-performance-table { table-layout:auto; }
    .tq-admin .admin-teacher-group-table :is(td, thead th:not(:first-child)) { text-align:center; }
    .tq-admin .admin-results .admin-performance-table .performance-single-line { white-space:nowrap; overflow-wrap:normal; }
    .tq-admin .admin-teacher-group-table :is(th, td) { vertical-align:middle; }
    .tq-admin .admin-teacher-group-table tbody:nth-of-type(odd) :is(th, td) { background:#eaf4f0; }
    .tq-admin .admin-teacher-group-table tbody:nth-of-type(even) :is(th, td) { background:#f5f7fb; }
    .tq-admin .admin-teacher-group-table tbody + tbody tr:first-child > * { border-top:2px solid #aac5be; }
    .tq-admin .admin-teacher-group-table tbody th { position:static; text-align:right; }
    .tq-admin .admin-insights-settings { border:1px solid #d2e2dc; border-radius:9px; padding:0 12px; margin:0 0 12px; }
    .tq-admin .admin-insights-settings legend { padding-inline:5px; font-weight:600; }
    .tq-admin .admin-insights-settings label:has(input[type="checkbox"]) { display:flex; align-items:center; }
    .tq-admin .admin-insights-settings input[type="checkbox"] { accent-color:#12665d; }
    .tq-admin .admin-assignment-empty { color:#a12d23; }
    .tq-admin .admin-results td { white-space:pre-line; }
    .tq-admin .admin-results .admin-problem td { background:#fae0d7; color:#7d301a; }
    .tq-admin .admin-results button { padding:4px 8px; }
    .tq-admin .admin-scroll { overflow:auto; }
    .tq-admin .admin-scroll th { min-width:7em; }
    .tq-admin .admin-builder-grid { min-width:850px; table-layout:fixed; }
    .tq-admin .admin-builder-grid td { vertical-align:top; }
    .tq-admin .admin-slot { min-height:48px; display:grid; gap:4px; align-content:start; }
    .tq-admin .admin-slot button { white-space:normal; overflow-wrap:anywhere; text-align:start; font-size:.85em; }
  `);
  shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, styles];

  function panel(title) {
    const dialog = element('dialog', null, { class: 'tq-admin', dir: 'rtl', 'aria-label': title });
    const header = element('header');
    header.append(element('h1', title), button('إغلاق', () => dialog.close()));
    const body = element('section', null, { class: 'body' });
    const controls = element('div', null, { class: 'toolbar' });
    const status = element('p', '', { role: 'status' });
    const progress = element('progress', null, { hidden: '', 'aria-label': 'تقدّم العملية' });
    const results = element('div', null, { class: 'admin-results' });
    let active;
    const stop = button('إيقاف', () => active?.abort());
    stop.hidden = true;
    controls.append(stop);
    body.append(controls, status, progress, results);
    dialog.append(header, body);
    shadow.append(dialog);
    dialog.addEventListener('close', () => active?.abort());

    async function run(action) {
      if (active) return;
      const operation = active = new AbortController();
      const locked = [...body.querySelectorAll('button, input, select, textarea')].filter(node => node !== stop && !node.disabled);
      locked.forEach(node => { node.disabled = true; });
      progress.removeAttribute('value');
      stop.hidden = progress.hidden = false;
      status.textContent = 'جاري القراءة…';
      function update(message, done, total) {
        if (operation.signal.aborted) return;
        status.textContent = message;
        if (Number.isFinite(total) && total > 0) {
          progress.max = total;
          progress.value = done;
        } else progress.removeAttribute('value');
      }
      try {
        await action(operation.signal, update);
      } catch (error) {
        status.textContent = operation.signal.aborted ? 'تم إيقاف العملية.' : error.message || 'تعذّرت القراءة.';
      } finally {
        active = null;
        stop.hidden = progress.hidden = true;
        locked.forEach(node => { node.disabled = false; });
      }
    }
    return { dialog, body, controls, status, results, run, open: () => dialog.showModal() };
  }

  function field(parent, name, tag = 'input', attributes = {}) {
    const label = element('label', name);
    const input = element(tag, null, attributes);
    label.append(input);
    parent.append(label);
    return input;
  }

  function table(columns, rows) {
    const table = element('table');
    const heading = table.createTHead().insertRow();
    for (const name of columns) heading.append(element('th', name, { scope: 'col' }));
    const body = table.createTBody();
    for (const values of rows) {
      const row = body.insertRow();
      for (const value of values) {
        const cell = row.insertCell();
        if (value instanceof Node) cell.append(value);
        else cell.textContent = value ?? '—';
      }
    }
    return table;
  }

  function pdf(title, content, note = '', styles = '', preparePreview) {
    if (!globalThis.TaqareeriPrint(content, element('div'), school.localDate(), note, title, styles, preparePreview)) {
      throw Error('اسمح بفتح نافذة الطباعة في Chrome.');
    }
  }

  function downloadCsv(name, columns, rows) {
    const escape = value => {
      const text = String(value ?? '');
      const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text;
      return '"' + safe.replaceAll('"', '""') + '"';
    };
    const body = [columns, ...rows].map(row => row.map(escape).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', body], { type: 'text/csv;charset=utf-8' }));
    const link = element('a', null, { href: url, download: name + '.csv' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function schoolScope() {
    const id = school.selectedSchoolId();
    if (!id || !/^[\w+=.-]+$/.test(id)) throw Error(school.schoolAccessMessage);
    return id;
  }

  return { element, button, panel, field, table, pdf, downloadCsv, schoolScope };
};
