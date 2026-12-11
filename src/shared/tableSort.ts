export interface SortableTable {
  name?: string | null;
  isPinned?: boolean;
  sortOrder?: number | null;
}

/**
 * Compares tables by pinned status first, then explicit custom sortOrder (when set),
 * falling back to natural numeric-aware alphabetical order (e.g. T1, T2, T10).
 */
export function compareTables(a: SortableTable, b: SortableTable): number {
  if (!!a.isPinned !== !!b.isPinned) {
    return (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
  }
  const aHasOrder = typeof a.sortOrder === 'number';
  const bHasOrder = typeof b.sortOrder === 'number';
  if (aHasOrder && bHasOrder && a.sortOrder !== b.sortOrder) {
    return a.sortOrder! - b.sortOrder!;
  }
  if (aHasOrder !== bHasOrder) {
    return aHasOrder ? -1 : 1;
  }
  return (a.name || '').localeCompare(b.name || '', undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}
