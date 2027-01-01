export function buildSimpleReceiptText(rest: any, order: any): string {
  const name = rest?.name || 'Restaurant';
  const lines = [
    name.toUpperCase(),
    rest?.address || '',
    rest?.gstin ? `GSTIN: ${rest.gstin}` : '',
    '--------------------------------',
    `Bill: #${order.orderNumber}${order.tableName ? `  Table: ${order.tableName}` : ''}`,
    '--------------------------------',
    ...(order.items ?? []).map((it: any) => {
      const amt = ((it.total ?? it.unitPrice * it.quantity) / 100).toFixed(2);
      return `${it.quantity}x ${it.name}   Rs.${amt}`;
    }),
    '--------------------------------',
    `Subtotal: Rs.${((order.subtotal ?? 0) / 100).toFixed(2)}`,
    ...(order.discountAmount > 0 ? [`Discount: -Rs.${(order.discountAmount / 100).toFixed(2)}`] : []),
    `Tax:      Rs.${((order.taxAmount ?? 0) / 100).toFixed(2)}`,
    `TOTAL:    Rs.${((order.grandTotal ?? 0) / 100).toFixed(2)}`,
    '--------------------------------',
    'Thank you! Visit Again.',
  ].filter(Boolean);
  return lines.join('\n');
}
