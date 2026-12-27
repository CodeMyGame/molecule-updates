import React, { useMemo } from 'react';
import { Clock, Pin, Pause, Check, GripVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { currencySymbolForLanguage } from '../../lib/currencyLocale';
import { useSharedMinuteTicker } from '../../hooks/useSharedTimer';
import { TableStatus } from '../../../shared/enums';
import type { Table } from '../../../shared/types/table.types';
import { getCanvasTableSize, normalizeTableShape } from '../../../shared/tableShapes';

interface RealisticTableCardProps {
  table: Table;
  onClick: (table: Table) => void;
  onContextMenu?: (e: React.MouseEvent, table: Table) => void;
  isDraggable?: boolean;
  isDragging?: boolean;
  isSelected?: boolean;
  orderStartedAt?: string;
  orderTotal?: number;
  orderStatus?: string;
  kotBadge?: { label: string; bg: string; dot: string };
}

interface Palette {
  accent: string;
  accentDark: string;
  cushion: string;
  cushionLight: string;
  wood: string;
  woodLight: string;
  woodEdge: string;
  badgeClass: string;
  labelTextClass: string;
  subTextClass: string;
}

const PALETTES: Record<'free' | 'occupied' | 'hold' | 'reserved' | 'dirty', Palette> = {
  free: {
    accent: '#10b981',
    accentDark: '#047857',
    cushion: '#34d399',
    cushionLight: '#a7f3d0',
    wood: '#d6a97a',
    woodLight: '#f3d9b5',
    woodEdge: '#9a6b3e',
    badgeClass: 'bg-emerald-600 text-white',
    labelTextClass: 'text-stone-900',
    subTextClass: 'text-emerald-900',
  },
  occupied: {
    accent: '#f43f5e',
    accentDark: '#be123c',
    cushion: '#fb7185',
    cushionLight: '#fecdd3',
    wood: '#cf9b71',
    woodLight: '#edd1b2',
    woodEdge: '#8b5732',
    badgeClass: 'bg-rose-600 text-white',
    labelTextClass: 'text-stone-900',
    subTextClass: 'text-rose-900',
  },
  hold: {
    accent: '#f59e0b',
    accentDark: '#b45309',
    cushion: '#fbbf24',
    cushionLight: '#fde68a',
    wood: '#d8ad78',
    woodLight: '#f6dfba',
    woodEdge: '#9a6b2f',
    badgeClass: 'bg-amber-500 text-white',
    labelTextClass: 'text-stone-900',
    subTextClass: 'text-amber-900',
  },
  reserved: {
    accent: '#8b5cf6',
    accentDark: '#6d28d9',
    cushion: '#a78bfa',
    cushionLight: '#ddd6fe',
    wood: '#d2a885',
    woodLight: '#f0dac4',
    woodEdge: '#855c44',
    badgeClass: 'bg-violet-600 text-white',
    labelTextClass: 'text-stone-900',
    subTextClass: 'text-violet-900',
  },
  dirty: {
    accent: '#64748b',
    accentDark: '#334155',
    cushion: '#94a3b8',
    cushionLight: '#cbd5e1',
    wood: '#c4b8ab',
    woodLight: '#e2d9cf',
    woodEdge: '#786e63',
    badgeClass: 'bg-slate-600 text-white',
    labelTextClass: 'text-stone-900',
    subTextClass: 'text-slate-700',
  },
};

function getElapsedMinutes(startedAt: string): number {
  if (!startedAt) return 0;
  const ts = startedAt.endsWith('Z') ? startedAt : startedAt.replace(' ', 'T') + 'Z';
  const parsed = new Date(ts).getTime();
  if (isNaN(parsed)) return 0;
  return Math.max(0, Math.floor((Date.now() - parsed) / 60000));
}

const LONG_HOUR_MINUTES = 120;

/** Single top-down wooden/upholstered dining chair centered at (0,0), backrest facing -Y (up) */
const Chair: React.FC<{
  x: number;
  y: number;
  rotate?: number;
  p: Palette;
  width?: number;
}> = ({ x, y, rotate = 0, p, width = 26 }) => {
  const half = width / 2;
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate})`}>
      {/* Contact shadow */}
      <rect x={-half + 0.5} y={-9} width={width} height={19} rx={5} fill="rgba(15,23,42,0.18)" />
      {/* Seat cushion */}
      <rect
        x={-half}
        y={-7}
        width={width}
        height={15}
        rx={4}
        fill={p.cushion}
        stroke={p.accentDark}
        strokeWidth={1.1}
      />
      {/* Cushion highlight */}
      <rect
        x={-half + 3}
        y={-4.5}
        width={width - 6}
        height={6}
        rx={2.5}
        fill={p.cushionLight}
        fillOpacity={0.55}
      />
      {/* Curved wooden backrest */}
      <path
        d={`M ${-half + 1} -5 Q 0 -13 ${half - 1} -5 L ${half - 1} -9 Q 0 -16 ${-half + 1} -9 Z`}
        fill={p.woodEdge}
        stroke="#4a311c"
        strokeWidth={0.9}
      />
    </g>
  );
};

/** Top-down padded swivel bar stool centered at (x, y) */
const BarStool: React.FC<{ x: number; y: number; p: Palette }> = ({ x, y, p }) => (
  <g transform={`translate(${x}, ${y})`}>
    <circle cx={0.8} cy={1.8} r={12} fill="rgba(15,23,42,0.2)" />
    <circle cx={0} cy={0} r={11.5} fill="#cbd5e1" stroke="#475569" strokeWidth={1.2} />
    <circle cx={0} cy={0} r={9.2} fill={p.cushion} stroke={p.accentDark} strokeWidth={1} />
    <ellipse cx={-2} cy={-2.5} rx={4.5} ry={3} fill={p.cushionLight} fillOpacity={0.55} />
    <circle cx={0} cy={0} r={1.8} fill={p.accentDark} fillOpacity={0.45} />
  </g>
);

const RealisticTableCard: React.FC<RealisticTableCardProps> = ({
  table,
  onClick,
  onContextMenu,
  isDraggable = false,
  isDragging = false,
  isSelected = false,
  orderStartedAt,
  orderTotal,
  orderStatus,
  kotBadge,
}) => {
  const { t, i18n } = useTranslation();
  const now = useSharedMinuteTicker();

  const shape = normalizeTableShape(table.shape);
  const size = getCanvasTableSize(shape, true);

  const isOccupied = table.status === TableStatus.OCCUPIED;
  const isHold = isOccupied && orderStatus === 'hold';
  const hasOrderInfo = isOccupied && orderTotal !== undefined;
  const elapsedMins = useMemo(
    () => (orderStartedAt ? getElapsedMinutes(orderStartedAt) : 0),
    [orderStartedAt, now],
  );
  const isLongHour = isOccupied && !isHold && elapsedMins >= LONG_HOUR_MINUTES;

  const paletteKey: 'free' | 'occupied' | 'hold' | 'reserved' | 'dirty' = isHold
    ? 'hold'
    : table.status === TableStatus.OCCUPIED
      ? 'occupied'
      : table.status === TableStatus.RESERVED
        ? 'reserved'
        : table.status === TableStatus.DIRTY
          ? 'dirty'
          : 'free';

  const p = PALETTES[paletteKey];
  const uid = `tbl-${table.id}-${shape}`;

  const statusLabel = isHold
    ? t('reports.statusHold', 'Hold').toUpperCase()
    : table.status === TableStatus.OCCUPIED
      ? t('tables.statusOccupied', 'Occupied')
      : table.status === TableStatus.RESERVED
        ? t('tables.statusReserved', 'Reserved')
        : table.status === TableStatus.DIRTY
          ? t('tables.statusDirty', 'Dirty')
          : t('tables.statusFree', 'Free');

  const formatPaise = (paise: number) =>
    `${currencySymbolForLanguage(i18n.language)}${(paise / 100).toFixed(0)}`;

  const formatElapsedTime = (minutes: number) => {
    if (minutes < 60) return t('tables.elapsedMinutesCompact', { count: minutes });
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return t('tables.elapsedHoursMinutesCompact', { hours, minutes: remainingMinutes });
  };

  // Overlay placement inside the wooden tabletop surface for each furniture type
  const overlayStyle: React.CSSProperties =
    shape === 'sofa'
      ? { left: 32, right: 32, top: 60, bottom: 16 }
      : shape === 'double_booth'
        ? { left: 26, right: 26, top: 44, bottom: 44 }
        : shape === 'l_sofa'
          ? { left: 58, right: 16, top: 56, bottom: 16 }
          : shape === 'u_booth'
            ? { left: 50, right: 50, top: 54, bottom: 18 }
            : shape === 'bar'
              ? { left: 16, right: 16, top: 18, bottom: 42 }
              : shape === 'round'
                ? { left: 26, right: 26, top: 28, bottom: 26 }
                : shape === 'hexagon'
                  ? { left: 32, right: 32, top: 28, bottom: 28 }
                  : shape === 'couple'
                    ? { left: 38, right: 38, top: 16, bottom: 16 }
                    : shape === 'banquet'
                      ? { left: 32, right: 32, top: 28, bottom: 28 }
                      : shape === 'oval'
                        ? { left: 34, right: 34, top: 30, bottom: 28 }
                        : shape === 'square'
                          ? { left: 28, right: 28, top: 30, bottom: 28 }
                          : { left: 18, right: 18, top: 30, bottom: 28 };

  const cap = Math.max(1, table.capacity || 4);

  const renderFurnitureSvg = () => {
    const selectedRing = isSelected ? '#2563eb' : p.accent;
    const selectedWidth = isSelected ? 3.2 : 2.2;

    if (shape === 'round') {
      const chairCount = cap <= 4 ? 4 : cap <= 6 ? 6 : 8;
      const angles = Array.from({ length: chairCount }, (_, i) =>
        chairCount === 4 ? i * 90 + 45 : (i * 360) / chairCount,
      );
      return (
        <svg viewBox="0 0 142 142" className="w-full h-full block overflow-visible" aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-wood`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor={p.woodLight} />
              <stop offset="68%" stopColor={p.wood} />
              <stop offset="100%" stopColor={p.woodEdge} />
            </radialGradient>
            <filter id={`${uid}-sh`} x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>
          {angles.map((ang) => {
            const rad = ((ang - 90) * Math.PI) / 180;
            const cx = 71 + Math.cos(rad) * 53;
            const cy = 71 + Math.sin(rad) * 53;
            return <Chair key={ang} x={cx} y={cy} rotate={ang} p={p} width={26} />;
          })}
          {/* Tabletop */}
          <g filter={`url(#${uid}-sh)`}>
            <circle cx={71} cy={71} r={47} fill={p.woodEdge} />
            <circle cx={71} cy={71} r={44} fill={`url(#${uid}-wood)`} stroke={selectedRing} strokeWidth={selectedWidth} />
            {/* Subtle wood grain arcs */}
            <path d="M 38 60 Q 71 52 104 60" stroke="#7c502b" strokeOpacity={0.14} strokeWidth={1.2} fill="none" />
            <path d="M 35 76 Q 71 69 107 76" stroke="#7c502b" strokeOpacity={0.12} strokeWidth={1.1} fill="none" />
            {/* Gloss highlight */}
            <ellipse cx={58} cy={51} rx={20} ry={9} fill="#ffffff" fillOpacity={0.22} transform="rotate(-18 58 51)" />
          </g>
        </svg>
      );
    }

    if (shape === 'square') {
      return (
        <svg viewBox="0 0 136 136" className="w-full h-full block overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={p.woodLight} />
              <stop offset="60%" stopColor={p.wood} />
              <stop offset="100%" stopColor={p.woodEdge} />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>
          <Chair x={68} y={17} rotate={0} p={p} width={30} />
          <Chair x={68} y={119} rotate={180} p={p} width={30} />
          <Chair x={17} y={68} rotate={-90} p={p} width={30} />
          <Chair x={119} y={68} rotate={90} p={p} width={30} />
          <g filter={`url(#${uid}-sh)`}>
            <rect x={25} y={25} width={86} height={86} rx={12} fill={p.woodEdge} />
            <rect
              x={28}
              y={28}
              width={80}
              height={80}
              rx={10}
              fill={`url(#${uid}-wood)`}
              stroke={selectedRing}
              strokeWidth={selectedWidth}
            />
            <line x1={34} y1={52} x2={102} y2={52} stroke="#7c502b" strokeOpacity={0.13} strokeWidth={1.1} />
            <line x1={34} y1={74} x2={102} y2={74} stroke="#7c502b" strokeOpacity={0.12} strokeWidth={1.1} />
            <rect x={32} y={32} width={72} height={10} rx={5} fill="#ffffff" fillOpacity={0.18} />
          </g>
        </svg>
      );
    }

    if (shape === 'oval') {
      const sideChairs = cap <= 4
        ? [
            { x: 56, y: 18, r: -10 },
            { x: 128, y: 18, r: 10 },
            { x: 56, y: 108, r: 190 },
            { x: 128, y: 108, r: 170 },
          ]
        : [
            { x: 54, y: 18, r: -14 },
            { x: 92, y: 13, r: 0 },
            { x: 130, y: 18, r: 14 },
            { x: 54, y: 108, r: 194 },
            { x: 92, y: 113, r: 180 },
            { x: 130, y: 108, r: 166 },
          ];
      return (
        <svg viewBox="0 0 184 126" className="w-full h-full block overflow-visible" aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-wood`} cx="36%" cy="28%" r="72%">
              <stop offset="0%" stopColor={p.woodLight} />
              <stop offset="65%" stopColor={p.wood} />
              <stop offset="100%" stopColor={p.woodEdge} />
            </radialGradient>
            <filter id={`${uid}-sh`} x="-15%" y="-20%" width="130%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="3.2" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>
          {sideChairs.map((c, i) => (
            <Chair key={i} x={c.x} y={c.y} rotate={c.r} p={p} width={26} />
          ))}
          <g filter={`url(#${uid}-sh)`}>
            <ellipse cx={92} cy={63} rx={73} ry={40} fill={p.woodEdge} />
            <ellipse
              cx={92}
              cy={63}
              rx={70}
              ry={37}
              fill={`url(#${uid}-wood)`}
              stroke={selectedRing}
              strokeWidth={selectedWidth}
            />
            <path d="M 38 56 Q 92 48 146 56" stroke="#7c502b" strokeOpacity={0.14} strokeWidth={1.1} fill="none" />
            <path d="M 38 72 Q 92 66 146 72" stroke="#7c502b" strokeOpacity={0.12} strokeWidth={1.1} fill="none" />
            <ellipse cx={74} cy={44} rx={28} ry={8} fill="#ffffff" fillOpacity={0.22} />
          </g>
        </svg>
      );
    }

    if (shape === 'hexagon') {
      const hexPts = (cx: number, cy: number, r: number) =>
        Array.from({ length: 6 }, (_, i) => {
          const a = ((i * 60) * Math.PI) / 180;
          return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
        }).join(' ');
      const angles = [0, 60, 120, 180, 240, 300];
      return (
        <svg viewBox="0 0 152 144" className="w-full h-full block overflow-visible" aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-wood`} cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor={p.woodLight} />
              <stop offset="68%" stopColor={p.wood} />
              <stop offset="100%" stopColor={p.woodEdge} />
            </radialGradient>
            <filter id={`${uid}-sh`} x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="3" stdDeviation="3.2" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>
          {angles.map((ang) => {
            const rad = ((ang - 60) * Math.PI) / 180;
            const cx = 76 + Math.cos(rad) * 53;
            const cy = 72 + Math.sin(rad) * 53;
            return <Chair key={ang} x={cx} y={cy} rotate={ang + 30} p={p} width={25} />;
          })}
          <g filter={`url(#${uid}-sh)`}>
            <polygon points={hexPts(76, 72, 48)} fill={p.woodEdge} strokeLinejoin="round" />
            <polygon
              points={hexPts(76, 72, 45)}
              fill={`url(#${uid}-wood)`}
              stroke={selectedRing}
              strokeWidth={selectedWidth}
              strokeLinejoin="round"
            />
            <polygon points={hexPts(76, 72, 34)} fill="none" stroke="#7c502b" strokeOpacity={0.14} strokeWidth={1.1} />
            <ellipse cx={64} cy={52} rx={18} ry={8} fill="#ffffff" fillOpacity={0.2} transform="rotate(-14 64 52)" />
          </g>
        </svg>
      );
    }

    if (shape === 'couple') {
      return (
        <svg viewBox="0 0 148 100" className="w-full h-full block overflow-visible" aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-wood`} cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor={p.woodLight} />
              <stop offset="68%" stopColor={p.wood} />
              <stop offset="100%" stopColor={p.woodEdge} />
            </radialGradient>
            <filter id={`${uid}-sh`} x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>
          <Chair x={22} y={50} rotate={-90} p={p} width={28} />
          <Chair x={126} y={50} rotate={90} p={p} width={28} />
          <g filter={`url(#${uid}-sh)`}>
            <circle cx={74} cy={50} r={39} fill={p.woodEdge} />
            <circle
              cx={74}
              cy={50}
              r={36}
              fill={`url(#${uid}-wood)`}
              stroke={selectedRing}
              strokeWidth={selectedWidth}
            />
            {/* Tiny candle/centerpiece coaster accent */}
            <circle cx={74} cy={22} r={3.5} fill="#fef3c7" stroke={p.woodEdge} strokeOpacity={0.35} strokeWidth={0.8} />
            <ellipse cx={62} cy={35} rx={14} ry={6} fill="#ffffff" fillOpacity={0.22} transform="rotate(-18 62 35)" />
          </g>
        </svg>
      );
    }

    if (shape === 'banquet') {
      const sidePerRow = Math.max(3, Math.min(5, Math.ceil((cap - 2) / 2)));
      const span = 148;
      const xs = Array.from({ length: sidePerRow }, (_, i) => 42 + (i * span) / (sidePerRow - 1));
      return (
        <svg viewBox="0 0 232 126" className="w-full h-full block overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={p.woodLight} />
              <stop offset="62%" stopColor={p.wood} />
              <stop offset="100%" stopColor={p.woodEdge} />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-12%" y="-20%" width="124%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>
          {/* Head & foot chairs */}
          <Chair x={16} y={63} rotate={-90} p={p} width={26} />
          <Chair x={216} y={63} rotate={90} p={p} width={26} />
          {xs.map((cx, i) => (
            <React.Fragment key={i}>
              <Chair x={cx} y={17} rotate={0} p={p} width={sidePerRow >= 5 ? 20 : 25} />
              <Chair x={cx} y={109} rotate={180} p={p} width={sidePerRow >= 5 ? 20 : 25} />
            </React.Fragment>
          ))}
          <g filter={`url(#${uid}-sh)`}>
            <rect x={26} y={26} width={180} height={74} rx={12} fill={p.woodEdge} />
            <rect
              x={29}
              y={29}
              width={174}
              height={68}
              rx={10}
              fill={`url(#${uid}-wood)`}
              stroke={selectedRing}
              strokeWidth={selectedWidth}
            />
            <line x1={38} y1={52} x2={194} y2={52} stroke="#7c502b" strokeOpacity={0.13} strokeWidth={1.1} />
            <line x1={38} y1={74} x2={194} y2={74} stroke="#7c502b" strokeOpacity={0.12} strokeWidth={1.1} />
            <rect x={34} y={33} width={164} height={9} rx={4.5} fill="#ffffff" fillOpacity={0.22} />
          </g>
        </svg>
      );
    }

    if (shape === 'double_booth') {
      return (
        <svg viewBox="0 0 184 146" className="w-full h-full block overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-fabric`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={p.cushionLight} />
              <stop offset="40%" stopColor={p.cushion} />
              <stop offset="100%" stopColor={p.accentDark} />
            </linearGradient>
            <linearGradient id={`${uid}-fabric-rev`} x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor={p.cushionLight} />
              <stop offset="40%" stopColor={p.cushion} />
              <stop offset="100%" stopColor={p.accentDark} />
            </linearGradient>
            <linearGradient id={`${uid}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={p.woodLight} />
              <stop offset="65%" stopColor={p.wood} />
              <stop offset="100%" stopColor={p.woodEdge} />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="2.5" stdDeviation="2.8" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>

          {/* Top facing booth sofa */}
          <g filter={`url(#${uid}-sh)`}>
            <rect x={12} y={8} width={160} height={38} rx={12} fill={p.woodEdge} stroke={isSelected ? '#2563eb' : '#4a311c'} strokeWidth={isSelected ? 2 : 0.9} />
            <rect x={16} y={11} width={152} height={14} rx={6} fill={`url(#${uid}-fabric)`} stroke={p.accentDark} strokeWidth={0.9} />
            {[64, 120].map((bx) => (
              <g key={`t-${bx}`}>
                <line x1={bx} y1={13} x2={bx} y2={24} stroke={p.accentDark} strokeOpacity={0.35} strokeWidth={1} />
                <circle cx={bx} cy={18.5} r={1.6} fill={p.accentDark} fillOpacity={0.45} />
              </g>
            ))}
            <rect x={16} y={25} width={152} height={19} rx={6} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            <line x1={92} y1={26} x2={92} y2={43} stroke={p.accentDark} strokeOpacity={0.35} strokeWidth={1} />
          </g>

          {/* Bottom facing booth sofa */}
          <g filter={`url(#${uid}-sh)`}>
            <rect x={12} y={100} width={160} height={38} rx={12} fill={p.woodEdge} stroke={isSelected ? '#2563eb' : '#4a311c'} strokeWidth={isSelected ? 2 : 0.9} />
            <rect x={16} y={102} width={152} height={19} rx={6} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            <line x1={92} y1={103} x2={92} y2={120} stroke={p.accentDark} strokeOpacity={0.35} strokeWidth={1} />
            <rect x={16} y={121} width={152} height={14} rx={6} fill={`url(#${uid}-fabric-rev)`} stroke={p.accentDark} strokeWidth={0.9} />
            {[64, 120].map((bx) => (
              <g key={`b-${bx}`}>
                <line x1={bx} y1={123} x2={bx} y2={134} stroke={p.accentDark} strokeOpacity={0.35} strokeWidth={1} />
                <circle cx={bx} cy={128.5} r={1.6} fill={p.accentDark} fillOpacity={0.45} />
              </g>
            ))}
          </g>

          {/* Shared wooden dining table in the center */}
          <g filter={`url(#${uid}-sh)`}>
            <rect x={22} y={40} width={140} height={66} rx={10} fill={p.woodEdge} />
            <rect
              x={25}
              y={43}
              width={134}
              height={60}
              rx={8}
              fill={`url(#${uid}-wood)`}
              stroke={selectedRing}
              strokeWidth={selectedWidth}
            />
            <rect x={30} y={47} width={124} height={8} rx={4} fill="#ffffff" fillOpacity={0.22} />
          </g>
        </svg>
      );
    }

    if (shape === 'l_sofa') {
      return (
        <svg viewBox="0 0 188 142" className="w-full h-full block overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-fabric`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={p.cushionLight} />
              <stop offset="45%" stopColor={p.cushion} />
              <stop offset="100%" stopColor={p.accentDark} />
            </linearGradient>
            <linearGradient id={`${uid}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={p.woodLight} />
              <stop offset="65%" stopColor={p.wood} />
              <stop offset="100%" stopColor={p.woodEdge} />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>

          {/* L-shaped sofa base */}
          <g filter={`url(#${uid}-sh)`}>
            {/* Top arm shell */}
            <path
              d="M 10 24 Q 10 8 26 8 H 168 Q 180 8 180 20 V 46 Q 180 54 170 54 H 60 V 124 Q 60 134 50 134 H 20 Q 10 134 10 124 Z"
              fill={p.woodEdge}
              stroke={isSelected ? '#2563eb' : '#4a311c'}
              strokeWidth={isSelected ? 2.2 : 1}
            />
            {/* Backrest along top & left */}
            <path
              d="M 15 24 Q 15 13 26 13 H 167 Q 175 13 175 21 V 29 H 30 V 124 Q 30 129 25 129 H 20 Q 15 129 15 124 Z"
              fill={`url(#${uid}-fabric)`}
              stroke={p.accentDark}
              strokeWidth={1}
            />
            {/* Seat cushions */}
            <rect x={31} y={30} width={46} height={21} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            <rect x={79} y={30} width={46} height={21} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            <rect x={127} y={30} width={46} height={21} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            <rect x={31} y={53} width={25} height={36} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            <rect x={31} y={91} width={25} height={36} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            {/* Corner pillows */}
            <rect x={28} y={24} width={16} height={16} rx={5} fill={p.cushionLight} stroke={p.accentDark} strokeWidth={0.8} transform="rotate(-12 36 32)" />
          </g>

          {/* Nested wooden corner table */}
          <g filter={`url(#${uid}-sh)`}>
            <rect x={54} y={52} width={122} height={78} rx={12} fill={p.woodEdge} />
            <rect
              x={57}
              y={55}
              width={116}
              height={72}
              rx={10}
              fill={`url(#${uid}-wood)`}
              stroke={selectedRing}
              strokeWidth={selectedWidth}
            />
            <rect x={63} y={60} width={104} height={9} rx={4.5} fill="#ffffff" fillOpacity={0.22} />
            <line x1={64} y1={92} x2={166} y2={92} stroke="#7c502b" strokeOpacity={0.12} strokeWidth={1.1} />
          </g>
        </svg>
      );
    }

    if (shape === 'u_booth') {
      return (
        <svg viewBox="0 0 204 144" className="w-full h-full block overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-fabric`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={p.cushionLight} />
              <stop offset="40%" stopColor={p.cushion} />
              <stop offset="100%" stopColor={p.accentDark} />
            </linearGradient>
            <linearGradient id={`${uid}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={p.woodLight} />
              <stop offset="65%" stopColor={p.wood} />
              <stop offset="100%" stopColor={p.woodEdge} />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>

          {/* U-shaped wrap-around VIP booth */}
          <g filter={`url(#${uid}-sh)`}>
            <path
              d="M 10 24 Q 10 8 26 8 H 178 Q 194 8 194 24 V 126 Q 194 136 184 136 H 162 Q 152 136 152 126 V 54 H 52 V 126 Q 52 136 42 136 H 20 Q 10 136 10 126 Z"
              fill={p.woodEdge}
              stroke={isSelected ? '#2563eb' : '#4a311c'}
              strokeWidth={isSelected ? 2.2 : 1}
            />
            {/* Continuous wrap-around backrest */}
            <path
              d="M 15 24 Q 15 13 26 13 H 178 Q 189 13 189 24 V 126 Q 189 131 184 131 H 176 V 30 H 28 V 131 H 20 Q 15 131 15 126 Z"
              fill={`url(#${uid}-fabric)`}
              stroke={p.accentDark}
              strokeWidth={1}
            />
            {/* Back seat cushions */}
            <rect x={29} y={31} width={47} height={21} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            <rect x={78} y={31} width={48} height={21} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            <rect x={128} y={31} width={47} height={21} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            {/* Left seat cushions */}
            <rect x={29} y={54} width={21} height={36} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            <rect x={29} y={92} width={21} height={36} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            {/* Right seat cushions */}
            <rect x={154} y={54} width={21} height={36} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
            <rect x={154} y={92} width={21} height={36} rx={5} fill={p.cushion} stroke={p.accentDark} strokeWidth={0.9} />
          </g>

          {/* Center VIP dining table */}
          <g filter={`url(#${uid}-sh)`}>
            <rect x={47} y={50} width={110} height={80} rx={12} fill={p.woodEdge} />
            <rect
              x={50}
              y={53}
              width={104}
              height={74}
              rx={10}
              fill={`url(#${uid}-wood)`}
              stroke={selectedRing}
              strokeWidth={selectedWidth}
            />
            <rect x={56} y={58} width={92} height={9} rx={4.5} fill="#ffffff" fillOpacity={0.22} />
            <line x1={57} y1={90} x2={147} y2={90} stroke="#7c502b" strokeOpacity={0.12} strokeWidth={1.1} />
          </g>
        </svg>
      );
    }

    if (shape === 'sofa') {
      return (
        <svg viewBox="0 0 196 132" className="w-full h-full block overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-fabric`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={p.cushionLight} />
              <stop offset="35%" stopColor={p.cushion} />
              <stop offset="100%" stopColor={p.accentDark} />
            </linearGradient>
            <linearGradient id={`${uid}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={p.woodLight} />
              <stop offset="65%" stopColor={p.wood} />
              <stop offset="100%" stopColor={p.woodEdge} />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-15%" y="-15%" width="130%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>

          {/* Sofa base frame & shadow */}
          <g filter={`url(#${uid}-sh)`}>
            {/* Wooden outer booth shell */}
            <rect
              x={8}
              y={8}
              width={180}
              height={74}
              rx={18}
              fill={p.woodEdge}
              stroke={isSelected ? '#2563eb' : '#4a311c'}
              strokeWidth={isSelected ? 2.5 : 1}
            />
            {/* Plush curved backrest */}
            <rect
              x={14}
              y={11}
              width={168}
              height={22}
              rx={10}
              fill={`url(#${uid}-fabric)`}
              stroke={p.accentDark}
              strokeWidth={1.1}
            />
            {/* Tufted backrest stitching & buttons */}
            {[56, 98, 140].map((bx) => (
              <g key={bx}>
                <line x1={bx} y1={13} x2={bx} y2={31} stroke={p.accentDark} strokeOpacity={0.35} strokeWidth={1} />
                <circle cx={bx} cy={22} r={2} fill={p.accentDark} fillOpacity={0.45} />
              </g>
            ))}
            {/* 3 plush seat cushions */}
            {[28, 75, 122].map((sx, idx) => (
              <g key={sx}>
                <rect
                  x={sx}
                  y={33}
                  width={idx === 1 ? 46 : 45}
                  height={38}
                  rx={7}
                  fill={p.cushion}
                  stroke={p.accentDark}
                  strokeWidth={1}
                />
                <rect
                  x={sx + 4}
                  y={36}
                  width={(idx === 1 ? 46 : 45) - 8}
                  height={12}
                  rx={5}
                  fill={p.cushionLight}
                  fillOpacity={0.48}
                />
              </g>
            ))}
            {/* Left armrest */}
            <rect
              x={10}
              y={26}
              width={17}
              height={52}
              rx={8}
              fill={`url(#${uid}-fabric)`}
              stroke={p.accentDark}
              strokeWidth={1.2}
            />
            {/* Right armrest */}
            <rect
              x={169}
              y={26}
              width={17}
              height={52}
              rx={8}
              fill={`url(#${uid}-fabric)`}
              stroke={p.accentDark}
              strokeWidth={1.2}
            />
          </g>

          {/* Paired wooden low dining table in front of the sofa */}
          <g filter={`url(#${uid}-sh)`}>
            <rect x={26} y={55} width={144} height={66} rx={10} fill={p.woodEdge} />
            <rect
              x={29}
              y={58}
              width={138}
              height={60}
              rx={8.5}
              fill={`url(#${uid}-wood)`}
              stroke={selectedRing}
              strokeWidth={selectedWidth}
            />
            <rect x={34} y={62} width={128} height={9} rx={4.5} fill="#ffffff" fillOpacity={0.22} />
            <line x1={35} y1={90} x2={161} y2={90} stroke="#7c502b" strokeOpacity={0.12} strokeWidth={1.1} />
          </g>
        </svg>
      );
    }

    if (shape === 'bar') {
      const stoolCount = Math.max(3, Math.min(6, cap));
      const spacing = 176 / (stoolCount - 1);
      return (
        <svg viewBox="0 0 220 108" className="w-full h-full block overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-counter`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={p.woodLight} />
              <stop offset="48%" stopColor={p.wood} />
              <stop offset="100%" stopColor={p.woodEdge} />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-10%" y="-20%" width="120%" height="145%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.24" />
            </filter>
          </defs>
          {/* Round swivel bar stools along the front */}
          {Array.from({ length: stoolCount }, (_, i) => (
            <BarStool key={i} x={22 + i * spacing} y={85} p={p} />
          ))}
          {/* Thick polished bar counter */}
          <g filter={`url(#${uid}-sh)`}>
            <rect x={8} y={12} width={204} height={58} rx={10} fill="#3f2818" />
            <rect
              x={11}
              y={15}
              width={198}
              height={52}
              rx={8}
              fill={`url(#${uid}-counter)`}
              stroke={selectedRing}
              strokeWidth={selectedWidth}
            />
            {/* Front beveled rail highlight */}
            <rect x={16} y={19} width={188} height={8} rx={4} fill="#ffffff" fillOpacity={0.22} />
            <rect x={16} y={58} width={188} height={4} rx={2} fill="#3f2818" fillOpacity={0.25} />
          </g>
        </svg>
      );
    }

    // Default: rectangle dining table
    const perSide = cap <= 4 ? 2 : cap <= 6 ? 3 : 4;
    const xs = Array.from({ length: perSide }, (_, i) => {
      const span = 112;
      return 30 + (i * span) / (perSide - 1);
    });
    return (
      <svg viewBox="0 0 172 124" className="w-full h-full block overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={p.woodLight} />
            <stop offset="62%" stopColor={p.wood} />
            <stop offset="100%" stopColor={p.woodEdge} />
          </linearGradient>
          <filter id={`${uid}-sh`} x="-15%" y="-20%" width="130%" height="140%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.22" />
          </filter>
        </defs>
        {xs.map((cx, i) => (
          <React.Fragment key={i}>
            <Chair x={cx} y={17} rotate={0} p={p} width={perSide >= 4 ? 22 : 28} />
            <Chair x={cx} y={107} rotate={180} p={p} width={perSide >= 4 ? 22 : 28} />
          </React.Fragment>
        ))}
        <g filter={`url(#${uid}-sh)`}>
          <rect x={10} y={26} width={152} height={72} rx={12} fill={p.woodEdge} />
          <rect
            x={13}
            y={29}
            width={146}
            height={66}
            rx={10}
            fill={`url(#${uid}-wood)`}
            stroke={selectedRing}
            strokeWidth={selectedWidth}
          />
          <line x1={20} y1={52} x2={152} y2={52} stroke="#7c502b" strokeOpacity={0.13} strokeWidth={1.1} />
          <line x1={20} y1={72} x2={152} y2={72} stroke="#7c502b" strokeOpacity={0.12} strokeWidth={1.1} />
          <rect x={18} y={33} width={136} height={9} rx={4.5} fill="#ffffff" fillOpacity={0.2} />
        </g>
      </svg>
    );
  };

  return (
    <button
      type="button"
      data-selected={isSelected ? 'true' : 'false'}
      data-shape={shape}
      data-realistic="true"
      onClick={() => onClick(table)}
      onContextMenu={
        onContextMenu
          ? (e) => {
              e.preventDefault();
              onContextMenu(e, table);
            }
          : undefined
      }
      style={{ width: size.width, height: size.height }}
      className={`group relative block p-0 bg-transparent border-0 select-none transition-transform duration-150 active:scale-95 ${
        isDragging ? 'cursor-grabbing' : 'cursor-pointer'
      } ${isLongHour && !isSelected ? 'animate-long-hour' : ''}`}
      title={
        isHold
          ? t('reports.statusHold', 'Hold')
          : isLongHour
            ? t('tables.longHourAlert', { defaultValue: 'Occupied over 2 hours' })
            : undefined
      }
    >
      {renderFurnitureSvg()}

      {/* Top status pill */}
      <span
        className={`absolute left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded-full text-[9px] font-bold shadow-sm whitespace-nowrap flex items-center gap-0.5 ${
          shape === 'sofa'
            ? 'top-[47px]'
            : shape === 'double_booth'
              ? 'top-[32px]'
              : shape === 'l_sofa'
                ? 'top-[44px] left-[115px]'
                : shape === 'u_booth'
                  ? 'top-[42px]'
                  : shape === 'bar'
                    ? 'top-[3px]'
                    : '-top-1.5'
        } ${p.badgeClass} ${isSelected ? 'ring-2 ring-white shadow-md' : ''}`}
      >
        {isHold && <Pause size={8} className="fill-current shrink-0" />}
        {statusLabel}
      </span>

      {/* Selected indicator */}
      {isSelected && (
        <span
          className="absolute -top-1 left-2 bg-blue-600 text-white rounded-full p-0.5 shadow-md ring-2 ring-white z-30 flex items-center justify-center"
          title="Selected"
        >
          <Check size={9} strokeWidth={3.5} />
        </span>
      )}

      {/* Table info centered cleanly on the tabletop surface */}
      <div
        style={overlayStyle}
        className="pointer-events-none absolute z-10 flex flex-col items-center justify-center text-center leading-tight px-1"
      >
        <div className="flex items-center justify-center gap-1 max-w-full">
          {table.isPinned && (
            <Pin size={9} className="text-blue-700 fill-blue-600 shrink-0" />
          )}
          <span
            className={`font-extrabold text-[13px] tracking-tight truncate drop-shadow-[0_1px_1px_rgba(255,255,255,0.65)] ${p.labelTextClass}`}
          >
            {table.name}
          </span>
        </div>

        {hasOrderInfo ? (
          <div className="flex flex-col items-center mt-0.5">
            <span
              className={`font-mono font-extrabold text-[11px] drop-shadow-[0_1px_1px_rgba(255,255,255,0.6)] ${p.subTextClass}`}
            >
              {formatPaise(orderTotal!)}
            </span>
            {orderStartedAt && (
              <span className="flex items-center gap-0.5 text-[9px] font-bold text-stone-800/85">
                <Clock size={8} />
                {formatElapsedTime(elapsedMins)}
              </span>
            )}
          </div>
        ) : isOccupied && orderStartedAt ? (
          <span className="flex items-center gap-0.5 text-[9px] font-bold text-stone-800/85 mt-0.5">
            <Clock size={8} />
            {formatElapsedTime(elapsedMins)}
          </span>
        ) : (
          <span className="text-[9.5px] font-semibold text-stone-800/75 mt-0.5">
            {cap}p
          </span>
        )}

        {isOccupied && kotBadge && (
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full border mt-0.5 text-[8px] font-semibold leading-tight shadow-xs ${kotBadge.bg}`}
          >
            <span className={`w-1 h-1 rounded-full shrink-0 ${kotBadge.dot}`} />
            <span className="truncate max-w-[66px]">{kotBadge.label}</span>
          </span>
        )}
      </div>

      {/* Drag handle */}
      {isDraggable && (
        <span
          data-drag-handle="true"
          title={t('tables.dragToRearrange', 'Drag to rearrange')}
          className={`absolute z-30 p-0.5 rounded bg-white/80 dark:bg-slate-900/80 text-stone-700 dark:text-gray-200 hover:text-blue-600 shadow-xs opacity-0 group-hover:opacity-100 cursor-grab active:cursor-grabbing touch-none transition-opacity ${
            shape === 'bar'
              ? 'top-[22px] right-4'
              : shape === 'sofa'
                ? 'bottom-[15px] right-[32px]'
                : shape === 'double_booth'
                  ? 'bottom-[44px] right-[28px]'
                  : shape === 'l_sofa'
                    ? 'bottom-[16px] right-[18px]'
                    : shape === 'u_booth'
                      ? 'bottom-[18px] right-[52px]'
                      : shape === 'round' || shape === 'oval' || shape === 'hexagon' || shape === 'couple'
                        ? 'bottom-[24px] right-[26px]'
                        : 'bottom-[30px] right-[18px]'
          }`}
        >
          <GripVertical size={11} />
        </span>
      )}
    </button>
  );
};

export default React.memo(RealisticTableCard);
