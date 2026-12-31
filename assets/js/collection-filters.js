import { createComponentElement } from './components/storefront.js?v=ui-components-20261231-6';

const productPrice = product => { const original=Number(product.price||0),sale=Number(product.salePrice||0);return product.saleEnabled&&sale>0&&sale<original?sale:original };

const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

export function renderCollectionFilters({ page, categories, brands, products, params }) {
  const categorySelection = params.getAll('filterCategory');
  const selectedCategories = categorySelection.length
    ? categorySelection
    : page === 'category' && params.get('id') ? [params.get('id')] : [];
  const selectedBrands = params.getAll('filterBrand');
  // Keep the price filter independent from the current catalog so shoppers can
  // enter any useful range, including prices below the cheapest listed item.
  const min = 0;
  const max = 50000000;
  const currentMin = Number(params.get('minPrice') ?? min);
  const currentMax = Number(params.get('maxPrice') ?? max);
  const formatPrice = value => new Intl.NumberFormat('vi-VN').format(Math.min(Math.max(Number(value) || 0, min), max));
  const action = ({ search: 'search.html', category: 'category.html', favorites: 'favorites.html', 'flash-sale': 'flash-sale.html', section: 'section.html' })[page] || 'category.html';
  const carry = page === 'search'
    ? `<ui-input type="hidden" name="q" value="${escapeHTML(params.get('q') || '')}"></ui-input>`
    : page === 'category'
      ? `<ui-input type="hidden" name="id" value="${escapeHTML(params.get('id') || '')}"></ui-input>`
      : page === 'section'
        ? `<ui-input type="hidden" name="type" value="${escapeHTML(params.get('type') || '')}"></ui-input><ui-input type="hidden" name="title" value="${escapeHTML(params.get('title') || '')}"></ui-input>`
        : '';
  const clearParams = new URLSearchParams();
  if (page === 'search' && params.get('q')) clearParams.set('q', params.get('q'));
  if (page === 'category' && params.get('id')) clearParams.set('id', params.get('id'));
  if (page === 'section') {
    if (params.get('type')) clearParams.set('type', params.get('type'));
    if (params.get('title')) clearParams.set('title', params.get('title'));
  }
  const clearHref = clearParams.size ? `${action}?${clearParams.toString()}` : action;
  const categoryOptions = categories.map(category => {
    const count = products.filter(product => (product.categories || []).includes(category.id)).length;
    return `<label class="collection-filter-option"><ui-toggle type="checkbox" name="filterCategory" value="${escapeHTML(category.id)}" ${selectedCategories.includes(String(category.id)) ? 'checked' : ''}></ui-toggle><span>${escapeHTML(category.name)}</span><small>${count}</small></label>`;
  }).join('');
  const brandOptions = brands.map(brand => {
    const count = products.filter(product => String(product.brand || '') === String(brand)).length;
    return `<label class="collection-filter-option"><ui-toggle type="checkbox" name="filterBrand" value="${escapeHTML(brand)}" ${selectedBrands.includes(String(brand)) ? 'checked' : ''}></ui-toggle><span>${escapeHTML(brand)}</span><small>${count}</small></label>`;
  }).join('');

  return `<div class="collection-filter-backdrop" data-collection-filter-close hidden></div>
    <aside class="collection-filter-panel" id="collection-filter-panel" aria-label="Bộ lọc sản phẩm">
      <form action="${action}" method="get" id="collection-filter-form">
        ${carry}<ui-input type="hidden" name="allCategories" value="1"></ui-input>
        <header class="collection-filter-heading"><h2>Filters</h2><ui-button type="button" data-collection-filter-close aria-label="Đóng bộ lọc">×</ui-button></header>
        <section class="collection-filter-group"><h3>Danh mục</h3><div class="collection-filter-options">${categoryOptions || '<p>Chưa có danh mục.</p>'}</div></section>
        <section class="collection-filter-group"><h3>Thương hiệu</h3><div class="collection-filter-options">${brandOptions || '<p>Chưa có thương hiệu.</p>'}</div></section>
        <section class="collection-filter-group collection-price-group"><h3>Giá tiền</h3>
          <div class="collection-price-range"><ui-input type="range" id="filter-min-range" min="${min}" max="${max}" step="10000" value="${Math.min(Math.max(currentMin, min), max)}" aria-label="Giá thấp nhất"></ui-input><ui-input type="range" id="filter-max-range" min="${min}" max="${max}" step="10000" value="${Math.min(Math.max(currentMax, min), max)}" aria-label="Giá cao nhất"></ui-input></div>
          <div class="collection-price-fields"><label><span>Từ</span><ui-input type="text" inputmode="numeric" autocomplete="off" name="minPrice" id="filter-min-price" value="${formatPrice(currentMin)}"></ui-input></label><label><span>Đến</span><ui-input type="text" inputmode="numeric" autocomplete="off" name="maxPrice" id="filter-max-price" value="${formatPrice(currentMax)}"></ui-input></label></div>
        </section>
        <ui-button class="collection-filter-apply" type="submit">Apply Filter</ui-button>
        <a class="collection-filter-clear" href="${clearHref}">Xóa bộ lọc</a>
      </form>
    </aside>`;
}

