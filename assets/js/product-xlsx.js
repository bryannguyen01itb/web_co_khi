const PRODUCT_HEADERS = [
  'Mã sản phẩm',
  'Tên sản phẩm*',
  'Mô tả',
  'Giá bán (₫)*',
  'Giá nhập / 1 SP (₫)',
  'Tồn kho',
  'Thương hiệu',
  'Xuất xứ',
  'Danh mục (tên, nhiều mục cách nhau bằng |)',
  'Chỉ bán theo combo (Có/Không)',
];

const VARIANT_HEADERS = [
  'Mã sản phẩm*',
  'Tên biến thể*',
  'Giá bán (₫)',
  'Giá nhập / 1 SP (₫)',
  'Tồn kho',
];

const COMBO_HEADERS = [
  'Mã sản phẩm*',
  'Loại áp dụng',
  'Tên combo*',
  'Số lượng SP / combo*',
  'Giá combo (₫)*',
];

const escapeXml = value => String(value ?? '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);

const columnName = number => {
  let name = '';
  for (let value = number; value; value = Math.floor((value - 1) / 26)) name = String.fromCharCode(65 + (value - 1) % 26) + name;
  return name;
};

function worksheet(rows, widths, { filter = false, freezeHeader = false } = {}) {
  const rowXml = rows.map((row, rowIndex) => {
    const rowNumber = rowIndex + 1;
    const cells = row.map((value, columnIndex) => `<c r="${columnName(columnIndex + 1)}${rowNumber}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`).join('');
    return `<row r="${rowNumber}">${cells}</row>`;
  }).join('');
  const cols = widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"${index === 2 || index === 3 ? ' style="1"' : ''}/>`).join('');
  const views = freezeHeader ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>' : '';
  const autoFilter = filter ? `<autoFilter ref="A1:${columnName(widths.length)}1"/>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${views}<cols>${cols}</cols><sheetData>${rowXml}</sheetData>${autoFilter}<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`;
}

function zipStored(files) {
  const encoder = new TextEncoder();
  const crc32 = bytes => {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const [name, content] of files) {
    const nameBytes = encoder.encode(name), data = encoder.encode(content), crc = crc32(data);
    const local = new Uint8Array(30 + nameBytes.length + data.length), localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true); localView.setUint16(4, 20, true); localView.setUint32(14, crc, true);
    localView.setUint32(18, data.length, true); localView.setUint32(22, data.length, true); localView.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30); local.set(data, 30 + nameBytes.length); localParts.push(local);
    const central = new Uint8Array(46 + nameBytes.length), centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true); centralView.setUint16(4, 20, true); centralView.setUint16(6, 20, true);
    centralView.setUint32(16, crc, true); centralView.setUint32(20, data.length, true); centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, nameBytes.length, true); centralView.setUint32(42, offset, true);
    central.set(nameBytes, 46); centralParts.push(central); offset += local.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0), end = new Uint8Array(22), endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true); endView.setUint16(8, files.length, true); endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true); endView.setUint32(16, offset, true);
  return new Blob([...localParts, ...centralParts, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export function downloadProductTemplate() {
  const instructions = [
    ['Nhập sản phẩm hàng loạt'],
    ['Điền dữ liệu từ dòng 2 trong tab Sản phẩm. Không đổi tên hoặc xóa hàng tiêu đề.'],
    ['Bắt buộc: Tên sản phẩm và Giá bán lớn hơn 0. Các cột còn lại có thể để trống.'],
    ['Mã sản phẩm dùng để liên kết biến thể và combo. Nếu để trống, mã sẽ được tạo bằng tên sản phẩm.'],
    ['Danh mục: nhập đúng tên danh mục trên website. Nhiều danh mục cách nhau bằng dấu |.'],
    ['Thương hiệu không bắt buộc. Để trống nếu sản phẩm không có thương hiệu rõ ràng.'],
    ['Chỉ bán theo combo: nhập Có nếu khách không được mua lẻ; nhập Không hoặc để trống để vẫn bán lẻ.'],
    ['Tab Biến thể: mỗi dòng là một lựa chọn có giá và tồn kho riêng, ví dụ Cần 30cm.'],
    ['Tab Combo: mỗi dòng là một mức combo. Nhập đúng tên biến thể ở Loại áp dụng để tạo combo riêng cho biến thể; để trống nếu combo áp dụng cho toàn sản phẩm.'],
    ['Ví dụ các cột Mã sản phẩm | Loại áp dụng | Tên combo | Số lượng | Giá combo: SRX-001 | Cần 30cm | Combo 3 cần 30cm | 3 | 280000; SRX-001 | Cần 50cm | Combo 3 cần 50cm | 3 | 330000.'],
    ['Sản phẩm không có biến thể: để trống Loại áp dụng, ví dụ SRX-002 | [trống] | Combo 3 | 3 | 250000.'],
    ['Mẫu này không nhập ảnh. Sau khi nhập sản phẩm, mở trang sửa sản phẩm để thêm ảnh.'],
    ['Giá và tồn kho nhập dạng số, không kèm ký hiệu tiền tệ.'],
    ['Sản phẩm nhập từ mẫu này sẽ được đặt trạng thái Đang bán.'],
    ['Mô tả được nhập dưới dạng văn bản; xuống dòng trong ô được giữ lại.'],
  ];
  const sheet1 = worksheet([PRODUCT_HEADERS], [18, 28, 54, 18, 18, 12, 22, 20, 42, 28], { filter: true, freezeHeader: true });
  const sheet2 = worksheet([VARIANT_HEADERS], [18, 28, 18, 18, 12], { filter: true, freezeHeader: true });
  const sheet3 = worksheet([COMBO_HEADERS], [18, 28, 28, 12, 18], { filter: true, freezeHeader: true });
  const sheet4 = worksheet(instructions, [110]);
  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>';
  const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0 &quot;₫&quot;"/></numFmts><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const files = [
    ['[Content_Types].xml', contentTypes],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sản phẩm" sheetId="1" r:id="rId1"/><sheet name="Biến thể" sheetId="2" r:id="rId2"/><sheet name="Combo" sheetId="3" r:id="rId3"/><sheet name="Hướng dẫn" sheetId="4" r:id="rId4"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/><Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', styles],
    ['xl/worksheets/sheet1.xml', sheet1],
    ['xl/worksheets/sheet2.xml', sheet2],
    ['xl/worksheets/sheet3.xml', sheet3],
    ['xl/worksheets/sheet4.xml', sheet4],
  ];
  const url = URL.createObjectURL(zipStored(files));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mau-nhap-san-pham-na-metal.xlsx';
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function unzipWorkbook(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let endOffset = -1;
  for (let offset = Math.max(0, bytes.length - 65557); offset <= bytes.length - 22; offset++) {
    if (view.getUint32(offset, true) === 0x06054b50) endOffset = offset;
  }
  if (endOffset < 0) throw new Error('Không đọc được cấu trúc XLSX. Hãy tải lại mẫu từ trang này.');
  const entries = new Map();
  const entryCount = view.getUint16(endOffset + 10, true);
  let cursor = view.getUint32(endOffset + 16, true);
  const decoder = new TextDecoder();
  for (let index = 0; index < entryCount; index++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error('Tệp Excel bị lỗi hoặc không được hỗ trợ.');
    const method = view.getUint16(cursor + 10, true), compressedSize = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true), extraLength = view.getUint16(cursor + 30, true), commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
    const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.slice(dataOffset, dataOffset + compressedSize);
    let content;
    if (method === 0) content = compressed;
    else if (method === 8) {
      if (typeof DecompressionStream !== 'function') throw new Error('Trình duyệt này chưa hỗ trợ đọc Excel nén. Hãy lưu bảng dưới dạng CSV UTF-8 rồi nhập lại.');
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      content = new Uint8Array(await new Response(stream).arrayBuffer());
    } else throw new Error('Tệp Excel dùng kiểu nén không được hỗ trợ.');
    entries.set(name, decoder.decode(content));
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

const localName = element => element.localName || element.nodeName.split(':').pop();
const children = (element, name) => [...element.children].filter(child => localName(child) === name);
const descendants = (element, name) => [...element.getElementsByTagName('*')].filter(child => localName(child) === name);
const parseXml = source => {
  const documentXml = new DOMParser().parseFromString(source, 'application/xml');
  if (documentXml.querySelector('parsererror')) throw new Error('Không đọc được cấu trúc workbook Excel.');
  return documentXml;
};

async function readXlsx(file) {
  const files = await unzipWorkbook(file);
  const workbookText = files.get('xl/workbook.xml'), relationText = files.get('xl/_rels/workbook.xml.rels');
  if (!workbookText || !relationText) throw new Error('Tệp thiếu workbook hoặc sheet dữ liệu.');
  const workbook = parseXml(workbookText), relations = parseXml(relationText);
  const sharedText = files.get('xl/sharedStrings.xml');
  const sharedStrings = sharedText ? descendants(parseXml(sharedText), 'si').map(item => descendants(item, 't').map(text => text.textContent).join('')) : [];
  const sheets = new Map();
  for (const sheetElement of descendants(workbook, 'sheet')) {
    const relationshipId = sheetElement.getAttribute('r:id') || sheetElement.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const relationship = descendants(relations, 'Relationship').find(item => item.getAttribute('Id') === relationshipId);
    if (!relationship) continue;
    const target = relationship.getAttribute('Target');
    const sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
    const sheetText = files.get(sheetPath);
    if (!sheetText) continue;
    const sheet = parseXml(sheetText);
    const rows = descendants(sheet, 'row').map(row => {
      const cells = [];
      for (const cell of children(row, 'c')) {
        const reference = cell.getAttribute('r') || '';
        const letters = reference.match(/^[A-Z]+/i)?.[0] || '';
        let column = 0;
        for (const character of letters.toUpperCase()) column = column * 26 + character.charCodeAt(0) - 64;
        column -= 1;
        const type = cell.getAttribute('t'), value = descendants(cell, 'v')[0]?.textContent ?? '';
        let text = value;
        if (type === 's') text = sharedStrings[Number(value)] ?? '';
        else if (type === 'inlineStr') text = descendants(cell, 't').map(item => item.textContent).join('');
        else if (type === 'b') text = value === '1' ? 'TRUE' : 'FALSE';
        cells[column] = text;
      }
      return cells;
    });
    sheets.set(String(sheetElement.getAttribute('name') || '').trim(), rows);
  }
  if (!sheets.has('Sản phẩm') && !sheets.size) throw new Error('Không tìm thấy sheet sản phẩm trong Excel.');
  return sheets;
}

const rowsToRecords = (rows, expectedHeaders) => {
  const headerRowIndex = rows.findIndex(row => row.some(value => String(value ?? '').trim()));
  if (headerRowIndex < 0) return [];
  const headers = rows[headerRowIndex].map(value => String(value ?? '').trim());
  const normalized = headers.map(value => value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim());
  for (const header of expectedHeaders) {
    if (!normalized.some(value => value.startsWith(header))) return null;
  }
  return rows.slice(headerRowIndex + 1).map((row, index) => {
    const item = {};
    headers.forEach((header, column) => { item[header] = row[column] ?? ''; });
    return { rowNumber: headerRowIndex + index + 2, data: item };
  }).filter(record => Object.values(record.data).some(value => String(value ?? '').trim()));
};

async function readNamedXlsx(file) {
  const sheets = await readXlsx(file);
  const productRows = sheets.get('Sản phẩm');
  if (!productRows) throw new Error('Không tìm thấy sheet Sản phẩm trong Excel.');
  const products = rowsToRecords(productRows, ['ten san pham', 'gia ban']);
  const variants = rowsToRecords(sheets.get('Biến thể') || [], ['ma san pham', 'ten bien the']);
  const combos = rowsToRecords(sheets.get('Combo') || [], ['ma san pham', 'loai ap dung', 'ten combo', 'so luong', 'gia combo']);
  if (!products) throw new Error('Sheet Sản phẩm thiếu cột Tên sản phẩm hoặc Giá bán.');
  return {
    products,
    variants: variants || [],
    combos: combos || [],
  };
}

function legacyRecords(rows) {
  const headerRowIndex = rows.findIndex(row => row.some(value => String(value ?? '').trim()));
  if (headerRowIndex < 0) throw new Error('Tệp chưa có hàng tiêu đề.');
  const headers = rows[headerRowIndex].map(value => String(value ?? '').trim());
  const normalized = headers.map(value => value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim());
  const required = ['ten san pham', 'gia ban'];
  const nameIndex = normalized.findIndex(value => value.startsWith(required[0]));
  const priceIndex = normalized.findIndex(value => value.startsWith(required[1]));
  if (nameIndex < 0 || priceIndex < 0) throw new Error('Không đúng mẫu. Cần có cột Tên sản phẩm và Giá bán (VND). Hãy tải mẫu Excel mới từ trang Sản phẩm.');
  return rows.slice(headerRowIndex + 1).map((row, index) => {
    const item = {};
    headers.forEach((header, column) => { item[header] = row[column] ?? ''; });
    return { rowNumber: headerRowIndex + index + 2, data: item };
  }).filter(record => Object.values(record.data).some(value => String(value ?? '').trim()));
}

export async function parseProductWorkbook(file) {
  const extension = String(file?.name || '').split('.').pop().toLowerCase();
  if (extension === 'csv') {
    return { products: legacyRecords(parseCsv(await file.text())), variants: [], combos: [] };
  }
  if (extension !== 'xlsx') throw new Error('Chỉ nhận tệp .xlsx hoặc .csv.');
  return readNamedXlsx(file);
}

function parseCsv(text) {
  const input = String(text).replace(/^\uFEFF/, '');
  const firstLine = input.split(/\r?\n/, 1)[0] || '';
  const delimiter = ['\t', ';', ','].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let index = 0; index < input.length; index++) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') { field += '"'; index++; }
      else if (character === '"') quoted = false;
      else field += character;
    } else if (character === '"') quoted = true;
    else if (character === delimiter) { row.push(field); field = ''; }
    else if (character === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += character;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  return rows;
}
