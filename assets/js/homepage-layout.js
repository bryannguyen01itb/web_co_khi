const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

export function renderHomepageLayout({ products, categories, brands, productSections }) {
  const brandItems = brands.length
    ? brands.slice(0, 5)
    : ['DỤNG CỤ CẦM TAY', 'THIẾT BỊ XƯỞNG', 'VẬT TƯ CƠ KHÍ', 'NA METAL'];
  const categoryItems = categories.slice(0, 4).map(category => {
    const product = products.find(item => (item.categories || []).includes(category.id));
    const count = products.filter(item => (item.categories || []).includes(category.id)).length;
    return `<a class="home-category-card" href="category.html?id=${encodeURIComponent(category.id)}">
      ${product?.image ? `<img src="${escapeHTML(product.image)}" alt="" loading="lazy">` : ''}
      <span class="home-category-card-copy"><strong>${escapeHTML(category.name)}</strong><small>${count} sản phẩm <b aria-hidden="true">↗</b></small></span>
    </a>`;
  }).join('');
  return `<div class="home-brand-strip" aria-label="Thương hiệu và ngành hàng">
      <div class="home-brand-strip-in">${brandItems.map(brand => `<span>${escapeHTML(brand)}</span>`).join('')}</div>
    </div>
    <div class="home-product-sections">${productSections}</div>
    ${categoryItems ? `<section class="home-category-section">
      <h2>MUA THEO DANH MỤC</h2>
      <div class="home-category-grid">${categoryItems}</div>
      <a class="home-outline-button" href="categories.html">Xem tất cả danh mục <span aria-hidden="true">↗</span></a>
    </section>` : ''}`;
}
