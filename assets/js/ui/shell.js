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

function renderHeader({ cartCount, searchTerm, categories = [] }) {
  return `<div class="announcement">${escapeHTML(searchTerm.announcement)}</div>
    <header class="site-header">
      <div class="header-in wrap">
        <a class="logo" href="index.html" aria-label="NA METAL — Trang chủ"><img src="assets/images/na-metal-logo.png?v=na-metal-square-logo-20261227-1" alt=""><span>NA METAL</span></a>
        <div class="desktop-category-menu">
          <button class="desktop-category-toggle" type="button" data-category-menu-toggle aria-expanded="false" aria-controls="desktop-category-panel"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg><span>Danh mục</span><svg class="category-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg></button>
          <div class="desktop-category-panel" id="desktop-category-panel" hidden>${categories.slice(0,10).map(category => `<a href="category.html?id=${encodeURIComponent(category.id)}"><span class="desktop-category-label">${escapeHTML(category.name)}</span><span aria-hidden="true">›</span></a>`).join('')}${categories.length>10?'<a class="desktop-category-more" href="categories.html">Xem thêm<span aria-hidden="true">›</span></a>':''}</div>
        </div>
        <form class="searchbar" action="search.html">
          <svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 4.2 4.2"/></svg>
          <input name="q" placeholder="Tìm món đồ bạn đang mê..." value="${escapeHTML(searchTerm.query)}">
        </form>
        <nav class="headnav" aria-label="Điều hướng chính">
          <a href="index.html"><svg class="nav-symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></svg><span>Trang chủ</span></a>
          <a href="favorites.html"><svg class="nav-symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 10.2-8.8 10.2S3.2 14 3.2 8.8A4.7 4.7 0 0 1 12 6a4.7 4.7 0 0 1 8.8 2.8Z" /></svg><span>Yêu thích</span></a>
          <a href="cart.html"><span class="desktop-cart-icon">${cartIcon}<small class="desktop-cart-count">${cartCount}</small></span><span>Giỏ hàng</span></a>
          <a href="account.html"><svg class="nav-symbol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg><span>Tài khoản</span></a>
        </nav>
      </div>
    </header>`;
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
  let mapIsShareLink = false;
  try { const parsed = new URL(rawMapUrl); mapIsShareLink = parsed.protocol === 'https:' && parsed.hostname === 'maps.app.goo.gl' && parsed.pathname.length > 1; if (mapIsShareLink || (parsed.protocol === 'https:' && ['www.google.com', 'maps.google.com'].includes(parsed.hostname) && parsed.pathname.startsWith('/maps'))) mapUrl = parsed.href; } catch {}
  const storeName = escapeHTML(settings.storeName || 'NA METAL');
  const rawAddress = String(settings.address || 'Thượng Hồng, Hải Phòng');
  const address = escapeHTML(rawAddress);
  const sharedMapId = mapIsShareLink ? new URL(mapUrl).pathname.slice(1) : '';
  const knownSharedMapEmbeds = { '1YvyLix232TkuEf99': 'https://www.google.com/maps?q=20.8561117,106.2035378&z=16&output=embed' };
  const mapEmbedUrl = mapIsShareLink ? (knownSharedMapEmbeds[sharedMapId] || `https://www.google.com/maps?q=${encodeURIComponent(rawAddress)}&output=embed`) : mapUrl;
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
      <section class="footer-location">
        <h2>VỊ TRÍ CỬA HÀNG</h2>
        ${mapUrl ? `<iframe src="${escapeHTML(mapEmbedUrl)}" title="Bản đồ vị trí ${storeName}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>${mapIsShareLink ? `<a class="footer-map-open" href="${escapeHTML(mapUrl)}" target="_blank" rel="noopener noreferrer">Mở vị trí chính xác trên Google Maps ↗</a>` : ''}` : `<div class="footer-map-empty">Thêm link Google Maps trong Admin → Thông tin shop.</div>`}
      </section>
    </div>
    <div class="footer-bottom">© 2026 ${storeName} · Kim khí và dụng cụ</div>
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
    <a href="index.html"><b>⌂</b>Trang chủ</a>
    <a href="categories.html"><b>▦</b>Danh mục</a>
    <a href="favorites.html"><b class="favorite-nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 10.2-8.8 10.2S3.2 14 3.2 8.8A4.7 4.7 0 0 1 12 6a4.7 4.7 0 0 1 8.8 2.8Z" /></svg></b>Yêu thích</a>
    <a href="cart.html"><span class="nav-icon">${cartIcon}<i>${cartCount}</i></span>Giỏ hàng</a>
    <a href="account.html"><b class="account-nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg></b>Tài khoản</a>
  </nav>`;
}

export function renderPublicShell({ page, body, settings, categories, cartCount, query = '' }) {
  const titles = {
    favorites: 'Yêu thích', search: 'Kết quả tìm kiếm', cart: 'Giỏ hàng',
    checkout: 'Thông tin đặt hàng', 'order-lookup': 'Tra cứu đơn hàng',
    about: 'Thông tin cửa hàng', account: 'Tài khoản', 'flash-sale': 'Flash Sale'
  };
  const main = body || (page === 'product'
    ? `<main class="wrap product-page"><div id="content"></div></main>`
    : `<main class="wrap"><div class="page-title"><div class="page-title-row"><a class="page-back" href="index.html" data-back-navigation aria-label="Quay lại" title="Quay lại"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7" /></svg></a><h1>${titles[page] || 'Danh mục sản phẩm'}</h1></div><p>Chọn sản phẩm kim khí phù hợp nhu cầu của bạn.</p></div><div id="content"></div></main>`);
  const announcement = [settings.announcement || 'Kim khí chính hãng', settings.hotline ? `Hotline: ${settings.hotline}` : ''].filter(Boolean).join(' · ');
  return `${renderHeader({ cartCount, searchTerm: { announcement, query }, categories })}
    <div class="desktop-category-backdrop" data-category-menu-backdrop hidden></div>
    ${page === 'home' ? '<div class="home-page-frame">' : ''}
    ${page === 'home' ? renderCategoryRail(categories) : ''}
    ${main}
    ${page === 'home' ? '</div>' : ''}
    ${renderFooter(settings)}
    ${renderContactShortcuts(settings)}
    ${renderBottomNav(cartCount)}
    <div class="toast"></div>`;
}
