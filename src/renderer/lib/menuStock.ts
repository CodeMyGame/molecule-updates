export interface StockCheckableItem {
  isAvailable?: boolean;
  stockQuantity?: number | null;
  lowStockThreshold?: number;
}

export function hasLimitedStock(item: StockCheckableItem): boolean {
  return item.stockQuantity !== null && item.stockQuantity !== undefined;
}

export function isItemOutOfStock(item: StockCheckableItem): boolean {
  if (item.isAvailable === false) return true;
  return hasLimitedStock(item) && Number(item.stockQuantity) <= 0;
}

export function isItemLowStock(item: StockCheckableItem): boolean {
  if (!hasLimitedStock(item)) return false;
  const threshold = item.lowStockThreshold ?? 5;
  return Number(item.stockQuantity) < threshold;
}

export function getUnsentQtyForMenuItem(
  cart: { menuItem: { id: number }; quantity: number }[],
  syncedItemCount: number,
  syncedQuantities: number[],
  menuItemId: number,
): number {
  let total = 0;
  for (let i = 0; i < cart.length; i++) {
    if (cart[i].menuItem.id !== menuItemId) continue;
    if (i < syncedItemCount) {
      total += Math.max(0, cart[i].quantity - (syncedQuantities[i] ?? cart[i].quantity));
    } else {
      total += cart[i].quantity;
    }
  }
  return total;
}

export function validateLimitedStock(
  stockStr: string,
  thresholdStr: string,
): { valid: boolean; stockQuantity?: number; lowStockThreshold?: number; error?: 'invalid' | 'threshold' } {
  const trimmedStock = stockStr.trim();
  if (trimmedStock === '') {
    return { valid: false, error: 'invalid' };
  }
  const stockNum = Number(trimmedStock);
  if (!Number.isFinite(stockNum) || stockNum < 0) {
    return { valid: false, error: 'invalid' };
  }
  const stockQuantity = Math.floor(stockNum);

  const trimmedThreshold = thresholdStr.trim();
  const thresholdNum = trimmedThreshold === '' ? 5 : Number(trimmedThreshold);
  if (!Number.isFinite(thresholdNum) || thresholdNum < 0) {
    return { valid: false, error: 'invalid' };
  }
  const lowStockThreshold = Math.floor(thresholdNum);

  if (stockQuantity <= lowStockThreshold) {
    return { valid: false, error: 'threshold' };
  }

  return { valid: true, stockQuantity, lowStockThreshold };
}
