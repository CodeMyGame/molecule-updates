import React, { useMemo } from 'react';
import { Clock, Pin, Pause, Check, GripVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { currencySymbolForLanguage } from '../../lib/currencyLocale';
import { useSharedMinuteTicker } from '../../hooks/useSharedTimer';
import { TableStatus } from '../../../shared/enums';
import type { Table } from '../../../shared/types/table.types';
import { getCanvasTableSize, normalizeTableShape } from '../../../shared/tableShapes';

interface TableCardProps {
  table: Table;
  onClick: (table: Table) => void;
  onContextMenu?: (e: React.MouseEvent, table: Table) => void;
  isEditMode?: boolean;
  isDraggable?: boolean;
  isDragging?: boolean;
  isSelected?: boolean;
  orderStartedAt?: string;
  serverName?: string;
  orderTotal?: number;
  orderItemCount?: number;
  compact?: boolean;
  orderStatus?: string;
  kotBadge?: { label: string; bg: string; dot: string };
  /** When true (freeform 2D floor plan canvas), render full geometric table shapes. */
  canvasView?: boolean;
}

const STATUS_STYLES: Record<
  TableStatus,
  { bg: string; border: string; badge: string; labelKey: string }
> = {
  [TableStatus.FREE]: {
    bg: 'bg-emerald-50/80 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40',
    border: 'border-emerald-300 dark:border-emerald-800/60',
    badge: 'bg-emerald-600 text-white',
    labelKey: 'tables.statusFree',
  },
  [TableStatus.OCCUPIED]: {
    bg: 'bg-rose-50/80 dark:bg-rose-950/30 hover:bg-rose-100/70 dark:hover:bg-rose-900/40',
    border: 'border-rose-300 dark:border-rose-800/60',
    badge: 'bg-rose-600 text-white',
    labelKey: 'tables.statusOccupied',
  },
  [TableStatus.RESERVED]: {
    bg: 'bg-violet-50/80 dark:bg-violet-950/30 hover:bg-violet-100/70 dark:hover:bg-violet-900/40',
    border: 'border-violet-300 dark:border-violet-800/60',
    badge: 'bg-violet-600 text-white',
    labelKey: 'tables.statusReserved',
  },
  [TableStatus.DIRTY]: {
    bg: 'bg-slate-100/80 dark:bg-slate-800/60 hover:bg-slate-200/60 dark:hover:bg-slate-700/60',
    border: 'border-slate-300 dark:border-slate-700',
    badge: 'bg-slate-600 text-white',
    labelKey: 'tables.statusDirty',
  },
};

function getElapsedMinutes(startedAt: string): number {
  if (!startedAt) return 0;
  const ts = startedAt.endsWith('Z') ? startedAt : startedAt.replace(' ', 'T') + 'Z';
  const parsed = new Date(ts).getTime();
  if (isNaN(parsed)) return 0;
  return Math.max(0, Math.floor((Date.now() - parsed) / 60000));
}

function getWaitTimeColor(minutes: number): { text: string; bg: string } {
  if (minutes < 30) return { text: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/40' };
  if (minutes < 60) return { text: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/40' };
  return { text: 'text-rose-700 dark:text-rose-400 font-bold', bg: 'bg-rose-50 dark:bg-rose-950/40' };
}

// Tables occupied this long (minutes) get a pulsing alert animation.
const LONG_HOUR_MINUTES = 120;

const TableCard: React.FC<TableCardProps> = ({
  table,
  onClick,
  onContextMenu,
  isEditMode = false,
  isDraggable = false,
  isDragging = false,
  isSelected = false,
  orderStartedAt,
  serverName: _serverName,
  orderTotal,
  orderItemCount: _orderItemCount,
  compact = false,
  orderStatus,
  kotBadge,
  canvasView = false,
}) => {
  const { t, i18n } = useTranslation();
  const now = useSharedMinuteTicker();

  const formatPaise = (paise: number) =>
    `${currencySymbolForLanguage(i18n.language)}${(paise / 100).toFixed(0)}`;

  const formatElapsedTime = (minutes: number) => {
    if (minutes < 60) return t('tables.elapsedMinutesCompact', { count: minutes });
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return t('tables.elapsedHoursMinutesCompact', { hours, minutes: remainingMinutes });
  };

  const base = STATUS_STYLES[table.status];
  const config = useMemo(
    () => ({
      ...base,
      label: t(base.labelKey),
    }),
    [base, t]
  );

  const isOccupied = table.status === TableStatus.OCCUPIED;
  const isHold = isOccupied && orderStatus === 'hold';
  const hasOrderInfo = isOccupied && orderTotal !== undefined;
  const elapsedMins = useMemo(() => (orderStartedAt ? getElapsedMinutes(orderStartedAt) : 0), [orderStartedAt, now]);
  const waitColor = isHold ? { text: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/40' } : getWaitTimeColor(elapsedMins);
  // Flag tables sitting for 2+ hours so the admin notices them at a glance (unless on hold)
  const isLongHour = isOccupied && !isHold && elapsedMins >= LONG_HOUR_MINUTES;

  const badgeBg = isHold ? 'bg-amber-500 text-white' : config.badge;
  const badgeText = isHold ? t('reports.statusHold', 'Hold').toUpperCase() : config.label;
  const badgeLetter = isHold ? 'H' : (config.label.length > 0 ? Array.from(config.label)[0]!.toUpperCase() : '?');

  const cardBorderAndBg = isHold
    ? 'border-amber-400 dark:border-amber-600 bg-amber-50/90 dark:bg-amber-950/40 hover:bg-amber-100/70'
    : isOccupied && elapsedMins >= 60
      ? 'border-rose-500 dark:border-rose-500 bg-rose-100/80 dark:bg-rose-950/60'
      : isOccupied && elapsedMins >= 30
        ? 'border-amber-400 dark:border-amber-600 bg-amber-50/90 dark:bg-amber-950/40'
        : `${config.border} ${config.bg}`;

  const normalizedShape = normalizeTableShape(table.shape);
  const isRound = normalizedShape === 'round';
  const isOval = normalizedShape === 'oval';
  const isCouple = normalizedShape === 'couple';
  const isHighTop = normalizedShape === 'high_top';
  const isRoundBooth = normalizedShape === 'round_booth';
  const isCircular = canvasView && (isRound || isOval || isCouple || isHighTop || isRoundBooth);
  const isSofa = canvasView && normalizedShape === 'sofa';
  const isDoubleBooth = canvasView && normalizedShape === 'double_booth';
  const isLSofa = canvasView && normalizedShape === 'l_sofa';
  const isUBooth = canvasView && normalizedShape === 'u_booth';
  const isBar = canvasView && normalizedShape === 'bar';
  const isCurvedBar = canvasView && normalizedShape === 'curved_bar';
  const isPicnic = canvasView && normalizedShape === 'picnic';
  const isCabana = canvasView && normalizedShape === 'cabana';
  const isHexagon = canvasView && normalizedShape === 'hexagon';
  const isOctagon = canvasView && normalizedShape === 'octagon';
  const isDiamond = canvasView && normalizedShape === 'diamond';
  const isTriangle = canvasView && normalizedShape === 'triangle';
  const isTrapezoid = canvasView && normalizedShape === 'trapezoid';
  const classicCanvasSize = canvasView ? getCanvasTableSize(normalizedShape, false) : undefined;

  const clipPath = isHexagon
    ? 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)'
    : isOctagon
      ? 'polygon(30% 2%, 70% 2%, 98% 30%, 98% 70%, 70% 98%, 30% 98%, 2% 70%, 2% 30%)'
      : isDiamond
        ? 'polygon(50% 2%, 98% 50%, 50% 98%, 2% 50%)'
        : isTriangle
          ? 'polygon(50% 3%, 98% 96%, 2% 96%)'
          : isTrapezoid
            ? 'polygon(16% 6%, 84% 6%, 98% 94%, 2% 94%)'
            : undefined;

  const shapeClasses = canvasView
    ? {
        rectangle: 'rounded-xl px-3 py-2',
        square: 'rounded-xl p-2',
        round: 'rounded-full p-3',
        oval: 'rounded-[999px] px-5 py-2.5',
        hexagon: 'rounded-2xl p-3',
        octagon: 'rounded-2xl p-3',
        diamond: 'rounded-2xl p-4',
        triangle: 'rounded-2xl pt-8 pb-2 px-4',
        trapezoid: 'rounded-xl px-5 py-2',
        semicircle: 'rounded-t-[999px] rounded-b-lg pt-6 pb-2 px-5',
        couple: 'rounded-full px-4 py-2',
        banquet: 'rounded-xl px-4 py-2',
        l_table: 'rounded-tl-2xl rounded-tr-xl rounded-br-xl rounded-bl-2xl px-3 py-2',
        u_table: 'rounded-t-2xl rounded-b-lg px-4 py-2',
        sofa: 'rounded-t-[26px] rounded-b-xl pt-5 pb-2 px-5',
        double_booth: 'rounded-xl py-4 px-4',
        l_sofa: 'rounded-tl-[26px] rounded-tr-xl rounded-br-xl rounded-bl-[26px] pl-6 pt-5 pr-3 pb-2',
        u_booth: 'rounded-t-[26px] rounded-b-xl pt-5 px-6 pb-2',
        round_booth: 'rounded-t-[999px] rounded-b-3xl pt-5 pb-3 px-5',
        bar: 'rounded-lg pt-3 pb-3 px-3',
        curved_bar: 'rounded-t-[56px] rounded-b-2xl pt-4 pb-3 px-5',
        high_top: 'rounded-full p-3',
        picnic: 'rounded-lg py-4 px-4',
        cabana: 'rounded-2xl p-4 border-dashed border-2',
      }[normalizedShape]
    : `${isRound ? 'rounded-2xl' : 'rounded-xl'} ${compact ? 'min-h-[68px] p-1.5' : 'min-h-[74px] p-2'}`;

  return (
    <button
      type="button"
      data-selected={isSelected ? 'true' : 'false'}
      data-shape={normalizedShape}
      onClick={() => onClick(table)}
      onContextMenu={onContextMenu ? (e) => { e.preventDefault(); onContextMenu(e, table); } : undefined}
      style={{
        ...(classicCanvasSize
          ? { width: classicCanvasSize.width, height: classicCanvasSize.height }
          : {}),
        ...(clipPath ? { clipPath } : {}),
      }}
      className={`
        table-card group relative flex flex-col items-center justify-center
        ${shapeClasses} ${canvasView ? '' : 'w-full'} border
        ${
          isSelected
            ? 'is-selected table-selected !border-blue-500 dark:!border-sky-400 bg-blue-50/95 dark:bg-blue-950/85 ring-2 ring-blue-500 dark:ring-sky-400 shadow-md dark:shadow-[0_0_16px_rgba(56,189,248,0.45)] z-10 scale-[1.02]'
            : `${cardBorderAndBg} shadow-xs hover:shadow-sm`
        }
        transition-all duration-150
        active:scale-95
        ${isDragging ? 'cursor-grabbing' : 'cursor-pointer'} select-none
        ${isEditMode ? 'ring-2 ring-dashed ring-blue-400 bg-blue-50/40' : ''}
        ${isLongHour && !isSelected ? 'animate-long-hour' : ''}
        tap-target
      `}
      title={isHold ? t('reports.statusHold', 'Hold') : isLongHour ? t('tables.longHourAlert', { defaultValue: 'Occupied over 2 hours' }) : undefined}
    >
      {/* Sofa backrest & armrests silhouette (Canvas view) */}
      {isSofa && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-2 right-2 h-3.5 rounded-t-[22px] rounded-b-md bg-black/[0.08] dark:bg-white/[0.12] border-b border-black/[0.08] dark:border-white/[0.12]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3.5 bottom-1.5 left-0 w-3 rounded-r-lg rounded-l-md bg-black/[0.08] dark:bg-white/[0.12] border-r border-black/[0.08] dark:border-white/[0.12]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3.5 bottom-1.5 right-0 w-3 rounded-l-lg rounded-r-md bg-black/[0.08] dark:bg-white/[0.12] border-l border-black/[0.08] dark:border-white/[0.12]"
          />
        </>
      )}

      {/* Booth / L-Sofa / U-Booth silhouettes (Classic canvas mode) */}
      {isDoubleBooth && (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute top-0 left-2 right-2 h-3 rounded-t-xl rounded-b-sm bg-black/[0.08] dark:bg-white/[0.12]" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-2 right-2 h-3 rounded-b-xl rounded-t-sm bg-black/[0.08] dark:bg-white/[0.12]" />
        </>
      )}
      {isLSofa && (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute top-0 left-0 right-2 h-3.5 rounded-tl-[20px] rounded-tr-xl bg-black/[0.08] dark:bg-white/[0.12]" />
          <span aria-hidden="true" className="pointer-events-none absolute top-0 bottom-0 left-0 w-3.5 rounded-l-[20px] bg-black/[0.08] dark:bg-white/[0.12]" />
        </>
      )}
      {isUBooth && (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute top-0 left-0 right-0 h-3.5 rounded-t-[20px] bg-black/[0.08] dark:bg-white/[0.12]" />
          <span aria-hidden="true" className="pointer-events-none absolute top-2 bottom-1 left-0 w-3.5 rounded-l-lg bg-black/[0.08] dark:bg-white/[0.12]" />
          <span aria-hidden="true" className="pointer-events-none absolute top-2 bottom-1 right-0 w-3.5 rounded-r-lg bg-black/[0.08] dark:bg-white/[0.12]" />
        </>
      )}

      {/* Picnic benches / Cabana posts / Curved bar rail (Classic canvas mode) */}
      {isPicnic && (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute top-0 left-2 right-2 h-2.5 rounded-t-md bg-black/[0.1] dark:bg-white/[0.14]" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-2 right-2 h-2.5 rounded-b-md bg-black/[0.1] dark:bg-white/[0.14]" />
        </>
      )}
      {isCabana && (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute top-1 left-1 w-2.5 h-2.5 rounded-full bg-current/35" />
          <span aria-hidden="true" className="pointer-events-none absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-current/35" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-1 left-1 w-2.5 h-2.5 rounded-full bg-current/35" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full bg-current/35" />
        </>
      )}
      {isCurvedBar && (
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-2.5 left-6 right-6 flex items-center justify-between">
          {[0, 1, 2, 3, 4].map((idx) => (
            <span key={idx} className="w-2.5 h-2.5 rounded-full border border-current/25 bg-white dark:bg-slate-800 shadow-xs" />
          ))}
        </span>
      )}

      {/* Bar counter rail & stool dots (Canvas view) */}
      {isBar && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 right-0 h-2 rounded-t-[7px] bg-black/[0.10] dark:bg-white/[0.14]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-2.5 left-5 right-5 flex items-center justify-between"
          >
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className="w-2.5 h-2.5 rounded-full border border-current/20 bg-white dark:bg-slate-800 shadow-xs"
              />
            ))}
          </span>
        </>
      )}

      {/* Corner / Top Status Badge */}
      <span
        className={`absolute font-bold rounded-full flex items-center justify-center gap-0.5 z-10 ${badgeBg} ${
          isCircular
            ? '-top-2 left-1/2 -translate-x-1/2 text-[9px] px-2 py-0.5 whitespace-nowrap'
            : compact
              ? '-top-1 -right-1 text-[9px] px-1.5 py-0.5'
              : '-top-1 -right-1 text-[9.5px] px-1.5 py-0.5'
        } ${isSelected ? 'ring-2 ring-white dark:ring-sky-400 shadow-xs' : ''}`}
      >
        {isHold && <Pause size={compact ? 7 : 8} className="fill-current shrink-0" />}
        {compact ? badgeLetter : badgeText}
      </span>

      {/* Selected Indicator Badge */}
      {isSelected && (
        <span
          className={`absolute bg-blue-600 dark:bg-sky-500 text-white rounded-full p-0.5 shadow-md ring-2 ring-white dark:ring-gray-900 z-20 flex items-center justify-center animate-in zoom-in-75 duration-100 ${
            isCircular ? 'top-1.5 left-1.5' : '-top-1.5 -left-1.5'
          }`}
          title="Selected"
        >
          <Check size={compact ? 8 : 10} strokeWidth={3.5} />
        </span>
      )}

      {/* Table Capacity & Pin indicators */}
      <div
        className={`absolute flex items-center gap-1 z-10 pointer-events-none ${
          isCircular
            ? 'bottom-2 left-1/2 -translate-x-1/2'
            : isSofa
              ? 'top-4 left-4'
              : isBar
                ? 'top-2.5 left-2'
                : 'top-1 left-1.5'
        }`}
      >
        {table.isPinned && !isSelected && (
          <span
            className="bg-blue-500 text-white rounded-full p-0.5 shadow-xs"
            title={t('common.pinned', 'Pinned')}
          >
            <Pin size={compact ? 7 : 8} className="fill-current" />
          </span>
        )}
        {table.capacity > 0 && !compact && (
          <span className="text-[9px] font-semibold text-gray-400 dark:text-gray-500">
            {table.capacity}p
          </span>
        )}
      </div>

      {/* Table Name */}
      <span
        className={`font-bold px-1 truncate max-w-full text-center transition-colors ${
          compact ? 'text-[11px] mb-0' : 'text-xs mb-0.5'
        } ${
          isSelected
            ? 'text-blue-900 dark:text-sky-100 font-extrabold tracking-wide'
            : 'text-gray-900 dark:text-gray-100'
        }`}
      >
        {table.name}
      </span>

      {/* If Free: subtle status note */}
      {!isOccupied && !compact && (
        <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 font-medium">
          {t('tables.statusFree', 'Free')}
        </span>
      )}

      {hasOrderInfo && (
        <div className={`flex flex-col items-center w-full ${compact ? 'mt-0.5 gap-0' : 'mt-0.5 gap-0.5'}`}>
          <span
            className={`font-bold font-mono ${
              isHold
                ? 'text-amber-800 dark:text-amber-300'
                : isSelected
                  ? 'text-blue-950 dark:text-amber-300 font-extrabold'
                  : 'text-rose-700 dark:text-rose-400'
            } ${compact ? 'text-[10px]' : 'text-xs'}`}
          >
            {formatPaise(orderTotal!)}
          </span>
          {orderStartedAt && (
            <span
              className={`flex items-center gap-0.5 font-medium ${
                isSelected ? 'text-blue-800 dark:text-sky-300 font-semibold' : waitColor.text
              } ${isLongHour ? 'animate-pulse font-bold' : ''} ${
                compact ? 'text-[9px]' : 'text-[9px]'
              }`}
            >
              <Clock size={compact ? 8 : 9} />
              {formatElapsedTime(elapsedMins)}
            </span>
          )}
        </div>
      )}

      {isOccupied && !hasOrderInfo && orderStartedAt && (
        <span
          className={`flex items-center gap-0.5 font-medium mt-0.5 ${
            isSelected ? 'text-blue-800 dark:text-sky-300 font-semibold' : waitColor.text
          } ${isLongHour ? 'animate-pulse font-bold' : ''} ${
            compact ? 'text-[9px]' : 'text-[9px]'
          }`}
        >
          <Clock size={compact ? 8 : 9} />
          {formatElapsedTime(elapsedMins)}
        </span>
      )}

      {isOccupied && kotBadge && (
        <span
          className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full border mt-1 leading-tight font-medium ${kotBadge.bg} ${
            compact ? 'text-[8px]' : 'text-[9px]'
          } ${isSelected ? 'ring-1 ring-blue-400/50 dark:ring-sky-400/60' : ''}`}
        >
          <span className={`rounded-full shrink-0 ${kotBadge.dot} ${compact ? 'w-1 h-1' : 'w-1.5 h-1.5'}`} />
          <span className="truncate max-w-[80px]">{kotBadge.label}</span>
        </span>
      )}

      {/* Drag-to-rearrange grip handle */}
      {isDraggable && (
        <span
          data-drag-handle="true"
          title={t('tables.dragToRearrange', 'Drag to rearrange')}
          className={`absolute z-20 p-0.5 rounded text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white/70 dark:hover:bg-slate-800/70 opacity-40 sm:opacity-0 sm:group-hover:opacity-75 hover:!opacity-100 cursor-grab active:cursor-grabbing touch-none transition-opacity ${
            isCircular ? 'bottom-1.5 right-3' : isSofa ? 'bottom-1 right-3.5' : 'bottom-1 right-1'
          }`}
        >
          <GripVertical size={compact ? 11 : 12} />
        </span>
      )}
    </button>
  );
};

export default React.memo(TableCard);
