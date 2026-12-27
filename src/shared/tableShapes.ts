export type TableShape =
  | 'rectangle'
  | 'square'
  | 'round'
  | 'oval'
  | 'hexagon'
  | 'octagon'
  | 'diamond'
  | 'triangle'
  | 'trapezoid'
  | 'semicircle'
  | 'couple'
  | 'banquet'
  | 'l_table'
  | 'u_table'
  | 'sofa'
  | 'double_booth'
  | 'l_sofa'
  | 'u_booth'
  | 'round_booth'
  | 'bar'
  | 'curved_bar'
  | 'high_top'
  | 'picnic'
  | 'cabana';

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
    value: 'octagon',
    labelKey: 'tables.shapeOctagon',
    label: 'Octagon',
    classicSize: { width: 124, height: 124 },
    realisticSize: { width: 156, height: 156 },
  },
  {
    value: 'diamond',
    labelKey: 'tables.shapeDiamond',
    label: 'Diamond',
    classicSize: { width: 126, height: 126 },
    realisticSize: { width: 152, height: 152 },
  },
  {
    value: 'triangle',
    labelKey: 'tables.shapeTriangle',
    label: 'Triangle',
    classicSize: { width: 132, height: 116 },
    realisticSize: { width: 156, height: 140 },
  },
  {
    value: 'trapezoid',
    labelKey: 'tables.shapeTrapezoid',
    label: 'Trapezoid',
    classicSize: { width: 158, height: 94 },
    realisticSize: { width: 180, height: 124 },
  },
  {
    value: 'semicircle',
    labelKey: 'tables.shapeHalfRound',
    label: 'Half-Round',
    classicSize: { width: 148, height: 98 },
    realisticSize: { width: 170, height: 122 },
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
    value: 'l_table',
    labelKey: 'tables.shapeLTable',
    label: 'L-Table',
    classicSize: { width: 162, height: 122 },
    realisticSize: { width: 184, height: 144 },
  },
  {
    value: 'u_table',
    labelKey: 'tables.shapeUTable',
    label: 'U-Table',
    classicSize: { width: 186, height: 124 },
    realisticSize: { width: 212, height: 148 },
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
    value: 'round_booth',
    labelKey: 'tables.shapeRoundBooth',
    label: 'Round Booth',
    classicSize: { width: 146, height: 138 },
    realisticSize: { width: 172, height: 158 },
  },
  {
    value: 'bar',
    labelKey: 'tables.shapeBar',
    label: 'Bar',
    classicSize: { width: 200, height: 74 },
    realisticSize: { width: 220, height: 108 },
  },
  {
    value: 'curved_bar',
    labelKey: 'tables.shapeCurvedBar',
    label: 'Curved Bar',
    classicSize: { width: 206, height: 98 },
    realisticSize: { width: 224, height: 126 },
  },
  {
    value: 'high_top',
    labelKey: 'tables.shapeHighTop',
    label: 'High-Top',
    classicSize: { width: 110, height: 110 },
    realisticSize: { width: 132, height: 132 },
  },
  {
    value: 'picnic',
    labelKey: 'tables.shapePicnic',
    label: 'Picnic',
    classicSize: { width: 176, height: 104 },
    realisticSize: { width: 192, height: 134 },
  },
  {
    value: 'cabana',
    labelKey: 'tables.shapeCabana',
    label: 'Cabana',
    classicSize: { width: 176, height: 128 },
    realisticSize: { width: 196, height: 148 },
  },
];

export function normalizeTableShape(raw?: string | null): TableShape {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'round' || v === 'circle') return 'round';
  if (v === 'square') return 'square';
  if (v === 'oval' || v === 'ellipse' || v === 'pill') return 'oval';
  if (v === 'hexagon' || v === 'hex') return 'hexagon';
  if (v === 'octagon' || v === 'oct') return 'octagon';
  if (v === 'diamond' || v === 'rhombus') return 'diamond';
  if (v === 'triangle' || v === 'tri') return 'triangle';
  if (v === 'trapezoid' || v === 'trapezium') return 'trapezoid';
  if (v === 'semicircle' || v === 'half_round' || v === 'half-round' || v === 'd_table') return 'semicircle';
  if (v === 'couple' || v === 'bistro' || v === 'two_seater') return 'couple';
  if (v === 'banquet' || v === 'long' || v === 'family') return 'banquet';
  if (v === 'l_table' || v === 'l-table' || v === 'corner_table') return 'l_table';
  if (v === 'u_table' || v === 'u-table' || v === 'conference') return 'u_table';
  if (v === 'double_booth' || v === 'booth' || v === 'diner_booth') return 'double_booth';
  if (v === 'l_sofa' || v === 'corner_sofa' || v === 'l-sofa') return 'l_sofa';
  if (v === 'u_booth' || v === 'u_sofa' || v === 'vip_booth' || v === 'u-booth') return 'u_booth';
  if (v === 'round_booth' || v === 'curved_booth' || v === 'circular_booth') return 'round_booth';
  if (v === 'sofa' || v === 'lounge') return 'sofa';
  if (v === 'curved_bar' || v === 'arc_bar') return 'curved_bar';
  if (v === 'bar' || v === 'counter') return 'bar';
  if (v === 'high_top' || v === 'cocktail' || v === 'pub_table') return 'high_top';
  if (v === 'picnic' || v === 'bench' || v === 'garden') return 'picnic';
  if (v === 'cabana' || v === 'daybed' || v === 'gazebo' || v === 'rooftop') return 'cabana';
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
