globalThis.TaqareeriReportWorkbook = (() => {
  function build(sheets, headings, widths, nameColumn) {
    const XLSX = globalThis.XLSX;
    const book = XLSX.utils.book_new();
    const usedNames = new Set(['history']);
    for (const { label, rows } of sheets) {
      const base = label.replace(/[:\\/?*\[\]\u0000-\u001f]/g, ' ').trim().replace(/^'+|'+$/g, '') || 'الفصل';
      let name = base.slice(0, 31).trimEnd().replace(/'+$/g, '') || 'الفصل';
      for (let suffix = 2; usedNames.has(name.toLowerCase()); suffix++) {
        const ending = ` (${suffix})`;
        name = base.slice(0, 31 - ending.length) + ending;
      }
      usedNames.add(name.toLowerCase());
      const worksheet = XLSX.utils.aoa_to_sheet([headings, ...rows]);
      worksheet['!cols'] = widths.map(wch => ({ wch }));
      worksheet['!rows'] = [{ hpt: 23 }, ...rows.map(() => ({ hpt: 19 }))];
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
    sheets.forEach((_, index) => update(`xl/worksheets/sheet${index + 1}.xml`, xml => xml
      .replace('<sheetView ', '<sheetView rightToLeft="1" ')
      .replace(/<c r="([A-Z]+)(\d+)"/g, (cell, column, row) => {
        const style = Number(row) === 1 ? 1 : Number(row) % 2 ? 5 : 3;
        return cell + ` s="${style + Number(column === nameColumn)}"`;
      })));
    return XLSX.CFB.write(zip, { type: 'array', fileType: 'zip', compression: true });
  }

  function download(title, sheets, headings, widths, nameColumn) {
    const bytes = build(sheets, headings, widths, nameColumn);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = title + '.xlsx';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { build, download };
})();
