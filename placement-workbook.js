globalThis.TaqareeriWorkbookSheets = async function* (file) {
  const invalid = () => new Error('تعذّرت قراءة ملف Excel. اختر ملف نور بصيغة XLSX.');
  if (!/\.xlsx$/i.test(file.name) || file.size > 20_000_000 || file.size < 22) throw invalid();
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder();
  const files = new Map();
  let end = view.byteLength - 22;
  const start = Math.max(0, end - 65535);
  while (end >= start && (view.getUint32(end, true) !== 0x06054b50
      || end + 22 + view.getUint16(end + 20, true) !== view.byteLength)) end -= 1;
  if (end < start || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) throw invalid();
  const entries = view.getUint16(end + 10, true);
  let cursor = view.getUint32(end + 16, true);
  if (entries > 1500) throw invalid();
  for (let index = 0; index < entries; index += 1) {
    if (cursor + 46 > end || view.getUint32(cursor, true) !== 0x02014b50) throw invalid();
    const size = view.getUint16(cursor + 28, true);
    const next = cursor + 46 + size + view.getUint16(cursor + 30, true) + view.getUint16(cursor + 32, true);
    if (next > end) throw invalid();
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + size));
    if (/^xl\/(?:sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/i.test(name)) {
      files.set(name, { flags: view.getUint16(cursor + 8, true), method: view.getUint16(cursor + 10, true),
        compressed: view.getUint32(cursor + 20, true), size: view.getUint32(cursor + 24, true),
        offset: view.getUint32(cursor + 42, true) });
    }
    cursor = next;
  }

  async function xml(file) {
    if (!file || file.flags & 1 || file.size > 12_000_000 || file.offset + 30 > end
        || view.getUint32(file.offset, true) !== 0x04034b50) throw invalid();
    const from = file.offset + 30 + view.getUint16(file.offset + 26, true) + view.getUint16(file.offset + 28, true);
    if (from + file.compressed > end || (file.method !== 0 && file.method !== 8)) throw invalid();
    const part = bytes.subarray(from, from + file.compressed);
    let content = part;
    if (file.method === 8) {
      const reader = new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      content = new Uint8Array(file.size);
      let written = 0;
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          if (written + chunk.value.length > content.length) throw invalid();
          content.set(chunk.value, written);
          written += chunk.value.length;
        }
      } finally { await reader.cancel().catch(() => {}); }
      if (written !== file.size) throw invalid();
    } else if (content.length !== file.size) throw invalid();
    const doc = new DOMParser().parseFromString(decoder.decode(content), 'application/xml');
    if (doc.querySelector('parsererror')) throw invalid();
    return doc;
  }

  const textNodes = el => [...el.getElementsByTagNameNS('*', 't')].map(node => node.textContent).join('');
  const strings = files.has('xl/sharedStrings.xml')
    ? [...(await xml(files.get('xl/sharedStrings.xml'))).getElementsByTagNameNS('*', 'si')].map(textNodes) : [];
  function values(row) {
    const data = new Map();
    for (const cell of row.children) {
      if (cell.localName !== 'c') continue;
      const column = cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
      const raw = cell.getElementsByTagNameNS('*', 'v')[0]?.textContent ?? '';
      const format = cell.getAttribute('t');
      const value = format === 's' ? (raw ? strings[Number(raw)] : '') : format === 'inlineStr' ? textNodes(cell) : raw;
      if (column && value) data.set(column, value.trim());
    }
    return data;
  }

  for (const [name, part] of files) {
    if (!name.startsWith('xl/worksheets/')) continue;
    const rows = [...(await xml(part)).getElementsByTagNameNS('*', 'row')];
    yield { name, rows, values };
  }
};

globalThis.TaqareeriPlacementWorkbook = async (file, { contacts = false, context = false } = {}) => {
  if (file.size < 8 || file.size > 20_000_000) throw Error('حجم ملف الإرشاد غير صالح.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const legacy = [208, 207, 17, 224, 161, 177, 26, 225].every((value, i) => bytes[i] === value);
  if (!legacy && !(bytes[0] === 80 && bytes[1] === 75)) throw Error('تعذّرت قراءة الملف. اختر ملف إرشاد نور بصيغة XLS أو XLSX.');
  const workbook = XLSX.read(bytes, { type: 'array', cellFormula: false, cellHTML: false });
  const normalize = value => value.normalize('NFKC').replace(/[أإآ]/g, 'ا').replace(/[\u064b-\u065f\u0640]/g, '');
  const columns = ['رقم الطالب', 'اسم الطالب', 'رقم الصف', 'الفصل'].map(normalize);
  const schoolNames = new Set();
  if (context) {
    for (const sheetName of workbook.SheetNames) {
      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, range: 'A1:AZ20' });
      for (const row of rows) {
        const cells = row.map(value => String(value ?? '').trim()).filter(Boolean);
        if (cells.length === 2 && /^اسم المدرس[ةه]\s*[:：]?$/.test(normalize(cells[0]))) schoolNames.add(cells[1]);
      }
    }
  }
  for (const sheetName of workbook.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, raw: false, blankrows: true });
    let header;
    for (const [index, row] of rows.slice(0, 20).entries()) {
      const keys = columns.map(label => row.findIndex(value => normalize(String(value ?? '').trim()) === label));
      if (keys.every(key => key >= 0) && new Set(keys).size === keys.length) {
        header = { keys, index };
        if (contacts) {
          const titles = row.map(value => normalize(String(value ?? '').trim()));
          const explicit = titles.findIndex(title => /(?:جوال|هاتف).*ولي الامر|ولي الامر.*(?:جوال|هاتف)/.test(title));
          const column = explicit >= 0 ? explicit : titles.findIndex(title => /^(?:رقم )?الجوال$/.test(title));
          if (column < 0) continue;
          header.contact = { column, explicit: explicit >= 0 };
        }
        break;
      }
    }
    if (!header || (contacts && !header.contact)) continue;
    const students = [];
    for (const [offset, row] of rows.slice(header.index + 1).entries()) {
      const [id, name, grade, section] = header.keys.map(key => String(row[key] ?? '').trim());
      if (id || name || grade || section) {
        const item = { id, name, grade, section, row: header.index + offset + 2 };
        if (contacts) item.mobile = String(row[header.contact.column] ?? '').trim();
        students.push(item);
      }
    }
    if (students.length) {
      if (context) return { students, schoolName: schoolNames.size === 1 ? [...schoolNames][0] : '' };
      return contacts ? { students, explicit: header.contact.explicit } : students;
    }
  }
  throw new Error(contacts ? 'لم يظهر عمود الجوال في كشف الإرشاد.' : 'أعمدة نور المطلوبة هي رقم الطالب، اسم الطالب، رقم الصف والفصل.');
};
