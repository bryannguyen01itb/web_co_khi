import{orderBreakdown,orderItemTotals}from'./order-metrics.js?v=featured-sales-sync-20270101-1';

export function renderAdminReports({view,get,set,flushCloudWrites,adminNotice,formatPriceInput,parsePriceInput,registerLiveRenderer}) {
  const $=selector=>view.querySelector(selector);
  let reports=get('monthlyReports',[]);
  const monthKey=value=>{const date=new Date(value);if(!Number.isFinite(date.getTime()))return'';const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit'}).formatToParts(date);return`${parts.find(part=>part.type==='year')?.value}-${parts.find(part=>part.type==='month')?.value}`};
  const orderDate=order=>order.deliveredAt||order.completedAt||order.updatedAt||order.createdAt;
  const dateLabel=value=>value?new Date(value).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
  let selectedMonth=monthKey(new Date());
  const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const monthLabels=Array.from({length:12},(_,index)=>`Tháng ${index+1}`);
  let calendarYear=Number(selectedMonth.slice(0,4));
  const reportMonthPickerMarkup=()=>{
    const [year,month]=selectedMonth.split('-');
    calendarYear=Number(year)||new Date().getFullYear();
    const currentMonth=monthKey(new Date());
    return `<div class="report-month-picker">
      <input id="report-month" type="hidden" value="${escape(selectedMonth)}">
      <button type="button" class="report-month-trigger" id="report-month-toggle" aria-label="Tháng báo cáo: ${monthLabels[Number(month)-1]}, ${year}" aria-haspopup="dialog" aria-expanded="false" aria-controls="report-month-popover">
        <svg class="report-month-trigger-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17"/></svg>
        <span class="report-month-trigger-copy"><strong>${monthLabels[Number(month)-1]} · ${year}</strong><small>Chọn tháng báo cáo</small></span>
        <svg class="report-month-trigger-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>
      </button>
      <div class="report-month-popover" id="report-month-popover" role="dialog" aria-label="Chọn tháng báo cáo" hidden>
        <div class="report-month-picker-heading"><div><span>CHỌN THÁNG</span><strong id="report-calendar-year">${calendarYear}</strong></div><div class="report-year-switcher">
          <button type="button" data-report-year-step="-1" aria-label="Năm trước"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 4-6 6 6 6"/></svg></button>
          <button type="button" data-report-year-step="1" aria-label="Năm sau"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 4 6 6-6 6"/></svg></button>
        </div></div>
        <div class="report-month-grid" role="group" aria-label="Các tháng trong năm">${monthLabels.map((label,index)=>{const value=String(index+1).padStart(2,'0'),selected=selectedMonth===`${String(calendarYear).padStart(4,'0')}-${value}`,today=currentMonth===`${String(calendarYear).padStart(4,'0')}-${value}`;return `<button type="button" data-report-calendar-month="${value}" class="${selected?'is-selected':''} ${today?'is-current':''}" aria-pressed="${selected}" ${today?'aria-current="date"':''} aria-label="${label} năm ${calendarYear}">${label.replace('Tháng ','Thg ')}</button>`}).join('')}</div>
        <div class="report-month-picker-footer"><span>Báo cáo được tổng hợp theo tháng</span><button type="button" data-report-current-month>Tháng này</button></div>
      </div>
    </div>`;
  };
  const updateCalendarMonths=()=>{
    const yearLabel=$('#report-calendar-year');
    if(yearLabel)yearLabel.textContent=String(calendarYear);
    view.querySelectorAll('[data-report-calendar-month]').forEach(button=>{
      const month=button.dataset.reportCalendarMonth;
      const value=`${String(calendarYear).padStart(4,'0')}-${month}`;
      const selected=value===selectedMonth,today=value===monthKey(new Date());
      button.classList.toggle('is-selected',selected);
      button.classList.toggle('is-current',today);
      button.setAttribute('aria-pressed',String(selected));
      if(today)button.setAttribute('aria-current','date');
      else button.removeAttribute('aria-current');
    });
  };
  const setMonthPickerOpen=open=>{
    const popover=$('#report-month-popover'),toggle=$('#report-month-toggle');
    if(!popover||!toggle)return;
    popover.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
  };
  const monthOrders=()=>get('orders',[]).filter(order=>monthKey(order.createdAt)===selectedMonth);
  const currentReport=()=>reports.find(report=>report.month===selectedMonth)||{month:selectedMonth,tiktokAdSpend:0,facebookAdSpend:0};
  const cash=value=>new Intl.NumberFormat('vi-VN').format(Number(value)||0)+'₫';
  const sources={website:'Website',tiktok:'TikTok',facebook:'Facebook',messenger:'Messenger',other:'Khác',admin:'Admin'};
  const updateReport=async next=>{
    reports=[...reports.filter(report=>report.month!==selectedMonth),{...currentReport(),...next,month:selectedMonth}].sort((a,b)=>a.month.localeCompare(b.month));
    set('monthlyReports',reports);
    try { await flushCloudWrites(); return true; }
    catch(error) { await adminNotice('Chưa lưu được báo cáo tháng. Kiểm tra kết nối rồi thử lại.','Lưu chưa thành công'); return false; }
  };
  const draw=()=>{
    const orders=monthOrders(),report=currentReport();
    const completed=get('orders',[]).filter(order=>order.status==='completed'&&monthKey(orderDate(order))===selectedMonth);
    const completedTotals=completed.reduce((sum,order)=>{
      const totals=orderBreakdown(order);
      sum.sale+=totals.sale;
      sum.cost+=totals.cost;
      sum.shipping+=totals.shipping;
      sum.packagingFee+=totals.packagingFee;
      sum.net+=totals.net;
      return sum;
    },{sale:0,cost:0,shipping:0,packagingFee:0,net:0});
    const orderRevenue=completedTotals.net;
    const adSpend=Number(report.facebookAdSpend||0);
    const netRevenue=orderRevenue-adSpend;
    view.innerHTML=`<div class="report-toolbar panel"><div class="field report-month-field"><span>Tháng báo cáo</span>${reportMonthPickerMarkup()}</div><ui-button type="button" class="btn" id="report-export">Xuất báo cáo Excel</ui-button></div>
      <div class="report-summary-grid">
        <article class="report-summary-card"><span>Đơn đặt trong tháng</span><strong>${orders.length}</strong><small>Tất cả nguồn · theo ngày tạo đơn</small></article>
        <article class="report-summary-card"><span>Đơn đã giao</span><strong>${completed.length}</strong><small>Tất cả nguồn · theo ngày chuyển sang Đã giao</small></article>
        <article class="report-summary-card"><span>Lãi đơn đã giao</span><strong>${cash(orderRevenue)}</strong><small>Đã trừ giá vốn, phí ship shop chịu và 2.000₫ đóng gói/đơn</small></article>
        <article class="report-summary-card"><span>Chi phí quảng cáo</span><strong>${cash(adSpend)}</strong><small>Tháng đang chọn</small></article>
        <article class="report-summary-card report-summary-primary"><span>Thu ròng sau quảng cáo</span><strong>${cash(netRevenue)}</strong><small>Đã trừ giá vốn, phí ship, đóng gói và quảng cáo</small></article>
      </div>
      <section class="panel report-ad-panel"><header class="report-panel-heading"><div><h2>Chi phí quảng cáo</h2><p>Theo tháng đang chọn</p></div></header><div class="report-ad-fields"><label class="field"><span>Tổng chi phí tháng này</span><ui-input id="report-facebook-spend" type="text" inputmode="numeric" value="${formatPriceInput(report.facebookAdSpend||0)}"></ui-input></label></div><ui-button type="button" class="btn" id="report-save-ads">Lưu chi phí</ui-button></section>
      <section class="panel report-orders-panel"><header class="report-panel-heading"><div><h2>Đơn đã giao trong tháng</h2><p>${completed.length} đơn từ mọi nguồn · Ghi nhận theo ngày chuyển trạng thái sang Đã giao. Mỗi sản phẩm một dòng; phí ship và đóng gói ghi ở dòng đầu của đơn.</p></div></header><div class="admin-table-wrap"><table class="ui-table ui-component admin-data-table report-table report-orders-table"><thead><tr><th>Ngày giao</th><th>Mã đơn</th><th>Mã vận đơn</th><th>Nguồn</th><th>Tên sản phẩm</th><th>Số combo / SP</th><th>Giá sale</th><th>Giá bán</th><th>Tổng giá vốn</th><th>Phí ship</th><th>Đóng gói</th><th>Sau chi phí</th></tr></thead><tbody>${completed.length?completed.slice().sort((a,b)=>String(orderDate(b)).localeCompare(String(orderDate(a)))).flatMap(order=>{const orderTotals=orderBreakdown(order),items=Array.isArray(order.items)&&order.items.length?order.items:[{productId:'',quantity:1,unitPrice:order.subtotal??order.total??0,costPrice:0}];return items.map((item,index)=>{const {quantity,units,sale,cost}=orderItemTotals(item),unitSale=Number(item.unitPrice??item.price??0),shipping=index===0?orderTotals.shipping:0,packagingFee=index===0?orderTotals.packagingFee:0,hasSale=item.wasSale===true||(item.wasSale==null&&Number(item.regularPrice??unitSale)>unitSale),net=sale-cost-shipping-packagingFee,quantityLabel=units>quantity?`${quantity} combo (${units} SP)`:`${units} SP`;return `<tr><td>${escape(dateLabel(orderDate(order)))}</td><td class="report-order-id">${escape(order.id)}</td><td>${escape(order.trackingNumber||'—')}</td><td>${escape(sources[order.source]||order.source||'Website')}</td><td class="report-product-name">${escape(item.productName||item.name||item.product?.name||'Tên sản phẩm chưa được lưu trong đơn')}</td><td class="report-quantity">${quantityLabel}</td><td>${hasSale?'<small class="report-sale-indicator">Có giá sale</small>':'—'}</td><td>${cash(sale)}</td><td>${cash(cost)}</td><td>${cash(shipping)}</td><td>${cash(packagingFee)}</td><td><strong>${cash(net)}</strong></td></tr>`})}).join(''):'<tr><td colspan="12" class="report-empty">Chưa có đơn giao trong tháng này.</td></tr>'}</tbody></table></div></section>`;
    $('#report-month').onchange=()=>{selectedMonth=$('#report-month').value||selectedMonth;draw()};
    $('#report-save-ads').onclick=async()=>{
      const facebookAdSpend=parsePriceInput($('#report-facebook-spend').value);
      if(await updateReport({facebookAdSpend})) { draw(); await adminNotice('Đã lưu chi phí quảng cáo.'); }
    };
    $('#report-facebook-spend').addEventListener('input',event=>{const input=event.currentTarget,position=input.selectionStart??input.value.length,digitsBefore=input.value.slice(0,position).replace(/\D/g,'').length,digits=input.value.replace(/\D/g,''),formatted=formatPriceInput(digits);input.value=formatted;let cursor=0,seen=0;while(cursor<formatted.length&&seen<digitsBefore){if(/\d/.test(formatted[cursor]))seen++;cursor++}input.setSelectionRange(cursor,cursor)});
    $('#report-facebook-spend').addEventListener('blur',event=>{event.currentTarget.value=formatPriceInput(event.currentTarget.value)});
    $('#report-export').onclick=()=>{
      const completedForExport=completed.slice().sort((a,b)=>String(orderDate(b)).localeCompare(String(orderDate(a)))),xmlEscape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
      const rows=[],merges=[];let rowNumber=0;
      const text=(value,style=5,mergeAcross=0)=>({value:String(value??''),style,type:'s',mergeAcross});
      const numeric=(value,style=9)=>({value:Number(value)||0,style,type:'n'});
      const columnName=number=>{let name='';for(let n=number;n;n=Math.floor((n-1)/26))name=String.fromCharCode(65+(n-1)%26)+name;return name};
      const addRow=(cells=[],height=24)=>{rowNumber++;let columnIndex=1;const cellXml=cells.map(item=>{const ref=`${columnName(columnIndex)}${rowNumber}`,merge=item.mergeAcross||0;if(merge)merges.push(`<mergeCell ref="${ref}:${columnName(columnIndex+merge)}${rowNumber}"/>`);const value=item.type==='n'?`<v>${item.value}</v>`:`<is><t xml:space="preserve">${xmlEscape(item.value)}</t></is>`;columnIndex+=merge+1;return `<c r="${ref}" s="${item.style}" t="${item.type==='n'?'n':'inlineStr'}">${value}</c>`}).join('');rows.push(`<row r="${rowNumber}" ht="${height}" customHeight="1">${cellXml}</row>`);return rowNumber};
      addRow([text(`NA METAL · BÁO CÁO THÁNG ${selectedMonth}`,1,11)],36);
      addRow([text('Tất cả nguồn đơn · Thống kê theo ngày đặt và ngày giao hàng',2,11)],24);
      addRow([text('TỔNG QUAN',3,1)],25);
      addRow([text('Tổng đơn đặt trong tháng · mọi nguồn',12),numeric(orders.length,13)]);
      addRow([text('Đã giao trong tháng · theo ngày giao',12),numeric(completed.length,13)]);
      addRow([text('Chi phí quảng cáo',12),numeric(adSpend,14)]);
      addRow([text('Thu ròng sau quảng cáo',12),numeric(netRevenue,15)]);
      addRow([text('')],10);
      addRow([text('ĐƠN ĐÃ GIAO · MỌI NGUỒN',3,11)],25);
      addRow([text('TỔNG CỘNG',12,6),numeric(completedTotals.sale,14),numeric(completedTotals.cost,14),numeric(completedTotals.shipping,14),numeric(completedTotals.packagingFee,14),numeric(orderRevenue,15)],30);
      const tableHeaderRow=addRow(['Ngày giao','Mã đơn','Mã vận đơn','Nguồn','Tên sản phẩm','Số combo / SP','Giá sale','Giá bán','Tổng giá vốn','Phí ship','Đóng gói','Sau chi phí'].map(value=>text(value,4)),32);
      let orderItemCount=0;
      completedForExport.forEach(order=>{
        const orderTotals=orderBreakdown(order),items=Array.isArray(order.items)&&order.items.length?order.items:[{productId:'',quantity:1,unitPrice:order.subtotal??order.total??0,costPrice:0}];
        items.forEach((item,index)=>{
          const {quantity,units,sale,cost}=orderItemTotals(item),unitSale=Number(item.unitPrice??item.price??0),shipping=index===0?orderTotals.shipping:0,packagingFee=index===0?orderTotals.packagingFee:0,hasSale=item.wasSale===true||(item.wasSale==null&&Number(item.regularPrice??unitSale)>unitSale),net=sale-cost-shipping-packagingFee,quantityLabel=units>quantity?`${quantity} combo (${units} SP)`:`${units} SP`;
          addRow([text(dateLabel(orderDate(order)),6),text(order.id,7),text(order.trackingNumber||'—',8),text(sources[order.source]||order.source||'Website'),text(item.productName||item.name||item.product?.name||'Tên sản phẩm chưa được lưu trong đơn',8),text(quantityLabel,13),text(hasSale?'CÓ GIÁ SALE':'—',hasSale?11:5),numeric(sale),numeric(cost),numeric(shipping),numeric(packagingFee),numeric(net,10)],30);orderItemCount++;
        });
      });
      if(!orderItemCount)addRow([text('Không có đơn đã giao trong tháng này.',5,11)]);
      const columns=[14,26,20,13,28,13,14,16,16,16,16,16].map((width,index)=>`<col min="${index+1}" max="${index+1}" width="${width}" customWidth="1"/>`).join('');
      const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="${tableHeaderRow}" topLeftCell="A${tableHeaderRow+1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${tableHeaderRow+1}" sqref="A${tableHeaderRow+1}"/></sheetView></sheetViews><cols>${columns}</cols><sheetData>${rows.join('')}</sheetData><autoFilter ref="A${tableHeaderRow}:L${Math.max(tableHeaderRow,tableHeaderRow+orderItemCount)}"/>${merges.length?`<mergeCells count="${merges.length}">${merges.join('')}</mergeCells>`:''}<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`;
      const workbook=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Báo cáo tháng" sheetId="1" r:id="rId1"/></sheets></workbook>`;
      const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0 &quot;₫&quot;"/></numFmts><fonts count="6"><font><sz val="10"/><name val="Arial"/><color rgb="FF263248"/></font><font><b/><sz val="17"/><name val="Arial"/><color rgb="FFFFFFFF"/></font><font><sz val="10"/><name val="Arial"/><color rgb="FF62708A"/></font><font><b/><sz val="11"/><name val="Arial"/><color rgb="FF34415F"/></font><font><b/><sz val="10"/><name val="Arial"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="10"/><name val="Arial"/><color rgb="FF18794E"/></font></fonts><fills count="9"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF34415F"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF3F5FB"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDFE6FF"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4F5FF2"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE7F6ED"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF0CC"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F3FF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFDCE3EF"/></left><right style="thin"><color rgb="FFDCE3EF"/></right><top style="thin"><color rgb="FFDCE3EF"/></top><bottom style="thin"><color rgb="FFDCE3EF"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="16"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="164" fontId="5" fillId="6" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="3" fillId="7" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="3" fillId="8" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="164" fontId="5" fillId="6" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
      const files=[['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],['xl/workbook.xml',workbook],['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],['xl/worksheets/sheet1.xml',sheet],['xl/styles.xml',styles]];
      const encoder=new TextEncoder(),crc32=bytes=>{let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return(crc^0xffffffff)>>>0},localParts=[],centralParts=[];let offset=0;
      for(const [name,content] of files){const nameBytes=encoder.encode(name),data=encoder.encode(content),crc=crc32(data),local=new Uint8Array(30+nameBytes.length+data.length),localView=new DataView(local.buffer);localView.setUint32(0,0x04034b50,true);localView.setUint16(4,20,true);localView.setUint16(6,0,true);localView.setUint16(8,0,true);localView.setUint32(14,crc,true);localView.setUint32(18,data.length,true);localView.setUint32(22,data.length,true);localView.setUint16(26,nameBytes.length,true);localView.setUint16(28,0,true);local.set(nameBytes,30);local.set(data,30+nameBytes.length);localParts.push(local);const central=new Uint8Array(46+nameBytes.length),centralView=new DataView(central.buffer);centralView.setUint32(0,0x02014b50,true);centralView.setUint16(4,20,true);centralView.setUint16(6,20,true);centralView.setUint16(8,0,true);centralView.setUint16(10,0,true);centralView.setUint32(16,crc,true);centralView.setUint32(20,data.length,true);centralView.setUint32(24,data.length,true);centralView.setUint16(28,nameBytes.length,true);centralView.setUint16(30,0,true);centralView.setUint16(32,0,true);centralView.setUint16(34,0,true);centralView.setUint32(38,0,true);centralView.setUint32(42,offset,true);central.set(nameBytes,46);centralParts.push(central);offset+=local.length}
      const centralSize=centralParts.reduce((sum,part)=>sum+part.length,0),end=new Uint8Array(22),endView=new DataView(end.buffer);endView.setUint32(0,0x06054b50,true);endView.setUint16(8,files.length,true);endView.setUint16(10,files.length,true);endView.setUint32(12,centralSize,true);endView.setUint32(16,offset,true);
      const blob=new Blob([...localParts,...centralParts,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`bao-cao-${selectedMonth}-chi-tiet-san-pham.xlsx`;document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
    };
  };
  view.addEventListener('click',event=>{
    const toggle=event.target.closest('#report-month-toggle');
    if(toggle){
      const open=$('#report-month-popover').hidden;
      calendarYear=Number($('#report-month').value.slice(0,4))||calendarYear;
      updateCalendarMonths();
      setMonthPickerOpen(open);
      if(open)requestAnimationFrame(()=>view.querySelector('[data-report-calendar-month].is-selected')?.focus());
      return;
    }
    const yearStep=event.target.closest('[data-report-year-step]');
    if(yearStep){
      calendarYear=Math.min(9999,Math.max(1,calendarYear+Number(yearStep.dataset.reportYearStep)));
      updateCalendarMonths();
      return;
    }
    const month=event.target.closest('[data-report-calendar-month]');
    if(month){
      $('#report-month').value=`${String(calendarYear).padStart(4,'0')}-${month.dataset.reportCalendarMonth}`;
      $('#report-month').dispatchEvent(new Event('change',{bubbles:true}));
      requestAnimationFrame(()=>$('#report-month-toggle')?.focus());
      return;
    }
    if(event.target.closest('[data-report-current-month]')){
      $('#report-month').value=monthKey(new Date());
      $('#report-month').dispatchEvent(new Event('change',{bubbles:true}));
      requestAnimationFrame(()=>$('#report-month-toggle')?.focus());
    }
  });
  document.addEventListener('click',event=>{
    const popover=$('#report-month-popover'),picker=view.querySelector('.report-month-picker');
    if(popover&&!popover.hidden&&!picker?.contains(event.target))setMonthPickerOpen(false);
  });
  document.addEventListener('keydown',event=>{
    const popover=$('#report-month-popover');
    if(event.key==='Escape'&&popover&&!popover.hidden){setMonthPickerOpen(false);$('#report-month-toggle')?.focus();}
  });
  draw();
  registerLiveRenderer('monthlyReports',()=>{reports=get('monthlyReports',[]);draw()});
  registerLiveRenderer('orders',draw);
}
