const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[character]));

const cartIcon = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 8H6" />
  <circle cx="10" cy="20" r="1" />
  <circle cx="18" cy="20" r="1" />
</svg>`;

function renderHeader({ cartCount, searchTerm }) {
  return `<div class="announcement">${escapeHTML(searchTerm.announcement)}</div>
    <header class="site-header">
      <div class="header-in wrap">
        <a class="logo" href="index.html">NA METAL<b>.</b></a>
        <form class="searchbar" action="search.html">
          <span>⌕</span>
          <input name="q" placeholder="Tìm món đồ bạn đang mê..." value="${escapeHTML(searchTerm.query)}">
        </form>
        <nav class="headnav" aria-label="Điều hướng chính">
          <a href="index.html"><svg class="nav-symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></svg><span>Trang chủ</span></a>
          <a href="categories.html"><svg class="nav-symbol" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" /></svg><span>Danh mục</span></a>
          <a href="favorites.html"><svg class="nav-symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 10.2-8.8 10.2S3.2 14 3.2 8.8A4.7 4.7 0 0 1 12 6a4.7 4.7 0 0 1 8.8 2.8Z" /></svg><span>Yêu thích</span></a>
          <a href="cart.html"><span class="desktop-cart-icon">${cartIcon}<small class="desktop-cart-count">${cartCount}</small></span><span>Giỏ hàng</span></a>
          <a href="account.html"><svg class="nav-symbol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg><span>Tài khoản</span></a>
        </nav>
      </div>
    </header>`;
}

function renderCategoryRail(categories) {
  const links = categories.map(category => `<a class="cat-chip" href="category.html?id=${encodeURIComponent(category.id)}"><span>${escapeHTML(category.name)}</span></a>`).join('');
  return `<div class="category-rail"><div class="wrap">
    <button class="category-page-arrow" data-category-step="-1" aria-label="Danh mục trước">«</button>
    <div class="cats">${links}</div>
    <button class="category-page-arrow" data-category-step="1" aria-label="Danh mục tiếp theo">»</button>
  </div></div>`;
}

function renderFooter(settings) {
  const storeName = escapeHTML(settings.storeName || 'NA METAL');
  const address = escapeHTML(settings.address || 'Thượng Hồng, Hải Phòng');
  const hotline = String(settings.hotline || '').trim();
  const phone = hotline.replace(/[^0-9+]/g, '');
  const email = String(settings.email || '').trim();
  return `<footer class="footer">
    <div class="wrap footer-grid">
      <section class="footer-contact">
        <h2>THÔNG TIN LIÊN HỆ</h2>
        <h3>${storeName}</h3>
        <p><span class="footer-contact-icon">⌂</span><span class="footer-value">Địa chỉ: ${address}</span></p>
        ${hotline ? `<p><span class="footer-contact-icon">☎</span><span class="footer-value">Hotline: <a href="tel:${escapeHTML(phone)}">${escapeHTML(hotline)}</a></span></p>` : ''}
        ${email ? `<p><span class="footer-contact-icon">✉</span><span class="footer-value">Email: <a href="mailto:${escapeHTML(email)}">${escapeHTML(email)}</a></span></p>` : ''}
      </section>
      <section class="footer-links">
        <h2>CHÍNH SÁCH</h2>
        <a href="about.html#returns">› Đổi trả hàng</a>
        <a href="about.html#wholesale">› Đặt hàng buôn</a>
        <a href="about.html#wholesale-policy">› Chính sách bán buôn</a>
        <a href="about.html#feedback">› Đóng góp ý kiến</a>
      </section>
    </div>
    <div class="footer-bottom">© 2026 ${storeName} · Kim khí và dụng cụ</div>
  </footer>`;
}

function renderContactShortcuts(settings) {
  const hotline = String(settings.hotline || '').trim();
  const phone = hotline.replace(/[^0-9+]/g, '');
  const phoneAction = hotline
    ? `<a class="contact-fab-phone is-collapsed" href="tel:${escapeHTML(phone)}" data-phone-reveal aria-expanded="false" aria-label="Hiện số hotline" title="Hiện số hotline">${phoneIcon()}<span class="contact-phone-number">${escapeHTML(hotline)}</span></a>`
    : `<span class="contact-fab-phone contact-fab-phone-disabled" aria-label="Hotline sẽ được cập nhật sau">${phoneIcon()}<span>Hotline</span></span>`;
  return `<aside class="contact-fab" aria-label="Liên hệ NA METAL">
    <a class="contact-fab-zalo" href="${escapeHTML(settings.zaloUrl || 'https://zalo.me/')}" target="_blank" rel="noopener" aria-label="Chat qua Zalo" title="Chat qua Zalo"><span>Zalo</span></a>
    ${phoneAction}
  </aside>`;
}

function phoneIcon() {
  return `<span class="phone-disc"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.8 9.1 3a1.5 1.5 0 0 1 1.8.8l1.2 2.8a1.5 1.5 0 0 1-.3 1.7L10.3 10a14 14 0 0 0 3.7 3.7l1.7-1.5a1.5 1.5 0 0 1 1.7-.3l2.8 1.2a1.5 1.5 0 0 1 .8 1.8l-.8 2.5a2 2 0 0 1-2 1.4A15.2 15.2 0 0 1 5.2 5.8a2 2 0 0 1 1.4-2Z" /></svg></span>`;
}

function renderBottomNav(cartCount) {
  return `<nav class="bottom-nav" aria-label="Điều hướng cửa hàng">
    <a href="index.html"><b>⌂</b>Trang chủ</a>
    <a href="categories.html"><b>▦</b>Danh mục</a>
    <a href="favorites.html"><b>☆</b>Yêu thích</a>
    <a href="cart.html"><span class="nav-icon">${cartIcon}<i>${cartCount}</i></span>Giỏ hàng</a>
    <a href="account.html"><b class="account-nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg></b>Tài khoản</a>
  </nav>`;
}

export function renderPublicShell({ page, body, settings, categories, cartCount, query = '' }) {
  const titles = {
    favorites: 'Yêu thích', search: 'Kết quả tìm kiếm', cart: 'Giỏ hàng',
    checkout: 'Thông tin đặt hàng', 'order-lookup': 'Tra cứu đơn hàng',
    about: 'Thông tin cửa hàng', account: 'Tài khoản'
  };
  const main = body || (page === 'product'
    ? `<main class="wrap product-page"><div id="content"></div></main>`
    : `<main class="wrap"><div class="page-title"><h1>${titles[page] || 'Danh mục sản phẩm'}</h1><p>Chọn sản phẩm kim khí phù hợp nhu cầu của bạn.</p></div><div id="content"></div></main>`);
  const announcement = [settings.announcement || 'Kim khí chính hãng', settings.hotline ? `Hotline: ${settings.hotline}` : ''].filter(Boolean).join(' · ');
  return `${renderHeader({ cartCount, searchTerm: { announcement, query } })}
    ${page === 'home' ? renderCategoryRail(categories) : ''}
    ${main}
    ${renderFooter(settings)}
    ${renderContactShortcuts(settings)}
    ${renderBottomNav(cartCount)}
    <div class="toast"></div>`;
}