export function applyCollectionFilters(products, params) {
  const categories = params.getAll('filterCategory');
  const brands = params.getAll('filterBrand');
  const min = params.has('minPrice') ? Number(params.get('minPrice')) : null;
  const max = params.has('maxPrice') ? Number(params.get('maxPrice')) : null;
  return products.filter(product => {
    const price = productPrice(product);
    if (categories.length && !categories.some(category => (product.categories || []).includes(category))) return false;
    if (brands.length && !brands.includes(String(product.brand || ''))) return false;
    if (min !== null && Number.isFinite(min) && price < min) return false;
    if (max !== null && Number.isFinite(max) && price > max) return false;
    return true;
  });
}

export function sortCollectionProducts(products, sort) {
  const result = products.slice();
  if (sort === 'new') return result.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  if (sort === 'price-low') return result.sort((a, b) => productPrice(a) - productPrice(b));
  if (sort === 'price-high') return result.sort((a, b) => productPrice(b) - productPrice(a));
  return result.sort((a, b) => Number(b.sold || 0) - Number(a.sold || 0));
}

export function bindCollectionFilterControls() {
  const parsePrice = value => Number(String(value ?? '').replace(/\D/g, '')) || 0;
  document.querySelectorAll('#collection-sort').forEach(select => {
    if (select.dataset.customized) return;
    select.dataset.customized = 'true';
    const wrapper = document.createElement('div');
    wrapper.className = 'collection-sort-control';
    const button = createComponentElement('ui-button');
    button.type = 'button';
    button.classList.add('collection-sort-button');
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    const menu = document.createElement('div');
    menu.className = 'collection-sort-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;
    const draw = () => {
      const active = select.value;
      button.textContent = select.selectedOptions[0]?.textContent || 'Sắp xếp';
      menu.innerHTML = [...select.options].map(option => `<ui-button type="button" class="collection-sort-option${option.value === active ? ' is-selected' : ''}" role="option" aria-selected="${option.value === active}" data-sort-value="${escapeHTML(option.value)}">${escapeHTML(option.textContent)}</ui-button>`).join('');
    };
    draw();
    select.classList.add('collection-sort-native');
    select.insertAdjacentElement('afterend', wrapper);
    wrapper.append(button, menu);
    button.addEventListener('click', () => {
      const open = menu.hidden;
      document.querySelectorAll('.collection-sort-menu').forEach(item => { item.hidden = true; });
      document.querySelectorAll('.collection-sort-button').forEach(item => item.setAttribute('aria-expanded', 'false'));
      menu.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
    });
    menu.addEventListener('click', event => {
      const option = event.target.closest('[data-sort-value]');
      if (!option) return;
      select.value = option.dataset.sortValue;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      draw();
      menu.hidden = true;
      button.setAttribute('aria-expanded', 'false');
    });
  });
  document.addEventListener('click', event => {
    if (event.target.closest('[data-collection-filter-toggle]')) {
      document.body.classList.add('collection-filters-open');
      return;
    }
    if (event.target.closest('[data-collection-filter-close]')) document.body.classList.remove('collection-filters-open');
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    document.body.classList.remove('collection-filters-open');
    document.querySelectorAll('.collection-sort-menu').forEach(menu => { menu.hidden = true; });
    document.querySelectorAll('.collection-sort-button').forEach(button => button.setAttribute('aria-expanded', 'false'));
  });
  document.addEventListener('click', event => {
    if (event.target.closest('.collection-sort-control')) return;
    document.querySelectorAll('.collection-sort-menu').forEach(menu => { menu.hidden = true; });
    document.querySelectorAll('.collection-sort-button').forEach(button => button.setAttribute('aria-expanded', 'false'));
  });
  document.addEventListener('change', event => {
    const sort = event.target.closest('#collection-sort');
    if (sort) {
      const params = new URLSearchParams(location.search);
      params.set('sort', sort.value);
      location.search = params.toString();
      return;
    }
    const range = event.target.closest('#filter-min-range, #filter-max-range');
    if (!range) return;
    const minRange = document.querySelector('#filter-min-range');
    const maxRange = document.querySelector('#filter-max-range');
    const minField = document.querySelector('#filter-min-price');
    const maxField = document.querySelector('#filter-max-price');
    if (!minRange || !maxRange || !minField || !maxField) return;
    if (Number(minRange.value) > Number(maxRange.value)) {
      if (range === minRange) maxRange.value = minRange.value;
      else minRange.value = maxRange.value;
    }
    minField.value = new Intl.NumberFormat('vi-VN').format(Number(minRange.value));
    maxField.value = new Intl.NumberFormat('vi-VN').format(Number(maxRange.value));
  });
  document.addEventListener('input', event => {
    const field = event.target.closest('#filter-min-price, #filter-max-price');
    if (!field) return;
    const digits = field.value.replace(/\D/g, '').slice(0, 10);
    const value = Math.min(Number(digits) || 0, 50000000);
    field.value = new Intl.NumberFormat('vi-VN').format(value);
    const range = document.querySelector(field.id === 'filter-min-price' ? '#filter-min-range' : '#filter-max-range');
    if (range) range.value = String(value);
  });
  document.addEventListener('submit', event => {
    if (event.target.id !== 'collection-filter-form') return;
    for (const id of ['filter-min-price', 'filter-max-price']) {
      const field = document.getElementById(id);
      if (field) field.value = String(Math.min(parsePrice(field.value), 50000000));
    }
  }, true);
}
