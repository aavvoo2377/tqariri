globalThis.TaqareeriReportWorkbook = (() => {
  function build(sheets, headings, widths, nameColumn) {
    const XLSX = globalThis.XLSX;
    const book = XLSX.utils.book_new();
    const usedNames = new Set(['history']);
    for (const sheet of sheets) {
      const { label, rows, rowHeights } = sheet;
      const columns = sheet.headings ?? headings;
      const columnWidths = sheet.widths ?? widths ?? columns.map((heading, index) => {
        let length = String(heading).length;
        for (const row of rows) for (const line of String(row[index] ?? '').split('\n')) length = Math.max(length, line.length);
        return Math.max(8, Math.min(46, length + 4));
      });
      const base = label.replace(/[:\\/?*\[\]\u0000-\u001f]/g, ' ').trim().replace(/^'+|'+$/g, '') || 'الفصل';
      let name = base.slice(0, 31).trimEnd().replace(/'+$/g, '') || 'الفصل';
      for (let suffix = 2; usedNames.has(name.toLowerCase()); suffix++) {
        const ending = ` (${suffix})`;
        name = base.slice(0, 31 - ending.length) + ending;
      }
      usedNames.add(name.toLowerCase());
      const worksheet = XLSX.utils.aoa_to_sheet([columns, ...rows]);
      worksheet['!cols'] = columnWidths.map(wch => ({ wch }));
      worksheet['!rows'] = [columns, ...rows].map((row, index) => {
        const lines = Math.max(1, ...row.map((value, column) => String(value ?? '').split('\n')
          .reduce((length, line) => length + Math.max(1, Math.ceil(line.length / Math.max(6, columnWidths[column] - 3))), 0)));
        return { hpt: index > 0 && rowHeights?.[index - 1] || Math.min(390, Math.max(index ? 19 : 23, 15 * lines + 5)) };
      });
      worksheet['!autofilter'] = { ref: worksheet['!ref'] };
      XLSX.utils.book_append_sheet(book, worksheet, name);
    }

    // SheetJS Community writes the workbook structure. Add the report styles to its OOXML package.
    const zip = XLSX.CFB.read(new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' })), { type: 'buffer' });
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    function update(partName, transform) {
      const part = XLSX.CFB.find(zip, '/' + partName);
      part.content = encoder.encode(transform(decoder.decode(part.content)));
      part.size = part.content.length;
    }
    const cellStyles = [2, 0, 3].flatMap(fill => ['center', 'right'].map(horizontal =>
      `<xf numFmtId="0" fontId="${fill === 2 ? 1 : 0}" fillId="${fill}" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="${horizontal}" vertical="center" wrapText="1"/></xf>`)).join('');
    update('xl/styles.xml', xml => xml
      .replace('<fonts count="1">', '<fonts count="2">')
      .replace('</fonts>', '<font><b/><sz val="11"/><color rgb="FF17483F"/><name val="Calibri"/><family val="2"/></font></fonts>')
      .replace('<fills count="2">', '<fills count="4">')
      .replace('</fills>', ['FFDCEEE7', 'FFF2F8F5'].map(color =>
        `<fill><patternFill patternType="solid"><fgColor rgb="${color}"/><bgColor indexed="64"/></patternFill></fill>`).join('') + '</fills>')
      .replace('<cellXfs count="1">', '<cellXfs count="7">')
      .replace('</cellXfs>', cellStyles + '</cellXfs>'));
    sheets.forEach((sheet, index) => update(`xl/worksheets/sheet${index + 1}.xml`, xml => xml
      .replace(/<sheetView ([^>]+)\/>/, '<sheetView rightToLeft="1" $1><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView>')
      .replace(/<c r="([A-Z]+)(\d+)"/g, (cell, column, row) => {
        const style = Number(row) === 1 ? 1 : Number(row) % 2 ? 5 : 3;
        return cell + ` s="${style + Number(column === (sheet.nameColumn ?? nameColumn))}"`;
      })));
    return XLSX.CFB.write(zip, { type: 'array', fileType: 'zip', compression: true });
  }

  function download(title, sheets, headings, widths, nameColumn) {
    if (!sheets.some(sheet => sheet.rows.length)) throw Error('لا توجد نتائج جاهزة للتنزيل.');
    const bytes = build(sheets, headings, widths, nameColumn);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = title + '.xlsx';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function tableSheet(table, label) {
    function cellValue(cell) {
      const copy = cell.cloneNode(true);
      for (const control of copy.querySelectorAll('input, select, textarea, details, [hidden]')) control.remove();
      for (const control of copy.querySelectorAll('button')) {
        if (!cell.closest('.placement-table')) control.remove();
      }
      for (const br of copy.querySelectorAll('br')) br.replaceWith('\n');
      const values = [];
      function read(node) {
        if (node.nodeType === 3) { values.push(node.textContent); return; }
        const separated = node.matches?.('li, small, p, div, bdi, .schedule-subject');
        if (separated) values.push('\n');
        for (const child of node.childNodes) read(child);
        if (separated) values.push('\n');
      }
      read(copy);
      return values.join('').split('\n').map(line => line.trim()).filter(Boolean).join('\n');
    }
    function grid(rows, header = false) {
      const values = [];
      for (const [index, row] of rows.entries()) {
        const line = values[index] ??= [];
        let column = 0;
        for (const cell of row.cells) {
          while (line[column] !== undefined) column++;
          const text = cellValue(cell);
          const height = cell.rowSpan || rows.length - index;
          for (let y = index; y < Math.min(rows.length, index + height); y++) {
            const output = values[y] ??= [];
            for (let x = 0; x < cell.colSpan; x++) output[column + x] = header || x === 0 ? text : '';
          }
          column += cell.colSpan;
        }
      }
      return values;
    }
    const head = grid([...table.tHead?.rows ?? []], true);
    if (!head.length) return null;
    const length = Math.max(...head.map(row => row.length));
    const headings = Array.from({ length }, (_, index) =>
      [...new Set(head.map(row => row[index]).filter(Boolean))].join(' / ') || `العمود ${index + 1}`);
    const dayHeading = '.plan-day, .weekly-detail-day';
    const groupedDays = Boolean(table.querySelector(dayHeading));
    if (groupedDays) headings.unshift('اليوم والتاريخ');
    const firstName = headings.findIndex(value => /(?:المعل[ّم]+|الطالب|الاسم)/.test(value));
    const rows = [...table.tBodies].flatMap(body => {
      const bodyRows = [...body.rows].filter(row => !row.hidden);
      if (!groupedDays) return grid(bodyRows);
      const days = [{ label: '', rows: [] }];
      for (const row of bodyRows) {
        if (row.matches(dayHeading)) days.push({ label: cellValue(row.cells[0]), rows: [] });
        else days.at(-1).rows.push(row);
      }
      return days.flatMap(day => day.rows.length ? grid(day.rows).map(row => [day.label, ...row]) : day.label ? [[day.label]] : []);
    });
    return { label, headings, rows, nameColumn: firstName < 0 ? undefined : globalThis.XLSX.utils.encode_col(firstName) };
  }

  function downloadTables(title, content, metadata = [], extraSheets = []) {
    const tables = content?.matches('table') ? [content] : [...content?.querySelectorAll('table') ?? []];
    const sheets = tables.filter(table => !table.closest('[hidden]')).map((table, index) => {
      const section = table.closest('.class-plan, .audit-section, .comprehensive-section, .engagement-class');
      const label = table.caption?.textContent.trim() || section?.querySelector('.plan-class-name, h2, h3')?.textContent.trim()
        || (tables.length === 1 ? title : `جدول ${index + 1}`);
      return tableSheet(table, label);
    }).filter(sheet => sheet?.rows.length);
    const overview = metadata.filter(([, value]) => value !== undefined && value !== '');
    if (overview.length) sheets.unshift({ label: 'بيانات التقرير', headings: ['البند', 'القيمة'], rows: overview, nameColumn: 'B' });
    download(title, [...sheets, ...extraSheets]);
  }

  function bind(reference, exportReport, status) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'تنزيل Excel';
    function sync() { button.disabled = reference.disabled; }
    sync();
    new MutationObserver(sync).observe(reference, { attributes: true, attributeFilter: ['disabled'] });
    reference.after(button);
    button.addEventListener('click', () => {
      if (reference.disabled) return;
      try { exportReport(); }
      catch (error) { status.textContent = globalThis.TaqareeriAlertText(error.message) || 'تعذّر إعداد ملف Excel.'; }
    });
    return button;
  }

  return { build, download, downloadTables, bind };
})();
