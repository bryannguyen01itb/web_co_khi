import { upgradeLightDOM } from './components/admin.js?v=ui-components-20261231-6';
import { cacheSet } from './cache.js?v=firestore-reads-fix-20270101-1';
import { downloadProductTemplate, parseProductWorkbook } from './product-xlsx.js?v=admin-unit-cost-20270101-1';
import { sizeReservedAdminRows } from './admin-table-sizing.js?v=admin-row-fit-20261231-2';
import { adminActionIcons, adminTableFooterMarkup, adminTableToolsMarkup, clearAdminMultiFilters, getAdminMultiFilterValues, renderAdminActiveFilters, renderAdminMultiFilter, updateAdminMultiFilterOptions } from './components/admin-table-tools.js?v=admin-table-tools-20270101-10';

export function renderAdminProducts({ view, products: initialProducts, categories: initialCategories, get, set, uid, flushCloudWrites, deleteProductsFromFirestore, adminPrompt, adminNotice, adminBusy, formatAdminDate, fuzzyMatch, productCloudinaryIds, deleteCloudinaryProductImages, registerLiveRenderer, enhanceSelect }) {
  let products = initialProducts;
  let categories = initialCategories;
  let currentPage = 1;
  let pageSize = 10;
  let stopSizingRows = () => {};
  const selectedIds = new Set();
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const price = value => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)}₫`;
  const saleEnabled = product => Boolean(product.saleEnabled && Number(product.price) > 0 && Number(product.salePrice) > 0 && Number(product.salePrice) < Number(product.price));
  const isSaleProduct = product => saleEnabled(product);
  const $ = selector => view.querySelector(selector);

  view.innerHTML = `${adminTableToolsMarkup({
    actions: `<div class="admin-table-action-group product-import-actions"><ui-button type="button" class="btn gray" id="product-download-template">${adminActionIcons.download}<span>Tải mẫu Excel</span></ui-button><ui-button type="button" class="btn gray" id="product-import-file-button">${adminActionIcons.upload}<span>Nhập Excel</span></ui-button><ui-input id="product-import-file" type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" hidden></ui-input></div><ui-button type="button" class="btn" id="product-add">${adminActionIcons.add}<span>Thêm sản phẩm</span></ui-button><ui-button type="button" class="btn red" id="product-bulk-delete" disabled>${adminActionIcons.delete}<span data-action-label>Xóa đã chọn</span></ui-button>`,
    filters: `<ui-search id="q" type="search" placeholder="Tìm tên hoặc mã sản phẩm"></ui-search><div data-admin-filter-slot="product-category-filter"></div><div data-admin-filter-slot="product-brand-filter"></div><div data-admin-filter-slot="product-origin-filter"></div><span id="product-count"></span><ui-button type="button" class="btn gray" id="product-clear-filters" hidden>Xóa tất cả lọc</ui-button>`,
  })}<section id="product-admin-list" class="product-admin-list"></section>${adminTableFooterMarkup({ summaryId: 'product-page-summary', pageSizeId: 'product-page-size', pageSizeLabel: 'Số sản phẩm mỗi trang', paginationId: 'product-pagination' })}`;
  const optionsFromValues = values => [...new Set(values.map(value => String(value || '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'vi'))
    .map(value => ({ value, label: value }));
  const refreshProductFilterOptions = () => {
    updateAdminMultiFilterOptions(view, 'product-category-filter', categories.map(category => ({ value: category.id, label: category.name })));
    updateAdminMultiFilterOptions(view, 'product-brand-filter', optionsFromValues(products.map(product => product.brand)));
    updateAdminMultiFilterOptions(view, 'product-origin-filter', optionsFromValues(products.map(product => product.origin)));
  };
  const onMultiFilterChange = () => { currentPage = 1; draw(); };
  renderAdminMultiFilter(view, { id: 'product-category-filter', label: 'Danh mục', options: categories.map(category => ({ value: category.id, label: category.name })), onChange: onMultiFilterChange });
  renderAdminMultiFilter(view, { id: 'product-brand-filter', label: 'Thương hiệu', options: optionsFromValues(products.map(product => product.brand)), onChange: onMultiFilterChange });
  renderAdminMultiFilter(view, { id: 'product-origin-filter', label: 'Xuất xứ', options: optionsFromValues(products.map(product => product.origin)), onChange: onMultiFilterChange });
  $('#product-import-file').style.setProperty('display', 'none', 'important');

  const normalize = value => String(value ?? '').toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();
  const field = (data, prefix) => Object.entries(data).find(([header]) => normalize(header).startsWith(normalize(prefix)))?.[1] ?? '';
  const parseNumber = (value, fallback = 0) => {
    const raw = String(value ?? '').trim();
    if (!raw) return fallback;
    const digits = raw.replace(/[^\d-]/g, '');
    const number = Number(digits);
    return Number.isFinite(number) ? number : NaN;
  };
  const safeDescription = value => String(value ?? '').trim().split(/\r?\n/).map(line => escape(line)).join('<br>');

  const importProducts = async file => {
    let rows;
    let variants = [], combos = [];
    try { rows = await parseProductWorkbook(file); }
    catch (error) { await adminNotice(error.message || 'Không đọc được tệp Excel.', 'Tệp nhập không hợp lệ'); return; }
    if (rows && !Array.isArray(rows)) {
      variants = rows.variants || [];
      combos = rows.combos || [];
      rows = rows.products || [];
    }
    const categoryByName = new Map(categories.map(category => [normalize(category.name), category]));
    const validRows = [], issues = [];
    for (const row of rows) {
      const data = row.data;
      const codeInput = String(field(data, 'Mã sản phẩm') || '').trim();
      const name = String(field(data, 'Tên sản phẩm') || '').trim();
      const regularPrice = parseNumber(field(data, 'Giá bán'), NaN);
      const costInput = field(data, 'Giá nhập');
      const costPrice = parseNumber(costInput, null);
      const stock = parseNumber(field(data, 'Tồn kho'), 0);
      const comboOnlyValue = normalize(field(data, 'Chỉ bán theo combo'));
      const comboOnly = ['co', 'true', 'yes', '1', 'bat', 'x'].includes(comboOnlyValue);
      const categoryNames = String(field(data, 'Danh mục') || '').split('|').map(name => name.trim()).filter(Boolean);
      const errors = [];
      if (comboOnlyValue && !comboOnly && !['khong', 'false', 'no', '0', 'tat'].includes(comboOnlyValue)) errors.push('Chỉ bán theo combo phải là Có hoặc Không');
      if (!name) errors.push('thiếu tên sản phẩm');
      if (!(regularPrice > 0)) errors.push('giá bán phải lớn hơn 0');
      if (!Number.isFinite(stock) || stock < 0) errors.push('tồn kho không hợp lệ');
      if (costPrice !== null && (!Number.isFinite(costPrice) || costPrice < 0)) errors.push('giá nhập không hợp lệ');
      const matchedCategories = categoryNames.map(categoryName => categoryByName.get(normalize(categoryName)));
      if (matchedCategories.some(category => !category)) errors.push(`không tìm thấy danh mục: ${categoryNames.filter((_, index) => !matchedCategories[index]).join(', ')}`);
      if (errors.length) { issues.push(`Dòng ${row.rowNumber}: ${errors.join('; ')}`); continue; }
      const code = codeInput || normalize(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').toUpperCase();
      validRows.push({ rowNumber: row.rowNumber, code, name, regularPrice, costPrice, stock, comboOnly, categoryIds: matchedCategories.map(category => category.id), brand: String(field(data, 'Thương hiệu') || '').trim(), origin: String(field(data, 'Xuất xứ') || '').trim(), description: safeDescription(field(data, 'Mô tả')) });
    }
    if (!validRows.length) {
      await adminNotice(`Không có dòng hợp lệ để nhập.${issues.length ? `\n\n${issues.slice(0, 8).join('\n')}${issues.length > 8 ? `\n… và ${issues.length - 8} lỗi khác.` : ''}` : ''}`, 'Chưa có sản phẩm để nhập');
      return;
    }
    const codeCounts = new Map();
    validRows.forEach(row => codeCounts.set(row.code, (codeCounts.get(row.code) || 0) + 1));
    let hasDuplicateCode = false;
    codeCounts.forEach((count, code) => {
      if (count > 1) {
        hasDuplicateCode = true;
        issues.push(`Mã sản phẩm trùng: ${code}`);
      }
    });
    if (hasDuplicateCode) {
      await adminNotice(`Mã sản phẩm bị trùng trong file. Hãy sửa rồi nhập lại.\n\n${issues.join('\n')}`, 'Không thể nhập Excel');
      return;
    }
    const knownCodes = new Set(validRows.map(row => row.code));
    const variantsByCode = new Map();
    for (const record of variants) {
      const data = record.data;
      const code = String(field(data, 'Mã sản phẩm') || '').trim();
      const name = String(field(data, 'Tên biến thể') || '').trim();
      if (!code || !name) { issues.push(`Dòng biến thể ${record.rowNumber}: thiếu mã sản phẩm hoặc tên biến thể`); continue; }
      if (!knownCodes.has(code)) { issues.push(`Dòng biến thể ${record.rowNumber}: không tìm thấy mã sản phẩm ${code}`); continue; }
      const variantPriceInput = String(field(data, 'Giá bán') || '').trim();
      const variantPrice = variantPriceInput ? parseNumber(variantPriceInput, NaN) : null;
      const variantCostInput = String(field(data, 'Giá nhập') || '').trim();
      const variantCostPrice = variantCostInput ? parseNumber(variantCostInput, 0) : 0;
      const variantStock = parseNumber(field(data, 'Tồn kho'), 0);
      if (variantPrice !== null && (!(variantPrice > 0))) { issues.push(`Dòng biến thể ${record.rowNumber}: giá biến thể không hợp lệ`); continue; }
      if (!Number.isFinite(variantCostPrice) || variantCostPrice < 0) { issues.push(`Dòng biến thể ${record.rowNumber}: giá nhập biến thể không hợp lệ`); continue; }
      if (!Number.isFinite(variantStock) || variantStock < 0) { issues.push(`Dòng biến thể ${record.rowNumber}: tồn kho biến thể không hợp lệ`); continue; }
      const list = variantsByCode.get(code) || [];
      list.push({ id: uid(), name, price: variantPrice || 0, costPrice: variantCostPrice, stock: variantStock });
      variantsByCode.set(code, list);
    }
    const combosByCode = new Map();
    for (const record of combos) {
      const data = record.data;
      const code = String(field(data, 'Mã sản phẩm') || '').trim();
      const variantName = String(field(data, 'Loại áp dụng') || '').trim();
      const name = String(field(data, 'Tên combo') || '').trim();
      const quantity = parseNumber(field(data, 'Số lượng'), NaN);
      const totalPrice = parseNumber(field(data, 'Giá combo'), NaN);
      if (!code || !name) { issues.push(`Dòng combo ${record.rowNumber}: thiếu mã sản phẩm hoặc tên combo`); continue; }
      if (!knownCodes.has(code)) { issues.push(`Dòng combo ${record.rowNumber}: không tìm thấy mã sản phẩm ${code}`); continue; }
      const variantsForCode = variantsByCode.get(code) || [];
      const matchingVariant = variantName
        ? variantsForCode.find(variant => String(variant.name) === variantName || String(variant.id) === variantName)
        : null;
      if (variantName && !matchingVariant) { issues.push(`Dòng combo ${record.rowNumber}: không tìm thấy loại ${variantName}`); continue; }
      if (!Number.isInteger(quantity) || quantity < 2) { issues.push(`Dòng combo ${record.rowNumber}: số lượng phải là số nguyên từ 2 trở lên`); continue; }
      if (!(totalPrice > 0)) { issues.push(`Dòng combo ${record.rowNumber}: giá combo không hợp lệ`); continue; }
      const list = combosByCode.get(code) || [];
      const matchingVariantId = matchingVariant?.id || '';
      if (list.some(item => item.quantity === quantity && (item.variantId || '') === matchingVariantId)) { issues.push(`Dòng combo ${record.rowNumber}: trùng số lượng ${quantity} cho ${matchingVariant?.name || 'toàn sản phẩm'}`); continue; }
      list.push({ id: uid(), name, quantity, totalPrice, variantId: matchingVariantId, variantName: matchingVariant?.name || '' });
      combosByCode.set(code, list);
    }
    for (let index = validRows.length - 1; index >= 0; index--) {
      const row = validRows[index];
      if (!row.comboOnly) continue;
      const productCombos = combosByCode.get(row.code) || [];
      const productVariants = variantsByCode.get(row.code) || [];
      const uncoveredVariants = productVariants.filter(variant => !productCombos.some(combo => !combo.variantId || String(combo.variantId) === String(variant.id)));
      if (!productCombos.length || uncoveredVariants.length) {
        const issue = !productCombos.length
          ? 'chỉ bán theo combo nhưng chưa có combo hợp lệ'
          : `chưa có combo áp dụng cho loại ${uncoveredVariants.map(variant => variant.name).join(', ')}`;
        issues.push(`Dòng ${row.rowNumber}: ${issue}`);
        validRows.splice(index, 1);
      }
    }
    if (!validRows.length) {
      await adminNotice(`Không có sản phẩm hợp lệ để nhập.${issues.length ? `\n\n${issues.slice(0, 8).join('\n')}${issues.length > 8 ? `\n… và ${issues.length - 8} lỗi khác.` : ''}` : ''}`, 'Chưa có sản phẩm để nhập');
      return;
    }
    const issueSummary = issues.length ? `\n\nBỏ qua ${issues.length} dòng lỗi:\n${issues.slice(0, 6).join('\n')}${issues.length > 6 ? `\n… và ${issues.length - 6} lỗi khác.` : ''}` : '';
    if (!await adminPrompt({ title: 'Xác nhận tệp Excel', message: `Tệp: ${file.name}\n\nSẽ thêm ${validRows.length} sản phẩm. Ảnh không nằm trong file Excel; bạn có thể thêm ảnh sau trong trang sửa sản phẩm.${issueSummary}`, confirmLabel: 'Xác nhận nhập' })) return;
    const stopBusy = adminBusy(`Đang nhập 0/${validRows.length} sản phẩm…`);
    try {
      const now = new Date().toISOString();
      const added = validRows.map(row => {
        const variants = (variantsByCode.get(row.code) || []).map(variant => ({
          ...variant,
          price: variant.price || row.regularPrice,
        }));
        const stock = variants.length
          ? variants.reduce((sum, variant) => sum + Number(variant.stock || 0), 0)
          : row.stock;
        const displayPrice = variants.length
          ? Math.min(...variants.map(variant => Number(variant.price) || row.regularPrice))
          : row.regularPrice;
        const displayCost = variants.length
          ? Math.min(...variants.map(variant => Number(variant.costPrice) || 0))
          : row.costPrice;
        return {
          id: uid(),
          sku: row.code,
          name: row.name,
          slug: normalize(row.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
          brand: row.brand,
          origin: row.origin,
          price: displayPrice,
          costPrice: displayCost,
          salePrice: 0,
          saleEnabled: false,
          comboOnly: row.comboOnly,
          stock,
          variants,
          quantityPricing: combosByCode.get(row.code) || [],
          image: '',
          gallery: [],
          gallerySlots: [],
          status: 'published',
          categories: row.categoryIds,
          description: row.description,
          createdAt: now,
          updatedAt: now,
        };
      });
      products = [...products, ...added];
      set('products', products);
      await flushCloudWrites();
      currentPage = 1;
      draw();
      stopBusy();
      await adminNotice(`Đã nhập ${added.length} sản phẩm${issues.length ? `. Bỏ qua ${issues.length} dòng không hợp lệ` : ''}. Thêm ảnh sau từ trang sửa sản phẩm.`, 'Nhập Excel hoàn tất');
    } catch (error) {
      stopBusy();
      await adminNotice(`Chưa lưu được sản phẩm lên Firebase: ${error.message || 'lỗi kết nối'}. Hãy tải lại trang trước khi nhập lại để tránh trùng.`, 'Lưu Excel chưa thành công');
    }
  };

  const openEditor = productId => {
    const overlay = document.createElement('div');
    overlay.className = 'admin-dialog-backdrop';
    const formUrl = new URL('product-form.html', location.href);
    formUrl.searchParams.set('modal', '1');
    let seedKey = '';
    if (productId) {
      formUrl.searchParams.set('id', productId);
      const latestProduct = products.find(product => String(product.id) === String(productId));
      if (latestProduct) {
        seedKey = `na-metal-product-editor-seed:${uid()}`;
        try {
          sessionStorage.setItem(seedKey, JSON.stringify(latestProduct));
        } catch (error) {
          void adminNotice(`Không thể mở bản sản phẩm mới nhất: ${error.message || 'bộ nhớ trình duyệt không khả dụng'}`, 'Không thể sửa sản phẩm');
          return;
        }
        formUrl.searchParams.set('seed', seedKey);
      }
    }
    overlay.innerHTML = `<section class="admin-dialog product-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="product-editor-title"><header class="product-editor-modal-header"><h2 id="product-editor-title">${productId ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}</h2><div><ui-button type="button" class="btn gray" data-product-modal-close>Hủy</ui-button><ui-button type="button" class="btn" data-product-modal-save disabled>Lưu sản phẩm</ui-button></div></header><iframe class="product-editor-frame" src="${formUrl.href}" title="${productId ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}"></iframe></section>`;
    upgradeLightDOM(overlay);
    const close = () => { window.removeEventListener('message', onMessage); if (seedKey) sessionStorage.removeItem(seedKey); overlay.remove(); };
    const saveButton = overlay.querySelector('[data-product-modal-save]');
    const frame = overlay.querySelector('.product-editor-frame');
    const onMessage = event => {
      if (event.origin !== location.origin) return;
      if (event.data?.type === 'na-metal-product-saved') {
        const savedProduct = event.data.product;
        if (savedProduct?.id) {
          const index = products.findIndex(product => String(product.id) === String(savedProduct.id));
          if (index < 0) products = [...products, savedProduct]; else products[index] = savedProduct;
          cacheSet('products', products);
          window.dispatchEvent(new CustomEvent('store-data-updated', { detail: { keys: ['products'], source: 'product-editor' } }));
        }
        close();
      }
      if (event.data?.type === 'na-metal-product-ready') saveButton.disabled = false;
      if (event.data?.type === 'na-metal-product-saving') saveButton.disabled = true;
      if (event.data?.type === 'na-metal-product-save-failed') { saveButton.disabled = false; void adminNotice(`Chưa lưu được sản phẩm: ${event.data.message || 'lỗi ghi Firebase'}`, 'Lưu chưa thành công'); }
    };
    overlay.querySelector('[data-product-modal-close]').onclick = close;
    saveButton.onclick = () => frame.contentWindow?.document.querySelector('#form')?.requestSubmit();
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    window.addEventListener('message', onMessage);
    document.body.append(overlay);
    requestAnimationFrame(() => overlay.classList.add('is-open'));
  };

  const draw = () => {
    stopSizingRows();
    const term = $('#q').value.trim().toLocaleLowerCase('vi');
    const categoryIds = getAdminMultiFilterValues(view, 'product-category-filter');
    const brands = getAdminMultiFilterValues(view, 'product-brand-filter');
    const origins = getAdminMultiFilterValues(view, 'product-origin-filter');
    const filtered = products.filter(product => fuzzyMatch(term, `${product.name} ${product.sku || ''}`)
      && (!categoryIds.length || categoryIds.some(id => (product.categories || []).some(productCategoryId => String(productCategoryId) === id)))
      && (!brands.length || brands.includes(String(product.brand || '')))
      && (!origins.length || origins.includes(String(product.origin || ''))))
      .slice().sort((a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0));
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    currentPage = Math.min(currentPage, pages);
    $('#product-count').textContent = `${filtered.length} sản phẩm`;
    renderAdminActiveFilters(view, [
      { selector: '#q', label: 'Từ khóa' },
      { multiSelector: '[data-admin-multi-filter="product-category-filter"]', label: 'Danh mục' },
      { multiSelector: '[data-admin-multi-filter="product-brand-filter"]', label: 'Thương hiệu' },
      { multiSelector: '[data-admin-multi-filter="product-origin-filter"]', label: 'Xuất xứ' },
    ]);
    const current = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const reservedRows = pageSize === 10 && filtered.length ? Array.from({ length: Math.max(0, 10 - current.length) }, () => '<tr class="admin-reserved-row" aria-hidden="true"><td colspan="12"></td></tr>').join('') : '';
    $('#product-admin-list').innerHTML = `<div class="admin-table-wrap ${filtered.length ? '' : 'is-empty'}"><table class="ui-table ui-component admin-data-table products-table ${pageSize === 10 ? 'reserved-10' : ''} ${filtered.length ? '' : 'is-empty'}"><thead><tr><th><ui-toggle type="checkbox" id="product-select-page" aria-label="Chọn toàn bộ sản phẩm trên trang"></ui-toggle></th><th>Ảnh</th><th>Tên sản phẩm</th><th>Giá bán</th><th>Giá nhập / 1 SP</th><th>Thương hiệu / xuất xứ</th><th>Danh mục</th><th>Thêm lúc</th><th>Sửa lúc</th><th>Tồn kho</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${current.map(product => `<tr><td><ui-toggle type="checkbox" data-product-select="${escape(product.id)}" ${selectedIds.has(String(product.id)) ? 'checked' : ''} aria-label="Chọn ${escape(product.name)}"></ui-toggle></td><td><img class="admin-table-product-image" src="${escape(product.image || '')}" alt="${escape(product.name)}"></td><td><strong>${escape(product.name)}</strong>${isSaleProduct(product) ? `<small class="admin-table-subtext">Sale ${Math.round((Number(product.price) - Number(product.salePrice)) / Number(product.price) * 100)}% OFF</small>` : ''}</td><td>${price(product.price)}</td><td>${product.costPrice == null ? '—' : price(product.costPrice)}</td><td>${escape(product.brand || '—')}${product.origin ? `<small class="admin-table-subtext">Xuất xứ: ${escape(product.origin)}</small>` : ''}</td><td>${escape((product.categories || []).map(id => categories.find(category => String(category.id) === String(id))?.name).filter(Boolean).join(' · ') || '—')}</td><td>${formatAdminDate(product.createdAt)}</td><td>${formatAdminDate(product.updatedAt || product.createdAt)}</td><td>${Number(product.stock ?? 0)}</td><td><span class="status-pill ${product.status === 'published' ? 'published' : 'draft'}">${product.status === 'published' ? 'Đang bán' : 'Bản nháp'}</span></td><td><div class="product-row-actions"><ui-select class="admin-product-action" data-product-action="${escape(product.id)}" aria-label="Thao tác với ${escape(product.name)}"><option value="">•••</option><option value="edit">Sửa</option><option value="copy">Nhân bản</option><option value="hide">${product.status === 'published' ? 'Ẩn sản phẩm' : 'Đăng sản phẩm'}</option><option value="delete">Xóa</option></ui-select></div></td></tr>`).join('') || '<tr class="table-empty-row"><td colspan="12">Không tìm thấy sản phẩm.</td></tr>'}${reservedRows}</tbody></table></div>`;
    stopSizingRows = sizeReservedAdminRows($('#product-admin-list'));
    const slots = pages <= 5 ? Array.from({ length: pages }, (_, index) => index + 1) : [...new Set([1, Math.max(2, currentPage - 1), currentPage, Math.min(pages - 1, currentPage + 1), pages])].sort((a, b) => a - b);
    let previous = 0;
    $('#product-pagination').innerHTML = `<ui-button class="btn gray pagination-arrow" data-prod-step="-1" ${currentPage === 1 ? 'disabled' : ''} aria-label="Trang trước">‹</ui-button>${slots.map(number => { const gap = number - previous > 1 ? '<span class="pagination-ellipsis">…</span>' : ''; previous = number; return gap + `<ui-button class="btn gray pagination-number ${number === currentPage ? 'current' : ''}" data-prod-page="${number}" ${number === currentPage ? 'aria-current="page"' : ''}>${number}</ui-button>`; }).join('')}<ui-button class="btn gray pagination-arrow" data-prod-step="1" ${currentPage === pages ? 'disabled' : ''} aria-label="Trang sau">›</ui-button>`;
    const start = filtered.length ? (currentPage - 1) * pageSize + 1 : 0;
    $('#product-page-summary').textContent = filtered.length ? `${start}–${Math.min(currentPage * pageSize, filtered.length)} / ${filtered.length} sản phẩm` : '0 sản phẩm';
    const selectPage = $('#product-select-page');
    if (selectPage) selectPage.checked = current.length > 0 && current.every(product => selectedIds.has(String(product.id)));
    $('#product-bulk-delete').disabled = selectedIds.size === 0;
    $('#product-bulk-delete').querySelector('[data-action-label]').textContent = selectedIds.size ? `Xóa đã chọn (${selectedIds.size})` : 'Xóa đã chọn';
    view.querySelectorAll('[data-product-action]').forEach(enhanceSelect);
  };

  const deleteProducts = async selected => {
    if (!selected.length) return;
    if (!await adminPrompt({ title: selected.length === 1 ? 'Xóa sản phẩm?' : 'Xóa nhiều sản phẩm?', message: selected.length === 1 ? `Xóa “${selected[0].name}” khỏi Firebase và dọn ảnh Cloudinary?` : `Xóa ${selected.length} sản phẩm khỏi Firebase và dọn ảnh Cloudinary tương ứng?`, confirmLabel: selected.length === 1 ? 'Xóa sản phẩm' : `Xóa ${selected.length} sản phẩm`, danger: true })) return;
    const stopBusy = adminBusy(`Đang xóa ${selected.length} sản phẩm…`);
    const removedIds = new Set(selected.map(product => String(product.id)));
    const retainedProducts = products.filter(product => !removedIds.has(String(product.id)));
    try {
      await deleteProductsFromFirestore([...removedIds]);
      products = retainedProducts;
      const retainedImageIds = new Set(products.flatMap(productCloudinaryIds));
      const cleanupImageIds = selected.flatMap(productCloudinaryIds).filter(id => !retainedImageIds.has(id));
      selected.forEach(product => selectedIds.delete(String(product.id)));
      set('products', products);
      const cleanup = await deleteCloudinaryProductImages(cleanupImageIds);
      draw();
      stopBusy();
      await adminNotice(cleanup === null ? `Đã xóa ${selected.length} sản phẩm. Ảnh được đưa vào hàng chờ dọn.` : `Đã xóa ${selected.length} sản phẩm và ${cleanup} ảnh Cloudinary.`);
    } catch (error) {
      stopBusy();
      await adminNotice(`Chưa xóa được sản phẩm: ${error.message || 'lỗi kết nối'}`, 'Xóa chưa thành công');
    }
  };

  $('#product-add').onclick = () => openEditor(null);
  $('#product-download-template').onclick = downloadProductTemplate;
  $('#product-import-file-button').onclick = () => $('#product-import-file').click();
  $('#product-import-file').onchange = event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void importProducts(file);
  };
  $('#q').oninput = () => { currentPage = 1; draw(); };
  $('#product-page-size').onchange = () => { pageSize = Number($('#product-page-size').value) || 10; currentPage = 1; draw(); };
  $('#product-clear-filters').onclick = () => { $('#q').value = ''; clearAdminMultiFilters(view); $('#product-page-size').value = '10'; pageSize = 10; currentPage = 1; const select = $('#product-page-size'), wrapper = select.closest('.admin-select'); if (wrapper) { wrapper.querySelector('.admin-select-trigger span').textContent = select.options[select.selectedIndex]?.textContent || ''; wrapper.querySelectorAll('.admin-select-option').forEach((option, index) => option.setAttribute('aria-selected', String(index === select.selectedIndex))); } draw(); };
  view.onchange = event => {
    if (event.target.id === 'product-select-page') {
      view.querySelectorAll('[data-product-select]').forEach(input => { if (event.target.checked) selectedIds.add(input.dataset.productSelect); else selectedIds.delete(input.dataset.productSelect); });
      draw();
      return;
    }
    if (event.target.matches('[data-product-select]')) {
      if (event.target.checked) selectedIds.add(event.target.dataset.productSelect); else selectedIds.delete(event.target.dataset.productSelect);
      draw();
      return;
    }
    const action = event.target.closest('[data-product-action]');
    if (!action || !action.value) return;
    const product = products.find(item => String(item.id) === action.dataset.productAction);
    const value = action.value;
    action.value = '';
    if (!product) return;
    if (value === 'edit') { openEditor(product.id); return; }
    if (value === 'delete') { void deleteProducts([product]); return; }
    if (value === 'copy') {
      products = [...products, { ...product, id: uid(), name: `${product.name} (copy)`, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
      set('products', products);
      void flushCloudWrites().then(() => { draw(); return adminNotice('Đã nhân bản sản phẩm.'); }).catch(error => adminNotice(`Chưa nhân bản được sản phẩm: ${error.message || 'lỗi kết nối'}`, 'Lưu chưa thành công'));
      return;
    }
    if (value === 'hide') {
      products = products.map(item => String(item.id) === String(product.id) ? { ...item, status: item.status === 'published' ? 'draft' : 'published', updatedAt: new Date().toISOString() } : item);
      set('products', products);
      void flushCloudWrites().then(() => { draw(); return adminNotice('Đã cập nhật trạng thái sản phẩm.'); }).catch(error => adminNotice(`Chưa cập nhật được sản phẩm: ${error.message || 'lỗi kết nối'}`, 'Lưu chưa thành công'));
    }
  };
  view.onclick = event => {
    if (event.target.closest('#product-bulk-delete')) { void deleteProducts(products.filter(product => selectedIds.has(String(product.id)))); return; }
    const directPage = event.target.closest('[data-prod-page]');
    if (directPage) { currentPage = Number(directPage.dataset.prodPage); draw(); return; }
    const step = event.target.closest('[data-prod-step]');
    if (step) { currentPage += Number(step.dataset.prodStep); draw(); }
  };
  draw();
  registerLiveRenderer('products', () => { products = get('products', []); refreshProductFilterOptions(); draw(); });
  registerLiveRenderer('categories', () => { categories = get('categories', []); refreshProductFilterOptions(); draw(); });
  registerLiveRenderer('brands', () => { refreshProductFilterOptions(); draw(); });
}
