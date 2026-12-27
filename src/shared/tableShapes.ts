export type TableShape =
  | 'rectangle'
  | 'square'
  | 'round'
  | 'oval'
  | 'hexagon'
  | 'couple'
  | 'banquet'
  | 'sofa'
  | 'double_booth'
  | 'l_sofa'
  | 'u_booth'
  | 'bar';

export interface TableShapeDimensions {
  width: number;
  height: number;
}

export interface TableShapeDef {
  value: TableShape;
  labelKey: string;
  label: string;
  /** Exact pixel footprint for flat Classic cards in Canvas view */
  classicSize: TableShapeDimensions;
  /** Exact pixel footprint for architectural top-down Realistic furniture in Canvas view */
  realisticSize: TableShapeDimensions;
}

export const TABLE_SHAPES: TableShapeDef[] = [
  {
    value: 'rectangle',
    labelKey: 'tables.shapeRectangle',
    label: 'Rectangle',
    classicSize: { width: 146, height: 86 },
    realisticSize: { width: 172, height: 124 },
  },
  {
    value: 'square',
    labelKey: 'tables.shapeSquare',
    label: 'Square',
    classicSize: { width: 112, height: 112 },
    realisticSize: { width: 136, height: 136 },
  },
  {
    value: 'round',
    labelKey: 'tables.shapeRound',
    label: 'Round',
    classicSize: { width: 116, height: 116 },
    realisticSize: { width: 142, height: 142 },
  },
  {
    value: 'oval',
    labelKey: 'tables.shapeOval',
    label: 'Oval',
    classicSize: { width: 162, height: 94 },
    realisticSize: { width: 184, height: 126 },
  },
  {
    value: 'hexagon',
    labelKey: 'tables.shapeHexagon',
    label: 'Hexagon',
    classicSize: { width: 124, height: 114 },
    realisticSize: { width: 152, height: 144 },
  },
  {
    value: 'couple',
    labelKey: 'tables.shapeCouple',
    label: 'Couple',
    classicSize: { width: 128, height: 84 },
    realisticSize: { width: 148, height: 100 },
  },
  {
    value: 'banquet',
    labelKey: 'tables.shapeBanquet',
    label: 'Banquet',
    classicSize: { width: 210, height: 92 },
    realisticSize: { width: 232, height: 126 },
  },
  {
    value: 'sofa',
    labelKey: 'tables.shapeSofa',
    label: 'Sofa',
    classicSize: { width: 178, height: 96 },
    realisticSize: { width: 196, height: 132 },
  },
  {
    value: 'double_booth',
    labelKey: 'tables.shapeBooth',
    label: 'Booth',
    classicSize: { width: 178, height: 112 },
    realisticSize: { width: 184, height: 146 },
  },
  {
    value: 'l_sofa',
    labelKey: 'tables.shapeLSofa',
    label: 'L-Sofa',
    classicSize: { width: 162, height: 120 },
    realisticSize: { width: 188, height: 142 },
  },
  {
    value: 'u_booth',
    labelKey: 'tables.shapeUBooth',
    label: 'U-Booth',
    classicSize: { width: 182, height: 122 },
    realisticSize: { width: 204, height: 144 },
  },
  {
    value: 'bar',
    labelKey: 'tables.shapeBar',
    label: 'Bar',
    classicSize: { width: 200, height: 74 },
    realisticSize: { width: 220, height: 108 },
  },
];

export function normalizeTableShape(raw?: string | null): TableShape {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'round' || v === 'circle') return 'round';
  if (v === 'square') return 'square';
  if (v === 'oval' || v === 'ellipse' || v === 'pill') return 'oval';
  if (v === 'hexagon' || v === 'hex') return 'hexagon';
  if (v === 'couple' || v === 'bistro' || v === 'two_seater') return 'couple';
  if (v === 'banquet' || v === 'long' || v === 'family') return 'banquet';
  if (v === 'double_booth' || v === 'booth' || v === 'diner_booth') return 'double_booth';
  if (v === 'l_sofa' || v === 'corner_sofa' || v === 'l-sofa') return 'l_sofa';
  if (v === 'u_booth' || v === 'u_sofa' || v === 'vip_booth' || v === 'u-booth') return 'u_booth';
  if (v === 'sofa' || v === 'lounge') return 'sofa';
  if (v === 'bar' || v === 'counter') return 'bar';
  return 'rectangle';
}

export function getTableShapeDef(raw?: string | null): TableShapeDef {
  const normalized = normalizeTableShape(raw);
  return TABLE_SHAPES.find((s) => s.value === normalized) ?? TABLE_SHAPES[0];
}

export function getCanvasTableSize(
  raw?: string | null,
  realistic = false,
): TableShapeDimensions {
  const def = getTableShapeDef(raw);
  return realistic ? def.realisticSize : def.classicSize;
}
