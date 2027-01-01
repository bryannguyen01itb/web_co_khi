const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[character]));

export function normalizeZaloUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (/^\+?[\d\s().-]+$/.test(raw)) {
    const phone = raw.replace(/\D/g, '');
    return phone ? `https://zalo.me/${phone}` : '';
  }
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw.replace(/^\/+/, '')}`;
  try {
    const url = new URL(candidate);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.')) return '';
    return url.href;
  } catch { return ''; }
}

const cartIcon = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 8H6" />
  <circle cx="10" cy="20" r="1" />
  <circle cx="18" cy="20" r="1" />
</svg>`;

function renderHeader({ cartCount, searchTerm }) {
  return `<div class="announcement">${escapeHTML(searchTerm.announcement)}</div>
    <header class="site-header">
      <div class="header-in wrap">
        <ui-button class="mobile-menu-button" type="button" data-mobile-menu-toggle aria-expanded="false" aria-label="Mở menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></ui-button>
        <a class="logo" href="index.html" aria-label="NA METAL — Trang chủ"><img src="assets/images/na-metal-logo.png?v=na-metal-square-logo-20261227-1" alt=""><span>NA METAL</span></a>
        <nav class="headnav" aria-label="Điều hướng chính">
          <a href="flash-sale.html">Khuyến mãi</a>
          <a href="section.html?type=new&amp;title=H%C3%A0ng%20m%E1%BB%9Bi%20v%E1%BB%81">Hàng mới về</a>
          <a href="search.html">Thương hiệu</a>
        </nav>
        <form class="searchbar" action="search.html">
          <svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 4.2 4.2"/></svg>
          <ui-input name="q" placeholder="Tìm kiếm sản phẩm..." value="${escapeHTML(searchTerm.query)}"></ui-input>
          <ui-button type="submit" class="search-submit" aria-label="Tìm kiếm">Tìm kiếm</ui-button>
        </form>
        <ui-button class="mobile-search-toggle" type="button" data-mobile-search-toggle aria-label="Mở tìm kiếm"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 4.2 4.2"/></svg></ui-button>
        <div class="header-actions" aria-label="Tài khoản và giỏ hàng">
          <a class="circle-btn header-favorites" href="favorites.html" aria-label="Sản phẩm yêu thích" title="Yêu thích"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 10.2-8.8 10.2S3.2 14 3.2 8.8A4.7 4.7 0 0 1 12 6a4.7 4.7 0 0 1 8.8 2.8Z"/></svg></a>
          <a class="circle-btn header-account" href="account.html" aria-label="Tài khoản" title="Tài khoản"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg></a>
          <a class="circle-btn header-cart" href="cart.html" aria-label="Giỏ hàng" title="Giỏ hàng"><span class="desktop-cart-icon">${cartIcon}<small class="desktop-cart-count">${cartCount}</small></span></a>
        </div>
      </div>
    </header>`;
}

function renderMobileMenu() {
  return `<div class="mobile-menu-backdrop" data-mobile-menu-close hidden></div>
    <nav class="mobile-menu-panel" aria-label="Điều hướng cửa hàng" hidden>
      <a href="index.html">Trang chủ</a><a href="flash-sale.html">Khuyến mãi</a>
      <a href="section.html?type=new&amp;title=H%C3%A0ng%20m%E1%BB%9Bi%20v%E1%BB%81">Hàng mới về</a>
      <a href="search.html">Thương hiệu</a><a href="favorites.html">Yêu thích</a>
      <a href="cart.html">Giỏ hàng</a><a href="account.html">Tài khoản</a>
    </nav>`;
}

function renderCategoryRail(categories) {
  const visible = categories.slice(0, 10);
  const links = visible.map(category => `<a class="cat-chip" href="category.html?id=${encodeURIComponent(category.id)}"><span>${escapeHTML(category.name)}</span></a>`).join('');
  const more = categories.length > 10 ? '<a class="cat-chip cat-chip-more" href="categories.html"><span>Xem thêm</span></a>' : '';
  return `<section class="home-showcase wrap"><aside class="category-rail">
    <div class="cats">${links}${more}</div>
  </aside><div class="showcase-ad"></div></section>`;
}

