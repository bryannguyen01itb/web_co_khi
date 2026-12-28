const VCO_HEADERS = [
  'STT',
  'Mã Đơn Khách Hàng',
  'Tên Người Nhận (*)',
  'Số ĐT Người Nhận (*)',
  'Địa Chỉ Người Nhận (*)',
  'Tên Hàng Hóa (*)',
  'Trọng lượng (gram)  (*)',
  'Tiền hàng (*)',
  'Giá trị hàng (VND) (*)',
  'Ghi Chú Giao Hàng',
  '           Cấu hình giao hàng\n1 = Cho xem hàng nhưng không cho thử\n2 = Cho thử hàng\n3 = Không cho xem hàng\nMặc định là 1',
  '           Cấu hình thu hộ\n0 -  Thu hộ = Tiền hàng\n1 - Thu hộ = Tiền hàng + Phí\nMặc định là 0',
  'Dài \n(Cm)',
  'Rộng\n(Cm)',
  'Cao\n(Cm)',
];

const escapeXml = value => String(value ?? '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);

const columnName = number => {
  let name = '';
  for (let value = number; value; value = Math.floor((value - 1) / 26)) name = String.fromCharCode(65 + (value - 1) % 26) + name;
  return name;
};

const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const orderShipping = order => order.shippingDetails || {};
const orderItems = order => Array.isArray(order.items) ? order.items : [];
const productName = item => item.productName || item.name || item.product?.name || item.title || 'Sản phẩm';
const itemSubtotal = order => orderItems(order).reduce((sum, item) => sum + number(item.unitPrice ?? item.price) * Math.max(1, number(item.quantity)), 0);

function vcoRow(order, index) {
  const shipping = orderShipping(order);
  const items = orderItems(order);
  const goodsTotal = number(order.subtotal ?? (itemSubtotal(order) || order.total));
  const address = [order.buyer?.address, order.buyer?.ward, order.buyer?.district, order.buyer?.city].map(value => String(value || '').trim()).filter(Boolean).join(', ');
  const goods = items.map(item => `${productName(item)} × ${Math.max(1, number(item.quantity))}`).join('; ');
  const collectOnDelivery = order.paymentMethod === 'bank_transfer' ? 0 : goodsTotal;
  return [
    { value: index + 1, type: 'number' },
    { value: order.id },
    { value: order.buyer?.name || '' },
    { value: order.buyer?.phone || '' },
    { value: address },
    { value: goods || 'Sản phẩm' },
    { value: number(shipping.weightGrams ?? order.weightGrams ?? 3000), type: 'number' },
    { value: collectOnDelivery, type: 'number' },
    { value: number(order.declaredValue ?? goodsTotal), type: 'number' },
    { value: shipping.deliveryNote || order.deliveryNote || 'Hàng dễ vỡ, xin nhẹ tay' },
    { value: number(shipping.deliveryConfig ?? 1), type: 'number' },
    { value: number(shipping.codConfig ?? 0), type: 'number' },
    { value: number(shipping.lengthCm ?? 18), type: 'number' },
    { value: number(shipping.widthCm ?? 10), type: 'number' },
    { value: number(shipping.heightCm ?? 5), type: 'number' },
  ];
}

function worksheet(rows, widths, filterRange) {
  const rowXml = rows.map((cells, rowIndex) => {
    const rowNumber = rowIndex + 1;
    const cellsXml = cells.map((cell, columnIndex) => {
      const ref = `${columnName(columnIndex + 1)}${rowNumber}`;
      if (cell.type === 'number') return `<c r="${ref}"><v>${number(cell.value)}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell.value)}</t></is></c>`;
    }).join('');
    return `<row r="${rowNumber}">${cellsXml}</row>`;
  }).join('');
  const cols = widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${columnName(widths.length)}${rows.length}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${rowXml}</sheetData><autoFilter ref="${filterRange}"/><pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`;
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

export function exportVcoOrders(orders) {
  const dataRows = [VCO_HEADERS, ...orders.map(vcoRow)];
  const rows = dataRows.map(row => row.map(cell => typeof cell === 'string' || typeof cell === 'number' ? { value: cell, type: typeof cell === 'number' ? 'number' : 'text' } : cell));
  const sheet1 = worksheet(rows, [8, 24, 25, 18, 44, 45, 18, 18, 22, 34, 34, 28, 12, 12, 12], `A1:O${rows.length}`);
  const dataSheetRows = [
    [{ value: 'Cấu Hình Đổi Trả' }, { value: 'Cấu Hình Giao Hàng' }],
    [{ value: 1, type: 'number' }, { value: 1, type: 'number' }],
    [{ value: 0, type: 'number' }, { value: 2, type: 'number' }],
    [{ value: '' }, { value: 3, type: 'number' }],
  ];
  const sheet2 = worksheet(dataSheetRows, [24, 24], 'A1:B4');
  const files = [
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Danh sách" sheetId="1" r:id="rId1"/><sheet name="DATA" sheetId="2" r:id="rId2"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml', sheet1],
    ['xl/worksheets/sheet2.xml', sheet2],
  ];
  const blob = zipStored(files);
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = `vco-don-hang-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
