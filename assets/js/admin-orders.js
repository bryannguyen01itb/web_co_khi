import{exportVcoOrders}from'./vco-export.js?v=vco-orders-export-20261228-1';
import{sizeReservedAdminRows}from'./admin-table-sizing.js?v=admin-row-fit-20261231-2';
export function renderAdminOrders({ view, orders: initialOrders, products: initialProducts, get, set, flushCloudWrites, adminNotice, adminPrompt, formatAdminDate, refreshPendingOrderBadge, registerLiveRenderer, fuzzyMatch, enhanceSelect }) {
  let orders = initialOrders;
  let products = initialProducts;
  let currentPage = 1;
  let pageSize = 10;
  let stopSizingRows = () => {};
  const selectedOrderIds = new Set();
  const money = value => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)}₫`;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const sourceName = source => ({ website: 'Web', tiktok: 'TikTok', messenger: 'Messenger', admin: 'Admin' }[source] || source || 'Web');
  const productNameForItem = item => item.productName || item.name || item.product?.name || item.title || 'Tên sản phẩm chưa được lưu trong đơn';

  view.innerHTML = `<div class="admin-orders-toolbar synced-list-toolbar"><ui-search id="order-search" type="search" placeholder="Tìm mã đơn, tên hoặc số điện thoại"></ui-search><ui-select id="order-filter"><option value="">Mọi trạng thái</option><option value="pending">Chờ xác nhận</option><option value="confirmed">Đã xác nhận</option><option value="awaiting_pickup">Chờ lấy hàng</option><option value="shipping">Đang vận chuyển</option><option value="completed">Đã giao</option><option value="cancelled">Đã hủy</option></ui-select><span id="order-count"></span><span id="selected-order-count">0 đã chọn</span><ui-select id="orders-page-size" aria-label="Số đơn mỗi trang"><option value="10">10 / trang</option><option value="20">20 / trang</option><option value="50">50 / trang</option></ui-select><ui-button type="button" class="btn gray" id="orders-clear-filters">Xóa tất cả lọc</ui-button><ui-button type="button" class="btn orders-export-button" id="orders-export"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5h9l5 5v12H5z"/><path d="M14 3.5v5h5M8 12l6 6m0-6-6 6"/></svg><span>Xuất VCO Excel</span></ui-button></div><div id="admin-order-list" class="admin-order-list"></div><div class="products-table-footer"><span id="orders-page-summary"></span><div id="order-pagination" class="inline-pagination products-pagination"></div></div>`;
  const $ = selector => view.querySelector(selector);

  const draw = () => {
    stopSizingRows();
    refreshPendingOrderBadge();
    const search = $('#order-search').value.trim();
    const status = $('#order-filter').value;
    const filtered = orders.filter(order => {
      const productText = (order.items || []).map(productNameForItem).join(' ');
      const haystack = [order.id, order.buyer?.name, order.buyer?.phone, productText].join(' ');
      return fuzzyMatch(search, [haystack, order.trackingNumber].join(' ')) && (!status || order.status === status);
    }).slice().sort((a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0));
    const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
    currentPage = Math.min(currentPage, pageCount);
    $('#order-count').textContent = `${filtered.length} đơn`;
    const visibleOrders = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const statusName = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', awaiting_pickup: 'Chờ lấy hàng', shipping: 'Đang vận chuyển', completed: 'Đã giao', cancelled: 'Đã hủy' };
    const reservedRows = pageSize === 10 && filtered.length ? Array.from({ length: Math.max(0, 10 - visibleOrders.length) }, () => '<tr class="admin-reserved-row" aria-hidden="true"><td colspan="12"></td></tr>').join('') : '';
    $('#admin-order-list').innerHTML = `<div class="admin-table-wrap ${filtered.length ? '' : 'is-empty'} orders-table-wrap"><table class="ui-table ui-component admin-data-table orders-table basic-orders-table ${pageSize === 10 ? 'reserved-10' : ''} ${filtered.length ? '' : 'is-empty'}"><thead><tr><th><ui-toggle type="checkbox" id="orders-select-page" aria-label="Chọn đơn trên trang"></ui-toggle></th><th>Mã đơn</th><th>Mã vận đơn</th><th>Thời gian đặt</th><th>Tên khách</th><th>SĐT</th><th>Địa chỉ</th><th>Sản phẩm</th><th>Tổng tiền</th><th>Nguồn</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${visibleOrders.map(order => `<tr><td><ui-toggle type="checkbox" data-order-select="${escape(order.id)}" ${selectedOrderIds.has(String(order.id)) ? 'checked' : ''} aria-label="Chọn đơn ${escape(order.id)}"></ui-toggle></td><td><strong>${escape(order.id)}</strong></td><td>${escape(order.trackingNumber || '—')}</td><td>${formatAdminDate(order.createdAt)}</td><td><strong>${escape(order.buyer?.name || 'Khách mua')}</strong></td><td><a href="tel:${escape(order.buyer?.phone || '')}">${escape(order.buyer?.phone || '—')}</a></td><td>${escape([order.buyer?.address, order.buyer?.ward, order.buyer?.district, order.buyer?.city].filter(Boolean).join(', '))}</td><td><div class="admin-table-items">${(order.items || []).map(item => { const product = products.find(entry => String(entry.id) === String(item.productId)); return `<span>${escape(productNameForItem(item))} × ${Number(item.quantity) || 0}</span>`; }).join('')}</div></td><td><strong>${money(order.total)}</strong></td><td>${escape(sourceName(order.source))}</td><td><span class="order-status-text status-${escape(order.status || 'pending')}">${escape(statusName[order.status] || order.status || 'Chờ xác nhận')}</span></td><td><ui-button type="button" class="btn gray order-edit-button" data-edit-order="${escape(order.id)}">Sửa</ui-button></td></tr>`).join('') || '<tr class="table-empty-row"><td colspan="12">Không tìm thấy đơn phù hợp.</td></tr>'}${reservedRows}</tbody></table></div>`;
    stopSizingRows = sizeReservedAdminRows($('#admin-order-list'));
    const selectPage = $('#orders-select-page');
    if (selectPage) selectPage.checked = visibleOrders.length > 0 && visibleOrders.every(order => selectedOrderIds.has(String(order.id)));
    $('#selected-order-count').textContent = `${selectedOrderIds.size} đã chọn`;
    const slots = pageCount <= 5 ? Array.from({ length: pageCount }, (_, index) => index + 1) : [...new Set([1, Math.max(2, currentPage - 1), currentPage, Math.min(pageCount - 1, currentPage + 1), pageCount])].sort((a, b) => a - b);
    let previous = 0;
    $('#order-pagination').innerHTML = `<ui-button class="btn gray pagination-arrow" data-page-step="-1" ${currentPage === 1 ? 'disabled' : ''} aria-label="Trang trước">‹</ui-button>${slots.map(number => { const gap = number - previous > 1 ? '<span class="pagination-ellipsis">…</span>' : ''; previous = number; return gap + `<ui-button class="btn gray pagination-number ${number === currentPage ? 'current' : ''}" data-order-page="${number}" ${number === currentPage ? 'aria-current="page"' : ''}>${number}</ui-button>`; }).join('')}<ui-button class="btn gray pagination-arrow" data-page-step="1" ${currentPage === pageCount ? 'disabled' : ''} aria-label="Trang sau">›</ui-button>`;
    const start = filtered.length ? (currentPage - 1) * pageSize + 1 : 0;
    $('#orders-page-summary').textContent = filtered.length ? `${start}–${Math.min(currentPage * pageSize, filtered.length)} / ${filtered.length} đơn` : '0 đơn';
  };

  const openEditor = order => {
    const overlay = document.createElement('div');
    overlay.className = 'admin-dialog-backdrop';
    const sourceOptions = [['website', 'Website'], ['tiktok', 'TikTok'], ['messenger', 'Messenger'], ['admin', 'Admin']];
    const statusOptions = [['pending', 'Chờ xác nhận'], ['confirmed', 'Đã xác nhận'], ['awaiting_pickup', 'Chờ lấy hàng'], ['shipping', 'Đang vận chuyển'], ['completed', 'Đã giao'], ['cancelled', 'Đã hủy']];
    const currentStatus = order.status || 'pending', statusIndex = statusOptions.findIndex(([value]) => value === currentStatus);
    if (order.status && statusIndex < 0) statusOptions.push([order.status, order.status]);
    const statusLabels = Object.fromEntries(statusOptions);
    const visibleStatusHistory = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
    if (!visibleStatusHistory.some(entry => entry.status === 'pending')) visibleStatusHistory.unshift({ status: 'pending', at: order.createdAt || null });
    if (!visibleStatusHistory.some(entry => entry.status === currentStatus)) visibleStatusHistory.push({ status: currentStatus, at: currentStatus === 'completed' ? order.deliveredAt || order.completedAt || null : null });
    const statusHistoryMarkup = visibleStatusHistory.map(entry => `<li><span>${escape(statusLabels[entry.status] || entry.status)}</span><time>${entry.at ? escape(formatAdminDate(entry.at)) : 'Chưa lưu thời điểm'}</time></li>`).join('');
    const canChooseStatus = value => value === currentStatus
      || (value === 'cancelled' && ['pending', 'confirmed', 'awaiting_pickup', 'shipping'].includes(currentStatus))
      || (statusIndex >= 0 && statusOptions[statusIndex + 1]?.[0] === value);
    if (order.source && !sourceOptions.some(([value]) => value === order.source)) sourceOptions.push([order.source, order.source]);
    const shipping = order.shippingDetails || {};
    overlay.innerHTML = `<section class="admin-dialog order-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="order-editor-title"><div class="order-editor-heading"><div><h2 id="order-editor-title">Chi tiết đơn ${escape(order.id)}</h2><p>Chỉnh thông tin rồi lưu thay đổi.</p></div><div class="order-editor-heading-actions"><ui-button type="button" class="btn gray" data-order-close>Hủy</ui-button><ui-button type="submit" form="order-editor-form" class="btn">Lưu đơn hàng</ui-button></div></div><form id="order-editor-form" class="order-editor-form"><div class="order-editor-section"><h3>Thông tin khách hàng</h3><div class="order-editor-grid"><label>Tên khách<ui-input name="name" value="${escape(order.buyer?.name || '')}" required></ui-input></label><label>Số điện thoại<ui-input name="phone" value="${escape(order.buyer?.phone || '')}" inputmode="tel"></ui-input></label><div class="order-editor-address-levels order-editor-wide"><label>Tỉnh / Thành phố<ui-input name="city" value="${escape(order.buyer?.city || '')}"></ui-input></label><label>Quận / Huyện<ui-input name="district" value="${escape(order.buyer?.district || '')}"></ui-input></label><label>Phường / Xã<ui-input name="ward" value="${escape(order.buyer?.ward || '')}"></ui-input></label></div><label class="order-editor-wide">Địa chỉ cụ thể<ui-input name="address" value="${escape(order.buyer?.address || '')}"></ui-input></label><label class="order-editor-wide">Ghi chú<ui-textarea name="note" rows="2">${escape(order.buyer?.note || '')}</ui-textarea></label></div></div><div class="order-editor-section"><h3>Sản phẩm</h3><div class="order-editor-items">${(order.items || []).map((item, index) => { const price = Number(item.unitPrice ?? item.price ?? 0); return `<div class="order-editor-item"><strong>${escape(productNameForItem(item))}</strong><ui-input type="hidden" data-item-index="${index}" data-item-product value="${escape(item.productId)}"></ui-input><label>Số lượng<ui-input type="number" min="1" step="1" data-item-index="${index}" data-item-quantity value="${Math.max(1, Number(item.quantity) || 1)}"></ui-input></label><label>Đơn giá<ui-input type="text" inputmode="numeric" data-item-index="${index}" data-item-price value="${new Intl.NumberFormat('vi-VN').format(price)}"></ui-input></label></div>`; }).join('') || '<p>Đơn chưa có sản phẩm.</p>'}</div></div><div class="order-editor-section"><h3>Thông tin đơn hàng</h3><div class="order-editor-grid"><label>Nguồn đơn hàng<ui-select name="source">${sourceOptions.map(([value, label]) => `<option value="${escape(value)}" ${String(order.source || 'website') === value ? 'selected' : ''}>${escape(label)}</option>`).join('')}</ui-select></label><label>Phương thức thanh toán<ui-select name="paymentMethod"><option value="cod" ${!order.paymentMethod || order.paymentMethod === 'cod' ? 'selected' : ''}>COD · Thanh toán khi nhận</option><option value="bank_transfer" ${order.paymentMethod === 'bank_transfer' ? 'selected' : ''}>CK · Chuyển khoản</option></ui-select></label><label>Mã vận đơn<ui-input name="trackingNumber" value="${escape(order.trackingNumber || '')}" placeholder="Mã vận đơn VCO/GHN"></ui-input></label><label>Phí ship shop chịu<ui-input name="shippingFee" type="text" inputmode="numeric" value="${new Intl.NumberFormat('vi-VN').format(Number(order.shippingFee) || 0)}"></ui-input></label><label class="order-editor-status-field order-editor-wide"><span>Trạng thái đơn hàng</span><ui-select name="status">${statusOptions.map(([value,label])=>`<option value="${escape(value)}" ${currentStatus===value?'selected':''} ${canChooseStatus(value)?'':'disabled'}>${escape(label)}</option>`).join('')}</ui-select><small class="order-status-flow"><span>Chờ xác nhận</span><b>›</b><span>Đã xác nhận</span><b>›</b><span>Chờ lấy hàng</span><b>›</b><span>Đang vận chuyển</span><b>›</b><span>Đã giao</span></small><div class="order-status-history"><strong>Thời gian từng trạng thái</strong><ol>${statusHistoryMarkup}</ol><small>Thời điểm mới được ghi khi lưu thay đổi trạng thái.</small></div></label></div><p class="order-editor-total">Tổng khách thanh toán <strong data-order-editor-total>${money(order.total)}</strong><small>Tiền hàng; không cộng phí ship shop chịu.</small></p></div><div class="order-editor-section"><h3>Thông tin giao hàng VCO Express</h3><div class="order-editor-grid"><label>Trọng lượng (gram)<ui-input name="weightGrams" type="number" min="1" step="1" value="${Number(shipping.weightGrams ?? 3000)}" required></ui-input></label><label>Dài (cm)<ui-input name="lengthCm" type="number" min="1" step="1" value="${Number(shipping.lengthCm ?? 18)}" required></ui-input></label><label>Rộng (cm)<ui-input name="widthCm" type="number" min="1" step="1" value="${Number(shipping.widthCm ?? 10)}" required></ui-input></label><label>Cao (cm)<ui-input name="heightCm" type="number" min="1" step="1" value="${Number(shipping.heightCm ?? 5)}" required></ui-input></label><label>Cấu hình giao hàng<ui-select name="deliveryConfig"><option value="1" ${Number(shipping.deliveryConfig ?? 1)===1?'selected':''}>Cho xem hàng nhưng không cho thử hàng</option><option value="2" ${Number(shipping.deliveryConfig)===2?'selected':''}>Cho thử hàng</option><option value="3" ${Number(shipping.deliveryConfig)===3?'selected':''}>Không cho xem hàng</option></ui-select></label><label>Cấu hình thu hộ<ui-select name="codConfig"><option value="0" ${Number(shipping.codConfig ?? 0)===0?'selected':''}>Thu hộ = Tiền hàng</option><option value="1" ${Number(shipping.codConfig)===1?'selected':''}>Thu hộ = Tiền hàng + Phí</option></ui-select></label><label class="order-editor-wide">Ghi chú giao hàng<ui-textarea name="deliveryNote" rows="2">${escape(shipping.deliveryNote ?? 'Hàng dễ vỡ, xin nhẹ tay')}</ui-textarea></label></div></div></form></section>`;
    document.body.append(overlay);
    overlay.querySelectorAll('#order-editor-form .order-editor-status-field select').forEach(enhanceSelect);
    requestAnimationFrame(() => overlay.classList.add('is-open'));
    const form = overlay.querySelector('#order-editor-form');
    const close = () => overlay.remove();
    overlay.querySelectorAll('[data-order-close]').forEach(button => button.addEventListener('click', close));
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    const formatMoneyInput = (input, emptyAsZero = false) => {
      const value = String(input.value), position = input.selectionStart ?? value.length;
      const digitsBefore = value.slice(0, position).replace(/\D/g, '').length;
      const digits = value.replace(/\D/g, '');
      const formatted = digits ? new Intl.NumberFormat('vi-VN').format(Number(digits)) : emptyAsZero ? '0' : '';
      input.value = formatted;
      if (document.activeElement === input && typeof input.setSelectionRange === 'function') {
        let cursor = 0, seen = 0;
        while (cursor < formatted.length && seen < digitsBefore) { if (/\d/.test(formatted[cursor])) seen++; cursor++; }
        input.setSelectionRange(cursor, cursor);
      }
    };
    const updateTotal = () => {
      const subtotal = [...form.querySelectorAll('[data-item-index][data-item-quantity]')].reduce((sum, quantityInput) => {
        const index = quantityInput.dataset.itemIndex;
        const priceInput = form.querySelector(`[data-item-index="${index}"][data-item-price]`);
        return sum + Math.max(1, Number(quantityInput.value) || 1) * (Number(String(priceInput.value).replace(/\D/g, '')) || 0);
      }, 0);
      form.querySelector('[data-order-editor-total]').textContent = money(subtotal);
      return subtotal;
    };
    form.querySelectorAll('[data-item-quantity]').forEach(input => input.addEventListener('input', updateTotal));
    form.querySelectorAll('[data-item-price]').forEach(input => input.addEventListener('input', () => { formatMoneyInput(input); updateTotal(); }));
    form.querySelector('input[name="shippingFee"]')?.addEventListener('input', event => formatMoneyInput(event.currentTarget));
    form.querySelectorAll('[data-item-price],input[name="shippingFee"]').forEach(input => input.addEventListener('blur', () => formatMoneyInput(input, true)));
    form.onsubmit = async event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const items = (order.items || []).map((item, index) => {
        const unitPrice = Number(String(form.querySelector(`[data-item-index="${index}"][data-item-price]`)?.value || '').replace(/\D/g, '')) || 0;
        const quantity = Math.max(1, Number(form.querySelector(`[data-item-index="${index}"][data-item-quantity]`)?.value) || 1);
        const stockQuantity = quantity * Math.max(1, Number(item.comboQuantity || 1));
        return { ...item, quantity, stockQuantity, unitPrice, wasSale: item.regularPrice == null ? Boolean(item.wasSale) : Number(item.regularPrice) > unitPrice };
      });
      const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
      const oldQuantities = new Map();
      const nextQuantities = new Map();
      for (const item of order.items || []) {
        const units = Number(item.stockQuantity || item.quantity || 0) * (item.stockQuantity ? 1 : Math.max(1, Number(item.comboQuantity || 1)));
        oldQuantities.set(String(item.productId), (oldQuantities.get(String(item.productId)) || 0) + units);
      }
      for (const item of items) {
        nextQuantities.set(String(item.productId), (nextQuantities.get(String(item.productId)) || 0) + Number(item.stockQuantity || item.quantity || 0));
      }
      const stockMoves = new Map();
      if (order.status !== 'cancelled') {
        for (const id of new Set([...oldQuantities.keys(), ...nextQuantities.keys()])) {
          const delta = (oldQuantities.get(id) || 0) - (nextQuantities.get(id) || 0);
          const product = products.find(entry => String(entry.id) === id);
          if (delta < 0 && Number(product?.stock ?? 10) < -delta) { await adminNotice(`Không đủ tồn kho cho ${product?.name || id}.`, 'Không thể lưu đơn'); return; }
          if (product && delta) stockMoves.set(id, delta);
        }
      }
      const now = new Date().toISOString();
      const statusHistory = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
      if (!statusHistory.some(entry => entry.status === 'pending')) statusHistory.unshift({ status: 'pending', at: order.createdAt || null });
      if (!statusHistory.some(entry => entry.status === currentStatus)) statusHistory.push({ status: currentStatus, at: currentStatus === 'completed' ? order.deliveredAt || order.completedAt || null : null });
      if (data.status !== currentStatus) statusHistory.push({ status: data.status, at: now });
      const wasCounted = order.salesCounted === true || order.status === 'completed';
      const isCounted = order.salesCounted === true || data.status === 'completed';
      const nextProducts = products.map(product => {
        const id = String(product.id);
        const stockDelta = stockMoves.get(id) || 0;
        const soldDelta = (isCounted ? nextQuantities.get(id) || 0 : 0) - (wasCounted ? oldQuantities.get(id) || 0 : 0);
        if (!stockDelta && !soldDelta) return product;
        const stockProduct = { ...product, stock: Math.max(0, Number(product.stock ?? 10) + stockDelta), sold: Math.max(0, Number(product.sold || 0) + soldDelta), updatedAt: now };
        if (Array.isArray(product.variants) && product.variants.length) {
          const oldVariantUnits = new Map();
          const nextVariantUnits = new Map();
          for (const item of order.items || []) {
            if (String(item.productId) !== id) continue;
            const units = Number(item.stockQuantity || item.quantity || 0) * (item.stockQuantity ? 1 : Math.max(1, Number(item.comboQuantity || 1)));
            const key = String(item.variantId || '');
            oldVariantUnits.set(key, (oldVariantUnits.get(key) || 0) + units);
          }
          for (const item of items) {
            if (String(item.productId) !== id) continue;
            const key = String(item.variantId || '');
            nextVariantUnits.set(key, (nextVariantUnits.get(key) || 0) + Number(item.stockQuantity || item.quantity || 0));
          }
          stockProduct.variants = product.variants.map(variant => {
            const key = String(variant.id || variant.name);
            const delta = (oldVariantUnits.get(key) || 0) - (nextVariantUnits.get(key) || 0);
            return delta ? { ...variant, stock: Math.max(0, Number(variant.stock || 0) + delta) } : variant;
          });
          stockProduct.stock = stockProduct.variants.reduce((sum, variant) => sum + Number(variant.stock || 0), 0);
        }
        return stockProduct;
      });
      const deliveredAt = data.status === 'completed' ? (order.status === 'completed' ? order.deliveredAt || order.updatedAt || now : now) : order.deliveredAt || null;
      const nextOrder = { ...order, buyer: { ...order.buyer, name: data.name.trim(), phone: data.phone.trim(), city: data.city.trim(), district: data.district.trim(), ward: data.ward.trim(), address: data.address.trim(), note: data.note.trim() }, source: data.source, paymentMethod: data.paymentMethod, trackingNumber: data.trackingNumber.trim(), status: data.status, salesCounted: isCounted, statusHistory, ...(deliveredAt ? { deliveredAt } : {}), shippingFee: Number(String(data.shippingFee || '').replace(/\D/g, '')) || 0, shippingDetails: { ...(order.shippingDetails || {}), weightGrams: Math.max(1, Number(data.weightGrams) || 3000), lengthCm: Math.max(1, Number(data.lengthCm) || 18), widthCm: Math.max(1, Number(data.widthCm) || 10), heightCm: Math.max(1, Number(data.heightCm) || 5), deliveryConfig: [1, 2, 3].includes(Number(data.deliveryConfig)) ? Number(data.deliveryConfig) : 1, codConfig: Number(data.codConfig) === 1 ? 1 : 0, deliveryNote: String(data.deliveryNote || 'Hàng dễ vỡ, xin nhẹ tay').trim() }, items, subtotal, total: subtotal, updatedAt: now };
      products = nextProducts;
      orders = orders.map(entry => String(entry.id) === String(order.id) ? nextOrder : entry);
      set('products', products);
      set('orders', orders);
      try { await flushCloudWrites(); close(); draw(); await adminNotice(`Đơn ${order.id} đã được cập nhật.`); }
      catch (error) { await adminNotice(`Chưa lưu được đơn: ${error.message || 'lỗi kết nối'}`, 'Lưu chưa thành công'); }
    };
  };

  $('#orders-export').onclick = async () => {
    const selected = orders.filter(order => selectedOrderIds.has(String(order.id)));
    const search = $('#order-search').value.trim(), status = $('#order-filter').value;
    const matching = orders.filter(order => {
      const productText = (order.items || []).map(productNameForItem).join(' ');
      const haystack = [order.id, order.buyer?.name, order.buyer?.phone, productText].join(' ');
      return fuzzyMatch(search, [haystack, order.trackingNumber].join(' ')) && (!status || order.status === status);
    });
    const scope = selected.length ? selected : matching;
    const exportable = scope.filter(order => order.status === 'confirmed' && !order.trackingNumber);
    if (!exportable.length) {
      await adminNotice(selected.length ? 'Các đơn đã chọn không ở trạng thái đã xác nhận hoặc đã có mã vận đơn.' : 'Không có đơn đã xác nhận phù hợp với bộ lọc hiện tại.', 'Không có đơn để xuất');
      return;
    }
    const invalid = exportable.filter(order => !order.buyer?.name?.trim() || !order.buyer?.phone?.trim() || ![order.buyer?.address, order.buyer?.ward, order.buyer?.city].some(value => String(value || '').trim()) || !(order.items || []).length);
    if (invalid.length) {
      await adminNotice(`${invalid.length} đơn thiếu tên, số điện thoại, địa chỉ hoặc sản phẩm. Hãy sửa đơn trước khi xuất VCO.`, 'Thông tin đơn chưa đủ');
      return;
    }
    exportVcoOrders(exportable);
    const skippedCount = scope.length - exportable.length;
    await adminNotice(`Đã xuất ${exportable.length} đơn theo mẫu VCO Express.${skippedCount ? ` Bỏ qua ${skippedCount} đơn không ở trạng thái đã xác nhận hoặc đã có mã vận đơn.` : ''}`);
  };
  $('#order-search').oninput = () => { currentPage = 1; draw(); };
  $('#order-filter').onchange = () => { currentPage = 1; draw(); };
  $('#orders-page-size').onchange = () => { pageSize = Number($('#orders-page-size').value); currentPage = 1; draw(); };
  $('#orders-clear-filters').onclick = () => { $('#order-search').value = ''; $('#order-filter').value = ''; $('#orders-page-size').value = '10'; pageSize = 10; currentPage = 1; view.querySelectorAll('#order-filter,#orders-page-size').forEach(select => { const wrapper = select.closest('.admin-select'); if (wrapper) { wrapper.querySelector('.admin-select-trigger span').textContent = select.options[select.selectedIndex]?.textContent || ''; wrapper.querySelectorAll('.admin-select-option').forEach((option, index) => option.setAttribute('aria-selected', String(index === select.selectedIndex))); } }); draw(); };
  view.onchange = event => {
    if (event.target.id === 'orders-select-page') {
      view.querySelectorAll('[data-order-select]').forEach(input => {
        if (event.target.checked) selectedOrderIds.add(input.dataset.orderSelect);
        else selectedOrderIds.delete(input.dataset.orderSelect);
      });
      draw();
      return;
    }
    if (event.target.matches('[data-order-select]')) {
      if (event.target.checked) selectedOrderIds.add(event.target.dataset.orderSelect);
      else selectedOrderIds.delete(event.target.dataset.orderSelect);
      draw();
    }
  };
  view.onclick = event => {
    const editButton = event.target.closest('[data-edit-order]');
    if (editButton) { const order = orders.find(item => String(item.id) === editButton.dataset.editOrder); if (order) openEditor(order); return; }
    const step = event.target.closest('[data-page-step],[data-order-page]');
    if (step) { const pageButton = event.target.closest('[data-order-page]'); currentPage = pageButton ? Number(pageButton.dataset.orderPage) : currentPage + Number(step.dataset.pageStep); draw(); }
  };
  draw();
  registerLiveRenderer('orders', () => { orders = get('orders', []); draw(); });
  registerLiveRenderer('products', () => { products = get('products', []); draw(); });
}