export function renderFooter(settings) {
  const rawMapUrl = String(settings.mapUrl || '').trim();
  let mapUrl = '';
  try { const parsed = new URL(rawMapUrl); const isShareLink = parsed.protocol === 'https:' && parsed.hostname === 'maps.app.goo.gl' && parsed.pathname.length > 1; const isMapsPage = parsed.protocol === 'https:' && ['www.google.com', 'maps.google.com'].includes(parsed.hostname) && parsed.pathname.startsWith('/maps'); if (isShareLink || isMapsPage) mapUrl = parsed.href; } catch {}
  const storeName = escapeHTML(settings.storeName || 'NA METAL');
  const rawAddress = String(settings.address || 'Thượng Hồng, Hải Phòng');
  const address = escapeHTML(rawAddress);
  const hotline = String(settings.hotline || '').trim();
  const phone = hotline.replace(/[^0-9+]/g, '');
  const email = String(settings.email || '').trim();
  const zaloUrl = normalizeZaloUrl(settings.zaloUrl);
  return `<footer class="footer">
    <section class="footer-newsletter wrap">
      <h2>CẬP NHẬT<br>ƯU ĐÃI<span class="footer-newsletter-mobile-break"><br></span> MỚI NHẤT</h2>
      <form class="footer-newsletter-form" id="footer-newsletter-form">
        <label class="sr-only" for="footer-newsletter-email">Email nhận tin</label>
        <label class="footer-email-field" for="footer-newsletter-email">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="m4 7 8 6 8-6"/></svg>
          <ui-input id="footer-newsletter-email" name="email" type="email" autocomplete="email" placeholder="Nhập email của bạn" required></ui-input>
        </label>
        <ui-button type="submit">Đăng ký nhận tin</ui-button>
      </form>
    </section>
    <div class="wrap footer-grid">
      <section class="footer-brand">
        <a class="footer-brand-name" href="index.html">${storeName}</a>
        <p>Dụng cụ và thiết bị kim khí phục vụ công việc mỗi ngày.</p>
        <div class="footer-payment-badges"><span>COD</span><span>VISA</span><span>CHUYỂN KHOẢN</span></div>
      </section>
      <section class="footer-links"><h2>MUA SẮM</h2>
        <a href="categories.html">Danh mục sản phẩm</a><a href="flash-sale.html">Khuyến mãi</a><a href="favorites.html">Sản phẩm yêu thích</a><a href="cart.html">Giỏ hàng</a>
      </section>
      <section class="footer-links"><h2>HỖ TRỢ</h2>
        <a href="about.html#ordering">Cách đặt hàng</a><a href="about.html#shipping">Vận chuyển</a><a href="about.html#returns">Đổi trả hàng</a><a href="about.html#feedback">Liên hệ hỗ trợ</a>
        ${phone ? `<a href="tel:${escapeHTML(phone)}">Hotline: ${escapeHTML(hotline)}</a>` : ''}
        ${email ? `<a href="mailto:${escapeHTML(email)}">${escapeHTML(email)}</a>` : ''}
      </section>
      <section class="footer-links"><h2>ĐƠN HÀNG</h2>
        <a href="order-lookup.html">Tra cứu đơn hàng</a><a href="account.html">Tài khoản</a><a href="checkout.html">Thanh toán</a><a href="about.html#payment">Phương thức thanh toán</a>
      </section>
      <section class="footer-links"><h2>THÔNG TIN</h2>
        <a href="about.html">Về NA METAL</a><a href="about.html#warranty">Bảo hành</a><a href="about.html#wholesale">Đặt hàng buôn</a><a href="about.html#wholesale-policy">Chính sách bán buôn</a>
        ${mapUrl ? `<a href="${escapeHTML(mapUrl)}" target="_blank" rel="noopener noreferrer">${address}</a>` : `<span class="footer-address">${address}</span>`}
      </section>
    </div>
    <div class="footer-bottom wrap"><span>© 2026 ${storeName} · Kim khí và dụng cụ</span><div class="footer-socials">
      ${zaloUrl ? `<a href="${escapeHTML(zaloUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Liên hệ qua Zalo">Zalo</a>` : ''}
      ${phone ? `<a href="tel:${escapeHTML(phone)}" aria-label="Gọi NA METAL"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.8 9.1 3a1.5 1.5 0 0 1 1.8.8l1.2 2.8a1.5 1.5 0 0 1-.3 1.7L10.3 10a14 14 0 0 0 3.7 3.7l1.7-1.5a1.5 1.5 0 0 1 1.7-.3l2.8 1.2a1.5 1.5 0 0 1 .8 1.8l-.8 2.5a2 2 0 0 1-2 1.4A15.2 15.2 0 0 1 5.2 5.8a2 2 0 0 1 1.4-2Z"/></svg></a>` : ''}
      ${email ? `<a href="mailto:${escapeHTML(email)}" aria-label="Gửi email cho NA METAL"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg></a>` : ''}
    </div></div>
  </footer>`;
}

export function renderContactShortcuts(settings) {
  const hotline = String(settings.hotline || '').trim();
  const phone = hotline.replace(/[^0-9+]/g, '');
  const phoneAction = hotline
    ? `<a class="contact-fab-phone is-collapsed" href="tel:${escapeHTML(phone)}" data-phone-reveal aria-expanded="false" aria-label="Hiện số hotline" title="Hiện số hotline">${phoneIcon()}<span class="contact-phone-number">${escapeHTML(hotline)}</span></a>`
    : `<span class="contact-fab-phone contact-fab-phone-disabled" aria-label="Hotline sẽ được cập nhật sau">${phoneIcon()}<span>Hotline</span></span>`;
  return `<aside class="contact-fab" aria-label="Liên hệ NA METAL">
    <a class="contact-fab-zalo" href="${escapeHTML(normalizeZaloUrl(settings.zaloUrl) || 'https://zalo.me/')}" target="_blank" rel="noopener noreferrer" aria-label="Chat qua Zalo" title="Chat qua Zalo"><span>Zalo</span></a>
    ${phoneAction}
  </aside>`;
}

function phoneIcon() {
  return `<span class="phone-disc"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.8 9.1 3a1.5 1.5 0 0 1 1.8.8l1.2 2.8a1.5 1.5 0 0 1-.3 1.7L10.3 10a14 14 0 0 0 3.7 3.7l1.7-1.5a1.5 1.5 0 0 1 1.7-.3l2.8 1.2a1.5 1.5 0 0 1 .8 1.8l-.8 2.5a2 2 0 0 1-2 1.4A15.2 15.2 0 0 1 5.2 5.8a2 2 0 0 1 1.4-2Z" /></svg></span>`;
}

