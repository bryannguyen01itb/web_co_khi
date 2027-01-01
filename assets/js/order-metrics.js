const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const PACKAGING_FEE = 2000;

export const orderItemTotals = item => {
  const quantity = Math.max(1, number(item.quantity) || 1);
  const comboQuantity = Math.max(1, number(item.comboQuantity) || 1);
  const stockQuantity = number(item.stockQuantity);
  const units = item.comboQuantity != null
    ? quantity * comboQuantity
    : stockQuantity > 0 ? stockQuantity : quantity;
  const unitSale = number(item.unitPrice ?? item.price);
  const unitCost = number(item.costPrice);

  return {
    quantity,
    units,
    sale: unitSale * quantity,
    cost: unitCost * units
  };
};

export const orderBreakdown = order => {
  const items = Array.isArray(order.items) ? order.items : [];
  const shipping = number(order.shippingFee);

  if (!items.length) {
    const sale = number(order.subtotal ?? Math.max(0, number(order.total) - shipping));
    return {
      sale,
      cost: 0,
      shipping,
      packagingFee: PACKAGING_FEE,
      net: sale - shipping - PACKAGING_FEE,
      hasSale: false
    };
  }

  const totals = items.reduce((sum, item) => {
    const itemTotals = orderItemTotals(item);
    const salePrice = number(item.unitPrice ?? item.price);
    const regularPrice = number(item.regularPrice ?? salePrice);

    sum.sale += itemTotals.sale;
    sum.cost += itemTotals.cost;
    sum.hasSale ||= item.wasSale === true || (item.wasSale == null && regularPrice > salePrice);
    return sum;
  }, { sale: 0, cost: 0, hasSale: false });

  return {
    ...totals,
    shipping,
    packagingFee: PACKAGING_FEE,
    net: totals.sale - totals.cost - shipping - PACKAGING_FEE
  };
};

export const completedProductSales = orders => {
  const sales = new Map();
  for (const order of Array.isArray(orders) ? orders : []) {
    if (order?.status !== 'completed') continue;
    for (const item of Array.isArray(order.items) ? order.items : []) {
      const productId = String(item.productId ?? '').trim();
      if (!productId) continue;
      sales.set(productId, (sales.get(productId) || 0) + orderItemTotals(item).units);
    }
  }
  return sales;
};
