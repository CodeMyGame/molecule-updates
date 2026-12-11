import type { Table } from '../../shared/types/table.types';

/**
 * Returns a new ordered list of table IDs by moving `sourceId` into `targetId`'s slot,
 * or null if no change would occur.
 */
export function reorderIdsByDrop(
  orderedTables: readonly { id: number }[],
  sourceId: number,
  targetId: number
): number[] | null {
  if (sourceId === targetId) return null;
  const ids = orderedTables.map((t) => t.id);
  const fromIdx = ids.indexOf(sourceId);
  const toIdx = ids.indexOf(targetId);
  if (fromIdx === -1 || toIdx === -1) return null;
  const next = [...ids];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

/**
 * Moves a table earlier (-1) or later (+1) in the ordered list, returning the new ID list or null.
 */
export function moveIdByDelta(
  orderedTables: readonly { id: number }[],
  tableId: number,
  delta: -1 | 1
): number[] | null {
  const ids = orderedTables.map((t) => t.id);
  const idx = ids.indexOf(tableId);
  const targetIdx = idx + delta;
  if (idx === -1 || targetIdx < 0 || targetIdx >= ids.length) return null;
  const next = [...ids];
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

/**
 * Computes tidy non-overlapping canvas percentage coordinates for a list of tables.
 */
export function computeAutoCanvasPositions(
  tables: readonly Pick<Table, 'id'>[]
): { id: number; posX: number; posY: number }[] {
  const count = tables.length;
  if (count === 0) return [];
  const cols = count <= 4 ? Math.max(2, count) : count <= 12 ? 4 : 5;
  const xStep = cols > 1 ? Math.floor(76 / (cols - 1)) : 0;
  const xStart = cols === 1 ? 42 : 6;
  const rows = Math.ceil(count / cols);
  const yStep = rows > 1 ? Math.min(22, Math.floor(76 / (rows - 1))) : 0;
  const yStart = 6;

  return tables.map((table, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    return {
      id: table.id,
      posX: Math.max(2, Math.min(86, xStart + col * xStep)),
      posY: Math.max(2, Math.min(82, yStart + row * yStep)),
    };
  });
}

/**
 * Ensures tables displayed on the 2D floor plan canvas have valid, non-overlapping percentage
 * coordinates even when legacy seeded pixel coordinates (>92) or identical default (10,10) exist.
 */
export function resolveCanvasTablePositions(tables: readonly Table[]): Table[] {
  if (tables.length === 0) return [];
  const seenCoords = new Set<string>();
  let needsFallbackLayout = false;

  for (const t of tables) {
    if (
      !Number.isFinite(t.posX) ||
      !Number.isFinite(t.posY) ||
      t.posX < 0 ||
      t.posX > 92 ||
      t.posY < 0 ||
      t.posY > 92
    ) {
      needsFallbackLayout = true;
      break;
    }
    const key = `${Math.round(t.posX)}:${Math.round(t.posY)}`;
    if (seenCoords.has(key)) {
      needsFallbackLayout = true;
      break;
    }
    seenCoords.add(key);
  }

  if (!needsFallbackLayout) return [...tables];

  const fallbackById = new Map(
    computeAutoCanvasPositions(tables).map((p) => [p.id, p])
  );
  return tables.map((t) => {
    const fallback = fallbackById.get(t.id);
    if (!fallback) return t;
    return { ...t, posX: fallback.posX, posY: fallback.posY };
  });
}
