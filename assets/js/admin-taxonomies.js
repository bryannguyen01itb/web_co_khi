import { sizeReservedAdminRows } from './admin-table-sizing.js?v=admin-row-fit-20261231-2';
import { adminActionIcons, adminTableFooterMarkup, adminTableToolsMarkup, renderAdminActiveFilters } from './components/admin-table-tools.js?v=admin-table-tools-20270101-10';

export function renderAdminTaxonomies({ kind, view, get, set, uid, flushCloudWrites, adminNotice, adminPrompt, formatAdminDate, registerLiveRenderer, fuzzyMatch = (query, text) => String(text ?? '').toLocaleLowerCase('vi').includes(String(query ?? '').toLocaleLowerCase('vi')) }) {
  const isCategory = kind === 'categories';
  const title = isCategory ? 'danh mục' : 'thương hiệu';
  const titleCase = isCategory ? 'Danh mục' : 'Thương hiệu';
  let items = get(kind, []);
  let products = get('products', []);
  let metadata = get('brandMetadata', {});
  let page = 1;
  let pageSize = 10;
  let stopSizingRows = () => {};
  const selectedIds = new Set();
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const getName = item => isCategory ? item.name : item;
  const getId = item => isCategory ? String(item.id) : item;
  const productCount = item => isCategory
    ? products.filter(product => (product.categories || []).some(id => String(id) === String(item.id))).length
    : products.filter(product => String(product.brand || '') === String(item)).length;

  view.innerHTML = `${adminTableToolsMarkup({
    actions: `<ui-button type="button" class="btn" id="taxonomy-add">${adminActionIcons.add}<span>Thêm ${titleCase.toLocaleLowerCase('vi')}</span></ui-button><ui-button type="button" class="btn red" id="taxonomy-bulk-delete" disabled>${adminActionIcons.delete}<span data-action-label>Xóa nhiều</span></ui-button>`,
    filters: `<ui-search id="taxonomy-search" type="search" placeholder="Tìm ${title}"></ui-search><span id="taxonomy-count"></span><ui-button type="button" class="btn gray" id="taxonomy-clear-filters" hidden>Xóa tất cả lọc</ui-button>`,
  })}<div id="taxonomy-list"></div>${adminTableFooterMarkup({ summaryId: 'taxonomy-summary', pageSizeId: 'taxonomy-page-size', pageSizeLabel: `Số ${title} mỗi trang`, paginationId: 'taxonomy-pagination' })}`;
  const $ = selector => view.querySelector(selector);

  const draw = () => {
    stopSizingRows();
    const search = $('#taxonomy-search').value.trim();
    const filtered = items.filter(item => fuzzyMatch(search, getName(item))).slice().sort((a, b) => {
      const dateFor = item => isCategory ? item.createdAt : metadata[getName(item)]?.createdAt;
      return (Date.parse(dateFor(b) || '') || 0) - (Date.parse(dateFor(a) || '') || 0);
    });
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    page = Math.min(page, pages);
    $('#taxonomy-count').textContent = `${filtered.length} ${title}`;
    renderAdminActiveFilters(view, [{ selector: '#taxonomy-search', label: `Tên ${title}` }]);
    const current = filtered.slice((page - 1) * pageSize, page * pageSize);
    const reservedRows = pageSize === 10 && filtered.length ? Array.from({ length: Math.max(0, 10 - current.length) }, () => '<tr class="admin-reserved-row" aria-hidden="true"><td colspan="6"></td></tr>').join('') : '';
    $('#taxonomy-list').innerHTML = `<div class="admin-table-wrap ${filtered.length ? '' : 'is-empty'}"><table class="ui-table ui-component admin-data-table taxonomy-table ${pageSize === 10 ? 'reserved-10' : ''} ${filtered.length ? '' : 'is-empty'}"><thead><tr><th><ui-toggle type="checkbox" id="taxonomy-select-page" aria-label="Chọn ${title} trên trang"></ui-toggle></th><th>${titleCase}</th><th>Sản phẩm</th><th>Thêm lúc</th><th>Sửa lúc</th><th>Thao tác</th></tr></thead><tbody>${current.map(item => { const id = getId(item); const name = getName(item); const dates = isCategory ? item : metadata[name] || {}; return `<tr><td><ui-toggle type="checkbox" data-taxonomy-select="${escape(id)}" ${selectedIds.has(id) ? 'checked' : ''} aria-label="Chọn ${escape(name)}"></ui-toggle></td><td><strong>${escape(name)}</strong></td><td>${productCount(item)}</td><td>${formatAdminDate(dates.createdAt)}</td><td>${formatAdminDate(dates.updatedAt || dates.createdAt)}</td><td><div class="taxonomy-actions"><ui-button type="button" class="btn gray" data-taxonomy-edit="${escape(id)}">Sửa</ui-button><ui-button type="button" class="btn red" data-taxonomy-delete="${escape(id)}">Xóa</ui-button></div></td></tr>`; }).join('') || `<tr class="table-empty-row"><td colspan="6">Chưa có ${title} phù hợp.</td></tr>`}${reservedRows}</tbody></table></div>`;
    stopSizingRows = sizeReservedAdminRows($('#taxonomy-list'));
    const selectPage = $('#taxonomy-select-page');
    if (selectPage) selectPage.checked = current.length > 0 && current.every(item => selectedIds.has(getId(item)));
    $('#taxonomy-bulk-delete').disabled = selectedIds.size === 0;
    $('#taxonomy-bulk-delete').querySelector('[data-action-label]').textContent = selectedIds.size ? `Xóa nhiều (${selectedIds.size})` : 'Xóa nhiều';
    const slots = pages <= 5 ? Array.from({ length: pages }, (_, index) => index + 1) : [...new Set([1, Math.max(2, page - 1), page, Math.min(pages - 1, page + 1), pages])].sort((a, b) => a - b);
    let previous = 0;
    $('#taxonomy-pagination').innerHTML = `<ui-button class="btn gray pagination-arrow" data-taxonomy-step="-1" ${page === 1 ? 'disabled' : ''} aria-label="Trang trước">‹</ui-button>${slots.map(number => { const gap = number - previous > 1 ? '<span class="pagination-ellipsis">…</span>' : ''; previous = number; return gap + `<ui-button class="btn gray pagination-number ${number === page ? 'current' : ''}" data-taxonomy-page="${number}" ${number === page ? 'aria-current="page"' : ''}>${number}</ui-button>`; }).join('')}<ui-button class="btn gray pagination-arrow" data-taxonomy-step="1" ${page === pages ? 'disabled' : ''} aria-label="Trang sau">›</ui-button>`;
    const start = filtered.length ? (page - 1) * pageSize + 1 : 0;
    $('#taxonomy-summary').textContent = filtered.length ? `${start}–${Math.min(page * pageSize, filtered.length)} / ${filtered.length} ${title}` : `0 ${title}`;
  };

  const openForm = item => {
    const editing = Boolean(item);
    const oldName = editing ? getName(item) : '';
    const overlay = document.createElement('div');
    overlay.className = 'admin-dialog-backdrop';
    overlay.innerHTML = `<section class="admin-dialog taxonomy-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="taxonomy-editor-title"><header class="taxonomy-editor-header"><h2 id="taxonomy-editor-title">${editing ? 'Sửa' : 'Thêm'} ${title}</h2><div><ui-button type="button" class="btn gray" data-taxonomy-close>Hủy</ui-button><ui-button type="submit" form="taxonomy-editor-form" class="btn">${editing ? 'Lưu thay đổi' : `Thêm ${titleCase.toLocaleLowerCase('vi')}`}</ui-button></div></header><form id="taxonomy-editor-form" class="taxonomy-editor-form"><section class="order-editor-section"><label class="taxonomy-editor-label">Tên ${title}<ui-input name="name" value="${escape(oldName)}" maxlength="100" required autofocus></ui-input></label></section></form></section>`;
    document.body.append(overlay);
    requestAnimationFrame(() => overlay.classList.add('is-open'));
    const close = () => overlay.remove();
    overlay.querySelector('[data-taxonomy-close]').onclick = close;
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    const form = overlay.querySelector('#taxonomy-editor-form');
    form.onsubmit = async event => {
      event.preventDefault();
      const name = new FormData(form).get('name').trim();
      if (!name) return;
      if (items.some(existing => getName(existing).toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi') && getName(existing) !== oldName)) {
        await adminNotice(`Tên ${title} này đã tồn tại.`, 'Không thể lưu');
        return;
      }
      const now = new Date().toISOString();
      if (isCategory) {
        items = editing
          ? items.map(existing => String(existing.id) === String(item.id) ? { ...existing, name, updatedAt: now } : existing)
          : [...items, { id: uid(), name, createdAt: now, updatedAt: now }];
        set('categories', items);
      } else {
        if (editing) {
          items = items.map(existing => existing === oldName ? name : existing);
          const previous = metadata[oldName] || {};
          metadata = { ...metadata };
          delete metadata[oldName];
          metadata[name] = { ...(previous.createdAt ? { createdAt: previous.createdAt } : {}), updatedAt: now };
          products = products.map(product => product.brand === oldName ? { ...product, brand: name, updatedAt: now } : product);
          set('products', products);
          set('brandMetadata', metadata);
        } else {
          items = [...items, name];
          metadata = { ...metadata, [name]: { createdAt: now, updatedAt: now } };
          set('brandMetadata', metadata);
        }
        set('brands', items);
      }
      if (editing && selectedIds.delete(getId(item))) selectedIds.add(isCategory ? String(item.id) : name);
      try { await flushCloudWrites(); close(); draw(); await adminNotice(`${editing ? 'Đã cập nhật' : 'Đã thêm'} ${title} “${name}”.`); }
      catch (error) { await adminNotice(`Chưa lưu được ${title}: ${error.message || 'lỗi kết nối'}`, 'Lưu chưa thành công'); }
    };
  };

  const removeItem = async item => {
    const name = getName(item);
    if (!await adminPrompt({ title: `Xóa ${title}?`, message: `Xóa “${name}” khỏi Firebase?`, confirmLabel: `Xóa ${title}`, danger: true })) return;
    if (isCategory) {
      const id = String(item.id);
      selectedIds.delete(id);
      items = items.filter(existing => String(existing.id) !== id);
      products = products.map(product => (product.categories || []).some(categoryId => String(categoryId) === id) ? { ...product, categories: product.categories.filter(categoryId => String(categoryId) !== id), updatedAt: new Date().toISOString() } : product);
      set('products', products);
      set('categories', items);
    } else {
      selectedIds.delete(name);
      items = items.filter(existing => existing !== name);
      products = products.map(product => product.brand === name ? { ...product, brand: '', updatedAt: new Date().toISOString() } : product);
      metadata = { ...metadata };
      delete metadata[name];
      set('products', products);
      set('brands', items);
      set('brandMetadata', metadata);
    }
    try { await flushCloudWrites(); draw(); await adminNotice(`Đã xóa ${title} “${name}”.`); }
    catch (error) { await adminNotice(`Chưa xóa được ${title}: ${error.message || 'lỗi kết nối'}`, 'Xóa chưa thành công'); }
  };

  $('#taxonomy-search').oninput = () => { page = 1; draw(); };
  $('#taxonomy-page-size').onchange = () => { pageSize = Number($('#taxonomy-page-size').value) || 10; page = 1; draw(); };
  $('#taxonomy-clear-filters').onclick = () => { $('#taxonomy-search').value = ''; $('#taxonomy-page-size').value = '10'; pageSize = 10; page = 1; const select = $('#taxonomy-page-size'), wrapper = select.closest('.admin-select'); if (wrapper) { wrapper.querySelector('.admin-select-trigger span').textContent = select.options[select.selectedIndex]?.textContent || ''; wrapper.querySelectorAll('.admin-select-option').forEach((option, index) => option.setAttribute('aria-selected', String(index === select.selectedIndex))); } draw(); };
  $('#taxonomy-add').onclick = () => openForm(null);
  $('#taxonomy-bulk-delete').onclick = async () => {
    const selected = items.filter(item => selectedIds.has(getId(item)));
    if (!selected.length) return;
    if (!await adminPrompt({ title: `Xóa ${selected.length} ${title}?`, message: `Xóa ${selected.length} ${title} đã chọn? Các sản phẩm sẽ được bỏ liên kết tương ứng.`, confirmLabel: `Xóa ${selected.length} ${title}`, danger: true })) return;
    const now = new Date().toISOString();
    if (isCategory) {
      const removed = new Set(selected.map(item => String(item.id)));
      items = items.filter(item => !removed.has(String(item.id)));
      products = products.map(product => (product.categories || []).some(id => removed.has(String(id))) ? { ...product, categories: product.categories.filter(id => !removed.has(String(id))), updatedAt: now } : product);
      set('products', products);
      set('categories', items);
    } else {
      const removed = new Set(selected);
      items = items.filter(item => !removed.has(item));
      products = products.map(product => removed.has(product.brand) ? { ...product, brand: '', updatedAt: now } : product);
      metadata = Object.fromEntries(Object.entries(metadata).filter(([name]) => !removed.has(name)));
      set('products', products);
      set('brands', items);
      set('brandMetadata', metadata);
    }
    selectedIds.clear();
    try { await flushCloudWrites(); draw(); await adminNotice(`Đã xóa ${selected.length} ${title}.`); }
    catch (error) { await adminNotice(`Chưa xóa được ${title}: ${error.message || 'lỗi kết nối'}`, 'Xóa chưa thành công'); }
  };
  view.onchange = event => {
    if (event.target.id === 'taxonomy-select-page') {
      view.querySelectorAll('[data-taxonomy-select]').forEach(input => {
        if (event.target.checked) selectedIds.add(input.dataset.taxonomySelect);
        else selectedIds.delete(input.dataset.taxonomySelect);
      });
      draw();
    } else if (event.target.matches('[data-taxonomy-select]')) {
      if (event.target.checked) selectedIds.add(event.target.dataset.taxonomySelect);
      else selectedIds.delete(event.target.dataset.taxonomySelect);
      draw();
    }
  };
  view.onclick = event => {
    const edit = event.target.closest('[data-taxonomy-edit]');
    if (edit) { const item = items.find(existing => getId(existing) === edit.dataset.taxonomyEdit); if (item !== undefined) openForm(item); return; }
    const remove = event.target.closest('[data-taxonomy-delete]');
    if (remove) { const item = items.find(existing => getId(existing) === remove.dataset.taxonomyDelete); if (item !== undefined) void removeItem(item); return; }
    const step = event.target.closest('[data-taxonomy-step],[data-taxonomy-page]');
    if (step) { page = step.dataset.taxonomyPage ? Number(step.dataset.taxonomyPage) : page + Number(step.dataset.taxonomyStep); draw(); }
  };
  draw();
  registerLiveRenderer(kind, () => { items = get(kind, []); draw(); });
  registerLiveRenderer('products', () => { products = get('products', []); draw(); });
  if (!isCategory) registerLiveRenderer('brandMetadata', () => { metadata = get('brandMetadata', {}); draw(); });
}
