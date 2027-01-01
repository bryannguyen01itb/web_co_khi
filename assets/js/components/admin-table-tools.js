import { createComponentElement } from './shared.js?v=ui-components-20261231-6';

export const adminActionIcons = {
  add: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg>',
  delete: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M8 6V4h4v2m-5 0 1 10h6l1-10"/><path d="M9 9v4m2-4v4"/></svg>',
  download: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v9m0 0 3-3m-3 3L7 9M4 13v3h12v-3"/></svg>',
  export: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3h8l4 4v10H4zM12 3v4h4"/><path d="M10 9v5m0 0 2-2m-2 2-2-2"/></svg>',
  power: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v7m-5-5a7 7 0 1 0 10 0"/></svg>',
  upload: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 12V3m0 0L7 6m3-3 3 3M4 12v4h12v-4"/></svg>',
};

export function adminTableToolsMarkup({ actions, filters }) {
  return `<section class="admin-table-tools">
    <div class="admin-table-action-bar" role="toolbar" aria-label="Thao tác danh sách">${actions}</div>
    <div class="admin-table-filter-panel">
      <div class="admin-table-filter-row">${filters}</div>
      <div class="admin-active-filters" data-admin-active-filters hidden></div>
    </div>
  </section>`;
}

export function adminTableFooterMarkup({ summaryId, pageSizeId, pageSizeLabel, paginationId }) {
  return `<div class="products-table-footer admin-table-footer">
    <div class="admin-table-footer-info">
      <span id="${summaryId}"></span>
    </div>
    <div id="${paginationId}" class="inline-pagination products-pagination"></div>
    <label class="admin-table-page-size">
      <span>${pageSizeLabel}</span>
      <ui-select id="${pageSizeId}" aria-label="${pageSizeLabel}">
        <option value="10" selected>10 / trang</option>
        <option value="20">20 / trang</option>
        <option value="50">50 / trang</option>
      </ui-select>
    </label>
  </div>`;
}

function updateAdminMultiFilterControl(control) {
  const selected = control.querySelectorAll('.admin-filter-option-input:checked');
  const count = control.querySelector('[data-admin-filter-count]');
  count.textContent = String(selected.length);
  count.hidden = selected.length === 0;
  control.classList.toggle('has-selection', selected.length > 0);
}

export function renderAdminMultiFilter(view, { id, label, options, onChange }) {
  const slot = view.querySelector(`[data-admin-filter-slot="${id}"]`);
  if (!slot) return;

  const control = document.createElement('div');
  control.className = 'admin-filter-dropdown';
  control.dataset.adminMultiFilter = id;
  control.dataset.filterLabel = label;

  const trigger = document.createElement('button');
  trigger.className = 'admin-filter-trigger';
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  const triggerText = document.createElement('span');
  triggerText.textContent = label;
  const count = document.createElement('span');
  count.className = 'admin-filter-count';
  count.dataset.adminFilterCount = '';
  count.hidden = true;
  const chevron = document.createElement('span');
  chevron.className = 'admin-filter-chevron';
  chevron.setAttribute('aria-hidden', 'true');
  chevron.innerHTML = '<svg viewBox="0 0 16 16" focusable="false"><path d="m4 6 4 4 4-4"/></svg>';
  trigger.append(triggerText, count, chevron);

  const menu = document.createElement('div');
  menu.id = `${id}-menu`;
  menu.className = 'admin-filter-menu';
  trigger.setAttribute('aria-controls', menu.id);
  menu.hidden = true;
  menu.setAttribute('role', 'dialog');
  const search = document.createElement('input');
  search.className = 'admin-filter-menu-search';
  search.type = 'search';
  search.placeholder = `Tìm ${label.toLocaleLowerCase('vi')}...`;
  search.setAttribute('aria-label', `Tìm ${label.toLocaleLowerCase('vi')}`);
  const optionList = document.createElement('div');
  optionList.className = 'admin-filter-options';
  const empty = document.createElement('p');
  empty.className = 'admin-filter-empty';
  empty.textContent = `Không tìm thấy ${label.toLocaleLowerCase('vi')} phù hợp.`;
  empty.hidden = true;
  const footer = document.createElement('div');
  footer.className = 'admin-filter-menu-footer';
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'admin-filter-menu-clear';
  clear.textContent = 'Bỏ chọn';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'admin-filter-menu-close';
  close.textContent = 'Đóng';
  footer.append(clear, close);
  menu.append(search, optionList, empty, footer);
  control.append(trigger, menu);
  slot.replaceWith(control);

  const normalize = value => String(value ?? '').toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const renderOptions = nextOptions => {
    const selected = new Set([...optionList.querySelectorAll('.admin-filter-option-input:checked')].map(input => input.value));
    optionList.replaceChildren();
    for (const option of nextOptions) {
      const value = String(option.value);
      const text = String(option.label);
      const item = document.createElement('label');
      item.className = 'admin-filter-option';
      const checkbox = document.createElement('input');
      checkbox.className = 'admin-filter-option-input';
      checkbox.type = 'checkbox';
      checkbox.value = value;
      checkbox.checked = selected.has(value);
      const name = document.createElement('span');
      name.textContent = text;
      item.append(checkbox, name);
      optionList.append(item);
    }
    updateAdminMultiFilterControl(control);
  };
  const filterOptions = () => {
    const query = normalize(search.value.trim());
    let visible = 0;
    for (const item of optionList.children) {
      item.hidden = query !== '' && !normalize(item.textContent).includes(query);
      if (!item.hidden) visible++;
    }
    empty.hidden = visible > 0;
  };
  const setOpen = isOpen => {
    menu.hidden = !isOpen;
    control.classList.toggle('is-open', isOpen);
    trigger.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) requestAnimationFrame(() => search.focus());
  };

  trigger.addEventListener('click', () => setOpen(menu.hidden));
  close.addEventListener('click', () => setOpen(false));
  clear.addEventListener('click', () => {
    optionList.querySelectorAll('.admin-filter-option-input').forEach(input => { input.checked = false; });
    updateAdminMultiFilterControl(control);
    onChange();
  });
  search.addEventListener('input', filterOptions);
  optionList.addEventListener('change', event => {
    if (!event.target.matches('.admin-filter-option-input')) return;
    updateAdminMultiFilterControl(control);
    onChange();
  });
  view.addEventListener('click', event => {
    if (!control.contains(event.target)) setOpen(false);
  });
  view.addEventListener('keydown', event => {
    if (event.key === 'Escape' && control.classList.contains('is-open')) {
      setOpen(false);
      trigger.focus();
    }
  });
  renderOptions(options);
  filterOptions();
}

