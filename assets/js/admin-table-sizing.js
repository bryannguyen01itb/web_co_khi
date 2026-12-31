export function sizeReservedAdminRows(container) {
  const wrap = container.querySelector('.admin-table-wrap');
  const table = wrap?.querySelector('.admin-data-table.reserved-10');
  const body = table?.tBodies[0];
  if (!wrap || !table || !body) return () => {};
  const rows = [...body.rows];
  if (rows.length !== 10) return () => {};

  const fitRows = () => {
    table.style.height = `${wrap.clientHeight}px`;
    const availableHeight = Math.max(0, wrap.clientHeight - (table.tHead?.getBoundingClientRect().height || 0));
    const rowHeight = `${availableHeight / rows.length}px`;
    rows.forEach(row => { row.style.height = rowHeight; });
  };
  const observer = new ResizeObserver(fitRows);
  observer.observe(wrap);
  fitRows();
  return () => observer.disconnect();
}
