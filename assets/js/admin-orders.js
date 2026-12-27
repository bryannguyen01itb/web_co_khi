export function renderAdminOrders({ view, orders: initialOrders, products: initialProducts, get, set, flushCloudWrites, adminNotice, adminPrompt, formatAdminDate, refreshPendingOrderBadge, registerLiveRenderer, fuzzyMatch }) {
  let orders = initialOrders;
  let products = initialProducts;
  let currentPage = 1;
  let pageSize = 10;
  const selectedOrderIds = new Set();
  const money = value => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)}₫`;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const sourceName = source => ({ website: 'Web', tiktok: 'TikTok', messenger: 'Messenger', admin: 'Admin' }[source] || source || 'Web');
  const productNameForItem = item => item.productName || item.name || item.product?.name || item.title || 'Tên sản phẩm chưa được lưu trong đơn';

  view.innerHTML = `<div class="admin-orders-toolbar synced-list-toolbar"><input id="order-search" type="search" placeholder="Tìm mã đơn, tên hoặc số điện thoại"><select id="order-filter"><option value="">Mọi trạng thái</option><option value="pending">Chờ xác nhận</option><option value="confirmed">Đã xác nhận</option><option value="shipping">Đang giao</option><option value="completed">Hoàn tất</option><option value="cancelled">Đã hủy</option></select><span id="order-count"></span><span id="selected-order-count">0 đã chọn</span><select id="orders-page-size" aria-label="Số đơn mỗi trang"><option value="10">10 / trang</option><option value="20">20 / trang</option><option value="50">50 / trang</option></select><button type="button" class="btn gray" id="orders-clear-filters">Xóa tất cả lọc</button><button type="button" class="btn orders-export-button" id="orders-export"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5h9l5 5v12H5z"/><path d="M14 3.5v5h5M8 12l6 6m0-6-6 6"/></svg><span>Xuất Excel</span></button></div><div id="admin-order-list" class="admin-order-list"></div><div class="products-table-footer"><span id="orders-page-summary"></span><div id="order-pagination" class="inline-pagination products-pagination"></div></div>`;
  const $ = selector => view.querySelector(selector);

  const draw = () => {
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
    const statusName = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', shipping: 'Đang giao', completed: 'Hoàn tất', cancelled: 'Đã hủy' };
    $('#admin-order-list').innerHTML = `<div class="admin-table-wrap ${filtered.length ? '' : 'is-empty'} orders-table-wrap"><table class="admin-data-table orders-table basic-orders-table ${filtered.length ? '' : 'is-empty'}"><thead><tr><th><input type="checkbox" id="orders-select-page" aria-label="Chọn đơn trên trang"></th><th>Mã đơn</th><th>Mã vận đơn</th><th>Thời gian đặt</th><th>Tên khách</th><th>SĐT</th><th>Địa chỉ</th><th>Sản phẩm</th><th>Tổng tiền</th><th>Nguồn</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${visibleOrders.map(order => `<tr><td><input type="checkbox" data-order-select="${escape(order.id)}" ${selectedOrderIds.has(String(order.id)) ? 'checked' : ''} aria-label="Chọn đơn ${escape(order.id)}"></td><td><strong>${escape(order.id)}</strong></td><td>${escape(order.trackingNumber || '—')}</td><td>${formatAdminDate(order.createdAt)}</td><td><strong>${escape(order.buyer?.name || 'Khách mua')}</strong></td><td><a href="tel:${escape(order.buyer?.phone || '')}">${escape(order.buyer?.phone || '—')}</a></td><td>${escape([order.buyer?.address, order.buyer?.ward, order.buyer?.city].filter(Boolean).join(', '))}</td><td><div class="admin-table-items">${(order.items || []).map(item => { const product = products.find(entry => String(entry.id) === String(item.productId)); return `<span>${escape(productNameForItem(item))} × ${Number(item.quantity) || 0}</span>`; }).join('')}</div></td><td><strong>${money(order.total)}</strong></td><td>${escape(sourceName(order.source))}</td><td><span class="order-status-text status-${escape(order.status || 'pending')}">${escape(statusName[order.status] || order.status || 'Chờ xác nhận')}</span></td><td><button type="button" class="btn gray order-edit-button" data-edit-order="${escape(order.id)}">Sửa</button></td></tr>`).join('') || '<tr class="table-empty-row"><td colspan="12">Không tìm thấy đơn phù hợp.</td></tr>'}</tbody></table></div>`;
    const selectPage = $('#orders-select-page');
    if (selectPage) selectPage.checked = visibleOrders.length > 0 && visibleOrders.every(order => selectedOrderIds.has(String(order.id)));
    $('#selected-order-count').textContent = `${selectedOrderIds.size} đã chọn`;
    const slots = pageCount <= 5 ? Array.from({ length: pageCount }, (_, index) => index + 1) : [...new Set([1, Math.max(2, currentPage - 1), currentPage, Math.min(pageCount - 1, currentPage + 1), pageCount])].sort((a, b) => a - b);
    let previous = 0;
    $('#order-pagination').innerHTML = `<button class="btn gray pagination-arrow" data-page-step="-1" ${currentPage === 1 ? 'disabled' : ''} aria-label="Trang trước">‹</button>${slots.map(number => { const gap = number - previous > 1 ? '<span class="pagination-ellipsis">…</span>' : ''; previous = number; return gap + `<button class="btn gray pagination-number ${number === currentPage ? 'current' : ''}" data-order-page="${number}" ${number === currentPage ? 'aria-current="page"' : ''}>${number}</button>`; }).join('')}<button class="btn gray pagination-arrow" data-page-step="1" ${currentPage === pageCount ? 'disabled' : ''} aria-label="Trang sau">›</button>`;
    const start = filtered.length ? (currentPage - 1) * pageSize + 1 : 0;
    $('#orders-page-summary').textContent = filtered.length ? `${start}–${Math.min(currentPage * pageSize, filtered.length)} / ${filtered.length} đơn` : '0 đơn';
  };

  const openEditor = order => {
    const overlay = document.createElement('div');
    overlay.className = 'admin-dialog-backdrop';
    const sourceOptions = [['website', 'Website'], ['tiktok', 'TikTok'], ['messenger', 'Messenger'], ['admin', 'Admin']];
    const statusOptions = [['pending', 'Chờ xác nhận'], ['confirmed', 'Đã xác nhận'], ['shipping', 'Đang giao'], ['completed', 'Hoàn tất'], ['cancelled', 'Đã hủy']];
    if (order.status && !statusOptions.some(([value]) => value === order.status)) statusOptions.push([order.status, order.status]);
    if (order.source && !sourceOptions.some(([value]) => value === order.source)) sourceOptions.push([order.source, order.source]);
    overlay.innerHTML = `<section class="admin-dialog order-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="order-editor-title"><div class="order-editor-heading"><div><h2 id="order-editor-title">Chi tiết đơn ${escape(order.id)}</h2><p>Chỉnh thông tin rồi lưu thay đổi.</p></div><div class="order-editor-heading-actions"><button type="button" class="btn gray" data-order-close>Hủy</button><button type="submit" form="order-editor-form" class="btn">Lưu đơn hàng</button></div></div><form id="order-editor-form" class="order-editor-form"><div class="order-editor-section"><h3>Thông tin khách hàng</h3><div class="order-editor-grid"><label>Tên khách<input name="name" value="${escape(order.buyer?.name || '')}" required></label><label>Số điện thoại<input name="phone" value="${escape(order.buyer?.phone || '')}" inputmode="tel"></label><label>Tỉnh / Thành phố<input name="city" value="${escape(order.buyer?.city || '')}"></label><label>Phường / Xã<input name="ward" value="${escape(order.buyer?.ward || '')}"></label><label class="order-editor-wide">Địa chỉ cụ thể<input name="address" value="${escape(order.buyer?.address || '')}"></label><label class="order-editor-wide">Ghi chú<textarea name="note" rows="2">${escape(order.buyer?.note || '')}</textarea></label></div></div><div class="order-editor-section"><h3>Sản phẩm</h3><div class="order-editor-items">${(order.items || []).map((item, index) => { const price = Number(item.unitPrice ?? item.price ?? 0); return `<div class="order-editor-item"><strong>${escape(productNameForItem(item))}</strong><input type="hidden" data-item-index="${index}" data-item-product value="${escape(item.productId)}"><label>Số lượng<input type="number" min="1" step="1" data-item-index="${index}" data-item-quantity value="${Math.max(1, Number(item.quantity) || 1)}"></label><label>Đơn giá<input type="text" inputmode="numeric" data-item-index="${index}" data-item-price value="${new Intl.NumberFormat('vi-VN').format(price)}"></label></div>`; }).join('') || '<p>Đơn chưa có sản phẩm.</p>'}</div></div><div class="order-editor-section"><h3>Thông tin đơn hàng</h3><div class="order-editor-grid"><label>Nguồn đơn hàng<select name="source">${sourceOptions.map(([value, label]) => `<option value="${escape(value)}" ${String(order.source || 'website') === value ? 'selected' : ''}>${escape(label)}</option>`).join('')}</select></label><label>Phương thức thanh toán<select name="paymentMethod"><option value="cod" ${!order.paymentMethod || order.paymentMethod === 'cod' ? 'selected' : ''}>COD · Thanh toán khi nhận</option><option value="bank_transfer" ${order.paymentMethod === 'bank_transfer' ? 'selected' : ''}>CK · Chuyển khoản</option></select></label><label>Mã vận đơn<input name="trackingNumber" value="${escape(order.trackingNumber || '')}" placeholder="Mã vận đơn VCO/GHN"></label><label>Phí ship shop chịu<input name="shippingFee" type="text" inputmode="numeric" value="${new Intl.NumberFormat('vi-VN').format(Number(order.shippingFee) || 0)}"></label><label>Trạng thái đơn hàng<select name="status">${statusOptions.map(([value,label])=>`<option value="${escape(value)}" ${String(order.status||'pending')===value?'selected':''}>${escape(label)}</option>`).join('')}</select></label></div><p class="order-editor-total">Tổng khách thanh toán <strong data-order-editor-total>${money(order.total)}</strong><small>Tiền hàng; không cộng phí ship shop chịu.</small></p></div></form></section>`;
    document.body.append(overlay);
    requestAnimationFrame(() => overlay.classList.add('is-open'));
    const form = overlay.querySelector('#order-editor-form');
    const close = () => overlay.remove();
    overlay.querySelectorAll('[data-order-close]').forEach(button => button.addEventListener('click', close));
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    const formatMoneyInput = input => { const digits = String(input.value).replace(/\D/g, ''); input.value = digits ? new Intl.NumberFormat('vi-VN').format(Number(digits)) : '0'; };
    const updateTotal = () => {
      const subtotal = [...form.querySelectorAll('[data-item-index][data-item-quantity]')].reduce((sum, quantityInput) => {
        const index = quantityInput.dataset.itemIndex;
        const priceInput = form.querySelector(`[data-item-index="${index}"][data-item-price]`);
        return sum + Math.max(1, Number(quantityInput.value) || 1) * (Number(String(priceInput.value).replace(/\D/g, '')) || 0);
      }, 0);
      form.querySelector('[data-order-editor-total]').textContent = money(subtotal);
      return subtotal;
    };
    form.querySelectorAll('[data-item-quantity],[data-item-price]').forEach(input => input.addEventListener('input', updateTotal));
    form.querySelectorAll('[data-item-price],input[name="shippingFee"]').forEach(input => input.addEventListener('blur', () => formatMoneyInput(input)));
    form.onsubmit = async event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const items = (order.items || []).map((item, index) => {
        const unitPrice = Number(String(form.querySelector(`[data-item-index="${index}"][data-item-price]`)?.value || '').replace(/\D/g, '')) || 0;
        return { ...item, quantity: Math.max(1, Number(form.querySelector(`[data-item-index="${index}"][data-item-quantity]`)?.value) || 1), unitPrice, wasSale: item.regularPrice == null ? Boolean(item.wasSale) : Number(item.regularPrice) > unitPrice };
      });
      const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
      const oldQuantities = new Map();
      const nextQuantities = new Map();
      for (const item of order.items || []) oldQuantities.set(String(item.productId), (oldQuantities.get(String(item.productId)) || 0) + Number(item.quantity || 0));
      for (const item of items) nextQuantities.set(String(item.productId), (nextQuantities.get(String(item.productId)) || 0) + item.quantity);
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
      const wasCounted = order.salesCounted === true || order.status === 'completed';
      const isCounted = order.salesCounted === true || order.status === 'completed';
      const nextProducts = products.map(product => {
        const id = String(product.id);
        const stockDelta = stockMoves.get(id) || 0;
        const soldDelta = (isCounted ? nextQuantities.get(id) || 0 : 0) - (wasCounted ? oldQuantities.get(id) || 0 : 0);
        if (!stockDelta && !soldDelta) return product;
        return { ...product, stock: Math.max(0, Number(product.stock ?? 10) + stockDelta), sold: Math.max(0, Number(product.sold || 0) + soldDelta), updatedAt: now };
      });
      const nextOrder = { ...order, buyer: { ...order.buyer, name: data.name.trim(), phone: data.phone.trim(), city: data.city.trim(), ward: data.ward.trim(), address: data.address.trim(), note: data.note.trim() }, source: data.source, paymentMethod: data.paymentMethod, trackingNumber: data.trackingNumber.trim(), status: data.status, shippingFee: Number(String(data.shippingFee || '').replace(/\D/g, '')) || 0, items, subtotal, total: subtotal, updatedAt: now };
      products = nextProducts;
      orders = orders.map(entry => String(entry.id) === String(order.id) ? nextOrder : entry);
      set('products', products);
      set('orders', orders);
      try { await flushCloudWrites(); close(); draw(); await adminNotice(`Đơn ${order.id} đã được cập nhật.`); }
      catch (error) { await adminNotice(`Chưa lưu được đơn: ${error.message || 'lỗi kết nối'}`, 'Lưu chưa thành công'); }
    };
  };

  $('#orders-export').onclick = () => adminNotice('Tính năng xuất Excel đang được phát triển.', 'Đang phát triển');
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