export function updateAdminMultiFilterOptions(view, id, options) {
  const control = view.querySelector(`[data-admin-multi-filter="${id}"]`);
  const optionList = control?.querySelector('.admin-filter-options');
  if (!control || !optionList) return;

  const selected = new Set(getAdminMultiFilterValues(view, id));
  optionList.replaceChildren();
  for (const option of options) {
    const value = String(option.value);
    const item = document.createElement('label');
    item.className = 'admin-filter-option';
    const checkbox = document.createElement('input');
    checkbox.className = 'admin-filter-option-input';
    checkbox.type = 'checkbox';
    checkbox.value = value;
    checkbox.checked = selected.has(value);
    const name = document.createElement('span');
    name.textContent = String(option.label);
    item.append(checkbox, name);
    optionList.append(item);
  }
  updateAdminMultiFilterControl(control);
  control.querySelector('.admin-filter-menu-search')?.dispatchEvent(new Event('input'));
}

export function getAdminMultiFilterValues(view, id) {
  return [...view.querySelectorAll(`[data-admin-multi-filter="${id}"] .admin-filter-option-input:checked`)].map(input => input.value);
}

export function clearAdminMultiFilters(view) {
  view.querySelectorAll('.admin-filter-option-input:checked').forEach(input => { input.checked = false; });
  view.querySelectorAll('.admin-filter-dropdown').forEach(updateAdminMultiFilterControl);
}

export function renderAdminActiveFilters(view, filters) {
  const container = view.querySelector('[data-admin-active-filters]');
  if (!container) return;

  const activeFilters = filters.flatMap(({ selector, multiSelector, label }) => {
    if (multiSelector) {
      return [...view.querySelectorAll(`${multiSelector} .admin-filter-option-input:checked`)].map(input => ({
        control: input,
        label,
        value: input.closest('.admin-filter-option')?.querySelector('span')?.textContent?.trim() || input.value,
      }));
    }
    const control = view.querySelector(selector);
    if (!control?.value) return [];
    const value = control.tagName === 'SELECT'
      ? control.options[control.selectedIndex]?.textContent?.trim()
      : control.value.trim();
    return value ? [{ control, label, value }] : [];
  });

  container.replaceChildren();
  container.hidden = activeFilters.length === 0;
  const clearButton = view.querySelector('[id$="-clear-filters"]');
  if (clearButton) clearButton.hidden = activeFilters.length === 0;
  if (!activeFilters.length) return;

  const heading = document.createElement('span');
  heading.className = 'admin-active-filters-label';
  heading.textContent = 'Đang lọc';
  container.append(heading);

  for (const { control, label, value } of activeFilters) {
    const chip = createComponentElement('ui-button');
    chip.type = 'button';
    chip.classList.add('admin-filter-chip');
    chip.setAttribute('aria-label', `Bỏ lọc ${label}: ${value}`);
    const text = document.createElement('span');
    text.textContent = `${label}: ${value}`;
    const remove = document.createElement('span');
    remove.className = 'admin-filter-chip-remove';
    remove.setAttribute('aria-hidden', 'true');
    remove.textContent = '×';
    chip.append(text, remove);
    chip.addEventListener('click', () => {
      if (control.matches('.admin-filter-option-input')) control.checked = false;
      else control.value = '';
      if (control.matches('.admin-filter-option-input')) {
        updateAdminMultiFilterControl(control.closest('.admin-filter-dropdown'));
        control.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
      if (control.tagName === 'SELECT') {
        const wrapper = control.closest('.admin-select');
        const triggerLabel = wrapper?.querySelector('.admin-select-trigger span');
        if (triggerLabel) triggerLabel.textContent = control.options[control.selectedIndex]?.textContent || 'Chọn';
        wrapper?.querySelectorAll('.admin-select-option').forEach((option, index) => {
          option.setAttribute('aria-selected', String(control.options[index]?.selected));
        });
      }
      control.dispatchEvent(new Event(control.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      if (control.tagName !== 'SELECT') control.focus();
      }
    });
    container.append(chip);
  }
}
