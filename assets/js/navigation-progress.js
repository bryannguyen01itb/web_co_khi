(() => {
  const stateKey = 'na-metal-route-progress';
  const css = document.createElement('style');
  css.textContent = `
    #na-metal-route-progress{position:fixed;top:0;left:0;width:100%;height:2px;z-index:2147483647;pointer-events:none;opacity:0;transition:opacity .18s ease}
    #na-metal-route-progress span{display:block;position:absolute;top:0;left:-32%;width:32%;height:100%;background:#7b42c1;box-shadow:0 0 8px #9b6be0;transform:translateX(0);animation:na-metal-route-progress-run 1.15s ease-in-out infinite}
    html.na-metal-route-pending #na-metal-route-progress{opacity:1}
    @keyframes na-metal-route-progress-run{0%{left:-32%}100%{left:100%}}
    @media(prefers-reduced-motion:reduce){#na-metal-route-progress span{animation-duration:2.4s}}
  `;
  document.head.append(css);
  const bar = document.createElement('div');
  bar.id = 'na-metal-route-progress';
  bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = '<span></span>';
  document.documentElement.append(bar);

  let doneTimer;
  const start = () => document.documentElement.classList.add('na-metal-route-pending');
  const finish = () => {
    if (!document.documentElement.classList.contains('na-metal-route-pending')) return;
    sessionStorage.removeItem(stateKey);
    const line = bar.firstElementChild;
    line.style.animation = 'none';
    line.style.left = '0';
    line.style.width = '100%';
    clearTimeout(doneTimer);
    doneTimer = setTimeout(() => document.documentElement.classList.remove('na-metal-route-pending'), 180);
  };

  try {
    if (sessionStorage.getItem(stateKey) === '1') start();
  } catch {}

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
    try { sessionStorage.setItem(stateKey, '1'); } catch {}
    start();
  }, true);

  window.addEventListener('app:ready', finish);
  window.addEventListener('error', finish);
  window.addEventListener('unhandledrejection', finish);
  window.addEventListener('pageshow', event => { if (event.persisted) finish(); });
})();
