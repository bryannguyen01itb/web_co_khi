export function renderAdminCreateOrder({
  view,
  products,
  get,
  set,
  flushCloudWrites,
  createOrderLookupKey,
  adminNotice,
  adminPrompt,
  enhanceSelect,
  fuzzyMatch,
  escape
}) {
  const availableProducts = products.filter(product => product.status === 'published');
  const money = value => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)}₫`;
  const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const variantKey = variant => String(variant?.id || variant?.name || '');
  const findProduct = id => availableProducts.find(product => String(product.id) === String(id));
  const findVariant = (product, id) => (Array.isArray(product?.variants) ? product.variants : [])
    .find(variant => variantKey(variant) === String(id)) || null;
  const applicableCombos = (product, variantId = '') => {
    const variant = findVariant(product, variantId);
    const selectedId = variantKey(variant) || String(variantId || '');
    const selectedName = String(variant?.name || '');
    return (Array.isArray(product?.quantityPricing) ? product.quantityPricing : [])
      .filter(combo => {
        if (Number(combo.quantity) < 2 || !(Number(combo.totalPrice) > 0)) return false;
        if (!combo.variantId) return true;
        return selectedId && (
          String(combo.variantId) === selectedId ||
          (selectedName && String(combo.variantName || '') === selectedName)
        );
      })
      .sort((a, b) => Number(Boolean(b.variantId)) - Number(Boolean(a.variantId)));
  };
  const findCombo = (product, item) => applicableCombos(product, item.variantId)
    .find(combo => String(combo.id || combo.name) === String(item.comboId || '')) || null;
  const regularPrice = (product, variant) => number(variant?.price || product?.price);
  const unitPrice = (product, variant) => {
    const basePrice = regularPrice(product, variant);
    const salePrice = number(product?.salePrice);
    const saleActive = !variant && !product?.comboOnly && product?.saleEnabled &&
      salePrice > 0 && salePrice < basePrice;
    return saleActive ? salePrice : basePrice;
  };
  const lineDetails = (product, item) => {
    const variant = findVariant(product, item.variantId);
    const combo = findCombo(product, item);
    const hasVariants = Array.isArray(product?.variants) && product.variants.length > 0;
    const price = combo
      ? number(combo.totalPrice)
      : product?.comboOnly || (hasVariants && !variant)
        ? 0
        : unitPrice(product, variant);
    return {
      variant,
      combo,
      price,
      regularPrice: combo ? price : regularPrice(product, variant),
      costPrice: number(variant?.costPrice || product?.costPrice),
      unitsPerPack: combo ? Math.max(1, number(combo.quantity)) : 1
    };
  };

  let orderItems = [{ productId: '', quantity: 1, variantId: '', comboId: '' }];
  view.innerHTML = `<form id="manual-order-form" class="manual-order-layout">
    <section class="panel manual-order-customer">
      <h2>Thông tin người mua</h2>
      <div class="field"><label>Họ và tên</label><ui-input name="name" required></ui-input></div>
      <div class="field"><label>Số điện thoại</label><ui-input name="phone" required inputmode="tel"></ui-input></div>
      <h3>Địa chỉ nhận hàng</h3>
      <div class="field manual-order-address-mode"><span class="manual-order-address-mode-title">Loại địa chỉ</span><label class="manual-order-address-toggle"><ui-input type="checkbox" name="addressType" value="old"></ui-input><span class="manual-order-address-switch" aria-hidden="true"></span><span>Địa chỉ cũ</span></label><small class="manual-order-address-help">Địa chỉ mới dùng đơn vị hành chính hiện hành.</small></div>
      <div class="field"><label>Tỉnh / Thành phố</label><ui-input name="city" required autocomplete="address-level1"></ui-input></div>
      <div class="field manual-order-district-field" data-manual-district-field hidden><label>Quận / Huyện (địa chỉ cũ)</label><ui-input name="district" autocomplete="address-level2" disabled></ui-input></div>
      <div class="field"><label>Phường / Xã</label><ui-input name="ward" required autocomplete="address-level2"></ui-input></div>
      <div class="field manual-order-address-detail"><label>Địa chỉ cụ thể</label><ui-input name="address" required autocomplete="street-address"></ui-input></div>
      <div class="field"><label>Nguồn đơn hàng</label><ui-select name="source" required><option value="">Chọn nguồn đơn hàng</option><option value="website">Website</option><option value="tiktok">TikTok</option><option value="messenger">Messenger</option></ui-select></div>
      <div class="field"><label>Phương thức thanh toán</label><ui-select name="paymentMethod"><option value="cod" selected>COD · Thanh toán khi nhận</option><option value="bank_transfer">CK · Chuyển khoản</option></ui-select></div>
      <div class="field manual-order-note"><label>Ghi chú</label><ui-textarea name="note"></ui-textarea></div>
    </section>
    <section class="panel manual-order-products">
      <h2>Sản phẩm</h2>
      <div id="manual-order-items"></div>
      <ui-button type="button" class="btn gray" id="manual-add-item">+ Thêm sản phẩm</ui-button>
      <hr>
      <p>Tiền hàng <strong id="manual-subtotal">0₫</strong></p>
      <p>Phí giao hàng shop chịu <strong id="manual-shipping-fee">0₫</strong></p>
      <p class="manual-order-total">Tổng cộng <strong id="manual-total">0₫</strong></p>
      <p>Phương thức thanh toán <strong>COD</strong></p>
      <ui-button type="submit" class="btn" id="manual-order-submit">Tạo đơn hàng</ui-button>
    </section>
  </form>`;

  const form = view.querySelector('#manual-order-form');
  const lines = view.querySelector('#manual-order-items');
  const addressType = form.elements.addressType;
  const districtField = form.querySelector('[data-manual-district-field]');
  const districtInput = form.elements.district;
  const addressHelp = form.querySelector('.manual-order-address-help');
  const updateAddressMode = () => {
    const isOld = addressType.checked;
    form.querySelector('.manual-order-customer').classList.toggle('is-legacy-address', isOld);
    districtField.hidden = !isOld;
    districtInput.disabled = !isOld;
    districtInput.required = isOld;
    addressHelp.textContent = isOld
      ? 'Địa chỉ cũ gồm tỉnh/thành phố, quận/huyện, phường/xã và địa chỉ cụ thể.'
      : 'Địa chỉ mới dùng đơn vị hành chính hiện hành.';
  };
  addressType.addEventListener('change', updateAddressMode);
  updateAddressMode();

  const syncItems = () => {
    orderItems = orderItems.map((item, index) => ({
      ...item,
      productId: lines.querySelector(`[data-manual-product="${index}"]`)?.value || '',
      variantId: lines.querySelector(`[data-manual-variant="${index}"]`)?.value || '',
      comboId: lines.querySelector(`[data-manual-combo="${index}"]`)?.value || '',
      quantity: Math.max(1, number(lines.querySelector(`[data-manual-quantity="${index}"]`)?.value) || 1)
    }));
  };

  const drawItems = () => {
    lines.innerHTML = orderItems.map((item, index) => {
      const product = findProduct(item.productId);
      const variants = Array.isArray(product?.variants) ? product.variants : [];
      const hasVariants = variants.length > 0;
      const selectedVariant = findVariant(product, item.variantId);
      const combos = product
        ? applicableCombos(product, selectedVariant ? variantKey(selectedVariant) : '')
        : [];
      const hasConfiguredCombos = (Array.isArray(product?.quantityPricing) ? product.quantityPricing : [])
        .some(combo => Number(combo.quantity) >= 2 && Number(combo.totalPrice) > 0);
      const selectedCombo = combos.find(combo => String(combo.id || combo.name) === String(item.comboId || ''));
      const details = product ? lineDetails(product, item) : null;
      const price = details?.price || 0;
      const units = Math.max(1, number(item.quantity) || 1) * (details?.unitsPerPack || 1);
      const unitLabel = selectedCombo
        ? `${Math.max(1, number(item.quantity) || 1)} combo × ${details.unitsPerPack} SP = ${units} SP`
        : `${Math.max(1, number(item.quantity) || 1)} SP`;
      const comboField = hasVariants && !selectedVariant && (product.comboOnly || hasConfiguredCombos)
        ? '<small class="manual-order-combo-hint">Chọn biến thể trước để xem combo áp dụng.</small>'
        : combos.length || product?.comboOnly ? `<label>${product.comboOnly ? 'Chọn combo (bắt buộc)' : 'Giá bán' }<select data-manual-combo="${index}">
          ${product.comboOnly
            ? '<option value="">Chọn combo</option>'
            : `<option value="">Bán lẻ · ${money(selectedVariant || !hasVariants ? unitPrice(product, selectedVariant) : 0)} / SP</option>`}
          ${combos.map(combo => `<option value="${escape(combo.id || combo.name)}" ${String(combo.id || combo.name) === String(item.comboId || '') ? 'selected' : ''}>${escape(combo.name || `Combo ${combo.quantity}`)} · ${number(combo.quantity)} SP · ${money(combo.totalPrice)}</option>`).join('')}
        </select></label>` : '';
      const options = product && (hasVariants || comboField) ? `<div class="manual-order-item-options">
        ${hasVariants ? `<label>Biến thể<select data-manual-variant="${index}"><option value="">Chọn biến thể</option>${variants.map(variant => `<option value="${escape(variantKey(variant))}" ${variantKey(variant) === String(item.variantId || '') ? 'selected' : ''}>${escape(variant.name || variant.label || 'Loại chưa đặt tên')} · ${money(number(variant.price || product.price))}</option>`).join('')}</select></label>` : ''}
        ${comboField}
      </div>` : '';
      const quantityLabel = selectedCombo ? 'Số combo' : 'Số lượng';
      const summary = product
        ? details?.price > 0
          ? `${money(price)} / ${selectedCombo ? 'combo' : 'SP'} · Tạm tính ${money(price * Math.max(1, number(item.quantity) || 1))} · ${unitLabel}`
          : hasVariants && !selectedVariant
              ? 'Chọn biến thể để xem giá.'
              : product.comboOnly && !combos.length
                ? 'Sản phẩm chỉ bán theo combo nhưng chưa có combo áp dụng.'
              : 'Chọn combo để xem giá.'
        : 'Chọn sản phẩm để xem biến thể, combo và giá.';

      return `<div class="manual-order-item">
        <label class="manual-order-item-product">Sản phẩm<div class="manual-product-picker"><ui-input type="search" autocomplete="off" placeholder="Chọn hoặc tìm sản phẩm" value="${escape(product?.name || '')}" data-manual-product-search="${index}"></ui-input><ui-input type="hidden" data-manual-product="${index}" value="${escape(item.productId || '')}"></ui-input><div class="manual-product-options" data-manual-product-options="${index}" hidden>${availableProducts.map(option => `<ui-button type="button" data-manual-choose="${index}" data-product-id="${escape(option.id)}" data-product-search="${escape([option.name, option.brand].filter(Boolean).join(' '))}"><strong>${escape(option.name)}</strong><small>${option.comboOnly ? 'Bán theo combo' : `${money(unitPrice(option, null))} / SP`} · Còn ${number(option.stock ?? 10)}</small></ui-button>`).join('') || '<p>Chưa có sản phẩm đang bán.</p>'}</div></div></label>
        ${options}
        <div class="manual-order-item-controls"><label><span data-manual-quantity-label="${index}">${quantityLabel}</span><ui-input type="number" min="1" step="1" value="${Math.max(1, number(item.quantity) || 1)}" data-manual-quantity="${index}"></ui-input></label><ui-button type="button" class="btn red" data-manual-remove="${index}" aria-label="Xóa sản phẩm">Xóa</ui-button></div>
        <small class="manual-order-item-summary">${summary}</small>
      </div>`;
    }).join('');

    lines.querySelectorAll('select[data-manual-variant],select[data-manual-combo]').forEach(enhanceSelect);
  };

  const updateTotal = () => {
    syncItems();
    const subtotal = orderItems.reduce((sum, item) => {
      const product = findProduct(item.productId);
      if (!product) return sum;
      return sum + lineDetails(product, item).price * item.quantity;
    }, 0);
    view.querySelector('#manual-subtotal').textContent = money(subtotal);
    view.querySelector('#manual-shipping-fee').textContent = money(0);
    view.querySelector('#manual-total').textContent = money(subtotal);
    lines.querySelectorAll('.manual-order-item-summary').forEach((summary, index) => {
      const item = orderItems[index];
      const product = findProduct(item?.productId);
      const quantityLabel = lines.querySelector(`[data-manual-quantity-label="${index}"]`);
      if (!product) {
        summary.textContent = 'Chọn sản phẩm để xem biến thể, combo và giá.';
        if (quantityLabel) quantityLabel.textContent = 'Số lượng';
        return;
      }
      const details = lineDetails(product, item);
      const quantity = Math.max(1, number(item.quantity) || 1);
      const units = quantity * details.unitsPerPack;
      const comboLabel = details.combo ? `${quantity} combo × ${details.unitsPerPack} SP = ${units} SP` : `${units} SP`;
      if (quantityLabel) quantityLabel.textContent = details.combo ? 'Số combo' : 'Số lượng';
      summary.textContent = details.price > 0
        ? `${money(details.price)} / ${details.combo ? 'combo' : 'SP'} · Tạm tính ${money(details.price * quantity)} · ${comboLabel}`
        : Array.isArray(product.variants) && product.variants.length && !details.variant
            ? 'Chọn biến thể để xem giá.'
            : product.comboOnly && !applicableCombos(product, item.variantId).length
              ? 'Sản phẩm chỉ bán theo combo nhưng chưa có combo áp dụng.'
            : 'Chọn combo để xem giá.';
    });
  };

  const redrawWithTotals = () => {
    drawItems();
    updateTotal();
  };

  drawItems();
  updateTotal();

  form.addEventListener('change', event => {
    if (event.target.matches('[data-manual-variant]')) {
      syncItems();
      const item = orderItems[Number(event.target.dataset.manualVariant)];
      const product = findProduct(item?.productId);
      if (item && product && !applicableCombos(product, item.variantId).some(combo => String(combo.id || combo.name) === String(item.comboId || ''))) {
        item.comboId = '';
      }
      redrawWithTotals();
      return;
    }
    if (event.target.matches('[data-manual-combo],[data-manual-quantity]')) updateTotal();
  });

  view.oninput = event => {
    const input = event.target.closest('[data-manual-product-search]');
    if (!input) return;
    const index = Number(input.dataset.manualProductSearch);
    const menu = lines.querySelector(`[data-manual-product-options="${index}"]`);
    const hidden = lines.querySelector(`[data-manual-product="${index}"]`);
    hidden.value = '';
    menu.hidden = false;
    menu.querySelectorAll('[data-manual-choose]').forEach(option => {
      option.hidden = !fuzzyMatch(input.value, option.dataset.productSearch);
    });
    updateTotal();
  };

  view.onfocusin = event => {
    const input = event.target.closest('[data-manual-product-search]');
    if (!input) return;
    const menu = lines.querySelector(`[data-manual-product-options="${input.dataset.manualProductSearch}"]`);
    menu.hidden = false;
    menu.querySelectorAll('[data-manual-choose]').forEach(option => { option.hidden = false; });
  };

  document.addEventListener('click', event => {
    if (!lines.contains(event.target)) lines.querySelectorAll('[data-manual-product-options]').forEach(menu => { menu.hidden = true; });
  });

  view.onclick = async event => {
    const choice = event.target.closest('[data-manual-choose]');
    if (choice) {
      const index = Number(choice.dataset.manualChoose);
      orderItems[index] = {
        ...orderItems[index],
        productId: choice.dataset.productId,
        variantId: '',
        comboId: ''
      };
      redrawWithTotals();
      return;
    }

    const searchField = event.target.closest('[data-manual-product-search]');
    if (searchField) {
      const menu = lines.querySelector(`[data-manual-product-options="${searchField.dataset.manualProductSearch}"]`);
      menu.hidden = false;
      menu.querySelectorAll('[data-manual-choose]').forEach(option => { option.hidden = false; });
      return;
    }

    if (event.target.closest('[data-manual-variant],[data-manual-combo],[data-manual-quantity]')) return;
    if (event.target.closest('.manual-order-item-options')) return;

    if (event.target.closest('#manual-add-item')) {
      syncItems();
      orderItems.push({ productId: '', quantity: 1, variantId: '', comboId: '' });
      redrawWithTotals();
      return;
    }
    const remove = event.target.closest('[data-manual-remove]');
    if (remove) {
      syncItems();
      orderItems.splice(Number(remove.dataset.manualRemove), 1);
      if (!orderItems.length) orderItems.push({ productId: '', quantity: 1, variantId: '', comboId: '' });
      redrawWithTotals();
    }
  };

  form.onsubmit = async event => {
    event.preventDefault();
    syncItems();
    const data = Object.fromEntries(new FormData(form));
    const chosenItems = orderItems.filter(item => item.productId);
    if (!chosenItems.length) {
      await adminNotice('Chọn ít nhất một sản phẩm để tạo đơn.', 'Chưa có sản phẩm');
      return;
    }

    const preparedItems = [];
    const stockRequirements = new Map();
    for (const item of chosenItems) {
      const product = findProduct(item.productId);
      if (!product) {
        await adminNotice('Sản phẩm đã chọn không còn tồn tại. Hãy chọn lại.', 'Sản phẩm không hợp lệ');
        return;
      }
      const variants = Array.isArray(product.variants) ? product.variants : [];
      if (variants.length && !item.variantId) {
        await adminNotice(`Chọn biến thể cho sản phẩm “${product.name}”.`, 'Chưa chọn biến thể');
        return;
      }
      const details = lineDetails(product, item);
      if (item.comboId && !details.combo) {
        await adminNotice(`Combo của sản phẩm “${product.name}” không còn áp dụng cho biến thể đã chọn.`, 'Combo không hợp lệ');
        return;
      }
      if (product.comboOnly && !details.combo) {
        await adminNotice(`Sản phẩm “${product.name}” chỉ bán theo combo. Hãy chọn combo trước khi tạo đơn.`, 'Chưa chọn combo');
        return;
      }
      if (!(details.price > 0)) {
        await adminNotice(`Không tìm được giá bán hợp lệ cho sản phẩm “${product.name}”.`, 'Thiếu giá bán');
        return;
      }

      const quantity = Math.max(1, number(item.quantity) || 1);
      const stockQuantity = quantity * details.unitsPerPack;
      const key = variantKey(details.variant);
      let productRequirements = stockRequirements.get(String(product.id));
      if (!productRequirements) {
        productRequirements = new Map();
        stockRequirements.set(String(product.id), productRequirements);
      }
      productRequirements.set(key, (productRequirements.get(key) || 0) + stockQuantity);
      preparedItems.push({
        product,
        variant: details.variant,
        combo: details.combo,
        quantity,
        stockQuantity,
        unitPrice: details.price,
        regularPrice: details.regularPrice,
        costPrice: details.costPrice
      });
    }

    for (const [productId, requirements] of stockRequirements) {
      const product = findProduct(productId);
      for (const [key, quantity] of requirements) {
        const variant = findVariant(product, key);
        const available = number(variant?.stock ?? product.stock ?? 10);
        if (quantity > available) {
          await adminNotice(`Sản phẩm ${product.name}${variant ? ` · ${variant.name}` : ''} không đủ tồn kho. Cần ${quantity}, còn ${available}.`, 'Không đủ tồn kho');
          return;
        }
      }
    }

    const subtotal = preparedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const shippingFee = 0;
    const total = subtotal;
    const paymentMethod = data.paymentMethod || 'cod';
    const paymentLabel = paymentMethod === 'bank_transfer' ? 'chuyển khoản' : 'COD';
    if (!await adminPrompt({
      title: 'Tạo đơn hàng?',
      message: `Tạo đơn ${paymentLabel} với tổng tiền ${money(total)}?`,
      confirmLabel: 'Tạo đơn hàng'
    })) return;

    const button = form.querySelector('#manual-order-submit');
    button.disabled = true;
    button.textContent = 'ĐANG TẠO ĐƠN…';
    try {
      const date = new Date();
      const datePart = date.toISOString().slice(0, 10).replace(/-/g, '');
      const existing = new Set(get('orders', []).map(order => String(order.id)));
      let orderId;
      do {
        const bytes = crypto.getRandomValues(new Uint8Array(4));
        const suffix = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
        orderId = `NM-${datePart}-${suffix}`;
      } while (existing.has(orderId));

      const order = {
        id: orderId,
        source: data.source || 'website',
        paymentMethod,
        buyer: {
          name: data.name,
          phone: data.phone,
          addressType: data.addressType || 'new',
          city: data.city,
          district: data.addressType === 'old' ? data.district : '',
          ward: data.ward,
          address: data.address,
          note: data.note || ''
        },
        items: preparedItems.map(({ product, variant, combo, quantity, stockQuantity, unitPrice: salePrice, regularPrice: basePrice, costPrice }) => ({
          productId: product.id,
          productName: product.name || 'Sản phẩm',
          productImage: product.image || '',
          productBrand: product.brand || '',
          variantId: variantKey(variant),
          variantName: variant?.name || '',
          comboId: combo ? String(combo.id || combo.name) : '',
          comboName: combo?.name || '',
          comboQuantity: combo ? Math.max(1, number(combo.quantity)) : 1,
          quantity,
          stockQuantity,
          unitPrice: salePrice,
          regularPrice: basePrice,
          costPrice,
          wasSale: salePrice < basePrice
        })),
        subtotal,
        shippingFee,
        total,
        createdAt: date.toISOString(),
        updatedAt: date.toISOString(),
        status: 'confirmed',
        salesCounted: false
      };

      order.lookupKey = await createOrderLookupKey(order.id, order.buyer.phone);
      set('orders', [...get('orders', []), order]);
      const updatedAt = new Date().toISOString();
      products = products.map(product => {
        const requirements = stockRequirements.get(String(product.id));
        if (!requirements) return product;
        if (Array.isArray(product.variants) && product.variants.length) {
          const variants = product.variants.map(variant => {
            const quantity = requirements.get(variantKey(variant)) || 0;
            return quantity ? { ...variant, stock: Math.max(0, number(variant.stock) - quantity) } : variant;
          });
          return {
            ...product,
            variants,
            stock: variants.reduce((sum, variant) => sum + number(variant.stock), 0),
            updatedAt
          };
        }
        return {
          ...product,
          stock: Math.max(0, number(product.stock ?? 10) - (requirements.get('') || 0)),
          updatedAt
        };
      });
      set('products', products);
      await flushCloudWrites();
      view.innerHTML = `<section class="panel manual-order-success"><h2>Đã tạo đơn hàng</h2><p>Mã đơn: <strong>${escape(order.id)}</strong></p><p>Nguồn đơn: ${order.source === 'website' ? 'Website' : order.source === 'tiktok' ? 'TikTok' : order.source === 'messenger' ? 'Messenger' : 'Admin'} · Thanh toán: ${order.paymentMethod === 'bank_transfer' ? 'CK' : 'COD'} · Tổng tiền: ${money(order.total)}</p><a class="btn" href="orders.html">Xem danh sách đơn hàng</a><a class="btn gray" href="create-order.html">Tạo đơn khác</a></section>`;
      await adminNotice('Đơn hàng đã được lưu lên Firebase.');
    } catch (error) {
      button.disabled = false;
      button.textContent = 'Thử lại';
      await adminNotice(`Chưa tạo được đơn hàng: ${error.message || 'lỗi kết nối'}`, 'Tạo đơn thất bại');
    }
  };
}