function renderBottomNav(cartCount) {
  return `<nav class="bottom-nav" aria-label="Điều hướng cửa hàng">
    <a href="index.html"><b class="home-nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z"/></svg></b>Trang chủ</a>
    <a href="categories.html"><b class="categories-nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/></svg></b>Danh mục</a>
    <a href="favorites.html"><b class="favorite-nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 10.2-8.8 10.2S3.2 14 3.2 8.8A4.7 4.7 0 0 1 12 6a4.7 4.7 0 0 1 8.8 2.8Z" /></svg></b>Yêu thích</a>
    <a href="cart.html"><span class="nav-icon">${cartIcon}<i>${cartCount}</i></span>Giỏ hàng</a>
    <a href="account.html"><b class="account-nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg></b>Tài khoản</a>
  </nav>`;
}

export function renderPublicShell({ page, body, settings, categories, cartCount, query = '' }) {
  const titles = {
    categories: 'Danh mục sản phẩm',
    favorites: 'Yêu thích', search: 'Kết quả tìm kiếm', cart: 'Giỏ hàng',
    checkout: 'Thông tin đặt hàng', 'order-lookup': 'Tra cứu đơn hàng',
    about: 'Thông tin cửa hàng', account: 'Tài khoản', 'flash-sale': 'Flash Sale'
  };
  const listingPages = ['category', 'search', 'favorites', 'flash-sale', 'section'];
  const routeParams = new URLSearchParams(location.search);
  const listingTitle = page === 'search' ? 'Kết quả tìm kiếm'
    : page === 'favorites' ? 'Sản phẩm yêu thích'
    : page === 'flash-sale' ? 'Khuyến mãi'
    : page === 'section' ? routeParams.get('title') || 'Sản phẩm'
    : 'Danh mục sản phẩm';
  const main = body || (page === 'product'
    ? `<main class="wrap product-page"><div id="content"></div></main>`
    : listingPages.includes(page)
    ? `<main class="wrap collection-page">
        <div class="collection-breadcrumb"><a href="index.html">Trang chủ</a><span aria-hidden="true">›</span><span>${escapeHTML(listingTitle)}</span></div>
        <div class="collection-layout">
          <div id="collection-filter-root"></div>
          <section class="collection-results">
            <header class="collection-heading"><div><h1 class="collection-title">${escapeHTML(listingTitle)}</h1><p class="collection-result-count"></p></div><div class="collection-heading-actions"><ui-button class="mobile-filter-trigger" type="button" data-collection-filter-toggle><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10m-7 6h4"/><circle cx="8" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="12" cy="18" r="2"/></svg> Bộ lọc</ui-button><label for="collection-sort">Sắp xếp theo</label><ui-select id="collection-sort" name="sort" form="collection-filter-form"><option value="featured">Phổ biến nhất</option><option value="new">Mới nhất</option><option value="price-low">Giá tăng dần</option><option value="price-high">Giá giảm dần</option></ui-select></div></header>
            <div id="content"></div>
          </section>
        </div>
      </main>`
    : `<main class="wrap ${page === 'cart' ? 'cart-page' : ''}">
        ${page === 'cart' ? '<nav class="page-breadcrumb"><a href="index.html">Trang chủ</a><span aria-hidden="true">›</span><span>Giỏ hàng</span></nav>' : ''}
        <div class="page-title ${page === 'cart' ? 'cart-page-title' : ''}">
          ${page === 'cart'
            ? '<h1>Giỏ hàng</h1>'
            : `<nav class="page-breadcrumb"><a href="index.html">Trang chủ</a><span aria-hidden="true">›</span><span>${titles[page] || 'Thông tin cửa hàng'}</span></nav><h1>${titles[page] || 'Thông tin cửa hàng'}</h1>`}
        </div><div id="content"></div></main>`);
  const announcement = [settings.announcement || 'Kim khí chính hãng', settings.hotline ? `Hotline: ${settings.hotline}` : ''].filter(Boolean).join(' · ');
  return `${renderHeader({ cartCount, searchTerm: { announcement, query } })}
    ${renderMobileMenu()}
    ${page === 'home' ? '<div class="home-page-frame">' : ''}
    ${page === 'home' ? renderCategoryRail(categories) : ''}
    ${main}
    ${page === 'home' ? '</div>' : ''}
    ${renderFooter(settings)}
    ${renderContactShortcuts(settings)}
    ${renderBottomNav(cartCount)}
    <div class="toast"></div>`;
}
