import React, { useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Armchair, Banknote, Move, RotateCcw, Sparkles, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TableStatus } from '../../../shared/enums';
import type { Table } from '../../../shared/types/table.types';
import TableCard from './TableCard';
import RealisticTableCard from './RealisticTableCard';
import { compareTableNames, formatCurrency } from '../../lib/formatters';
import { resolveCanvasTablePositions } from '../../lib/tableLayout';
import { useTableCanvasDrag, useTableGridDrag } from '../../hooks/useTableDrag';
import { getCanvasTableSize } from '../../../shared/tableShapes';

interface TableOrderInfo {
  grandTotal: number;
  itemCount: number;
  createdAt: string;
  orderStatus?: string;
  orderId?: number;
  kotBadge?: { label: string; bg: string; dot: string };
}

interface TableLayoutProps {
  tables: Table[];
  onTableClick: (table: Table) => void;
  onTableContextMenu?: (e: React.MouseEvent, table: Table) => void;
  viewMode?: 'grid' | 'canvas';
  realisticCanvas?: boolean;
  onTableDragEnd?: (tableId: number, posX: number, posY: number) => void;
  onTableReorder?: (orderedIds: number[]) => void;
  onResetOrder?: () => void;
  onAutoArrangeCanvas?: () => void;
  /** Map of tableId → order summary for occupied tables */
  tableOrders?: Map<number, TableOrderInfo>;
  selectedTableId?: number | null;
}

const TableLayout: React.FC<TableLayoutProps> = ({
  tables,
  onTableClick,
  onTableContextMenu,
  viewMode = 'grid',
  realisticCanvas = false,
  onTableDragEnd,
  onTableReorder,
  onResetOrder,
  onAutoArrangeCanvas,
  tableOrders,
  selectedTableId,
}) => {
  const { t } = useTranslation();
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);

  const dineInCount = tables.filter((t) => t.status === TableStatus.OCCUPIED).length;
  const availableCount = tables.filter((t) => t.status === TableStatus.FREE).length;
  const holdCount = tables.filter(
    (t) => t.status === TableStatus.OCCUPIED && tableOrders?.get(t.id)?.orderStatus === 'hold'
  ).length;

  const activeFloorRevenue = useMemo(() => {
    return tables.reduce((sum, t) => {
      const info = tableOrders?.get(t.id);
      return sum + (info?.grandTotal ?? 0);
    }, 0);
  }, [tables, tableOrders]);

  // Ensure pinned tables always sort ahead of unpinned tables
  const sortedTables = useMemo(() => [...tables].sort(compareTableNames), [tables]);
  const canvasTables = useMemo(() => resolveCanvasTablePositions(sortedTables), [sortedTables]);
  const hasCustomGridOrder = useMemo(
    () => tables.some((tbl) => typeof tbl.sortOrder === 'number'),
    [tables]
  );

  const {
    dragState: gridDragState,
    handleCardPointerDown: handleGridPointerDown,
    handleCardClickCapture: handleGridClickCapture,
  } = useTableGridDrag({
    tables: sortedTables,
    onReorder: onTableReorder,
    pinnedNoticeText: t(
      'tables.pinnedOrderNotice',
      'Pinned tables stay at the top — unpin first to reorder across groups'
    ),
    disabled: viewMode !== 'grid' || !onTableReorder,
  });

  const {
    livePosition: canvasLivePosition,
    handleCanvasPointerDown,
    handleCanvasClickCapture,
  } = useTableCanvasDrag({
    containerRef: canvasContainerRef,
    onDragEnd: onTableDragEnd,
    disabled: viewMode !== 'canvas' || !onTableDragEnd,
  });

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900">
      {/* Stats & quick layout bar */}
      <div className="flex items-center gap-3.5 px-3.5 py-2 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 flex-wrap text-xs select-none">
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
          <span className="text-gray-600 dark:text-gray-400 font-medium">{t('tables.statsDineIn')}</span>
          <span className="font-bold text-gray-900 dark:text-white">{dineInCount}</span>
        </div>
        {holdCount > 0 && (
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span className="text-gray-600 dark:text-gray-400 font-medium">{t('reports.statusHold', 'Hold')}</span>
            <span className="font-bold text-amber-700 dark:text-amber-400">{holdCount}</span>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span className="text-gray-600 dark:text-gray-400 font-medium">{t('tables.statsAvailable')}</span>
          <span className="font-bold text-gray-900 dark:text-white">{availableCount}</span>
        </div>
        <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
          <Armchair size={13} className="text-gray-400" />
          <span>{t('tables.statsTotal', { count: tables.length })}</span>
        </div>

        {activeFloorRevenue > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 font-semibold">
            <Banknote size={12} className="text-emerald-600 dark:text-emerald-400" />
            <span>{t('tables.activeChecks', 'Active Checks')}: {formatCurrency(activeFloorRevenue)}</span>
          </div>
        )}

        {/* Quick arrange actions */}
        {viewMode === 'grid' && hasCustomGridOrder && onResetOrder && (
          <button
            type="button"
            onClick={onResetOrder}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-300 hover:text-blue-700 transition-colors"
            title={t('tables.resetOrderAZ', 'Reset A–Z')}
          >
            <RotateCcw size={11} />
            <span>{t('tables.resetOrderAZ', 'Reset A–Z')}</span>
          </button>
        )}
        {viewMode === 'canvas' && onAutoArrangeCanvas && tables.length > 0 && (
          <button
            type="button"
            onClick={onAutoArrangeCanvas}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
            title={t('tables.autoArrangeCanvas', 'Auto-Arrange')}
          >
            <Sparkles size={11} />
            <span>{t('tables.autoArrangeCanvas', 'Auto-Arrange')}</span>
          </button>
        )}

        {/* Legend */}
        <div className="ml-auto flex items-center gap-3 text-[11px] text-gray-600 dark:text-gray-300 flex-wrap">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> {t('tables.statusFree')}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" /> {t('tables.statusOccupied')}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" /> {t('reports.statusHold', 'Hold')}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-violet-500" /> {t('tables.statusReserved')}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-400" /> {t('tables.statusDirty')}
          </span>
        </div>
      </div>

      {/* Floor plan */}
      <div
        className={`flex-1 overflow-auto p-4 ${
          viewMode === 'canvas'
            ? 'bg-[radial-gradient(#d1d5db_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px] bg-slate-50 dark:bg-slate-900'
            : 'bg-gray-50/60 dark:bg-slate-900/50'
        }`}
      >
        {tables.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 dark:text-gray-500 gap-2 py-16">
            <Armchair size={42} className="opacity-40" />
            <p className="text-xs font-medium">{t('tables.noTablesOnFloor')}</p>
          </div>
        ) : viewMode === 'canvas' ? (
          /* Canvas view: persistent 2D floor plan layout (directly draggable anytime) */
          <div key="canvas" ref={canvasContainerRef} className="relative w-full h-full min-h-[520px] panel-switch-enter">
            {canvasTables.map((table) => {
              const orderInfo = tableOrders?.get(table.id);
              const isDragging = canvasLivePosition?.id === table.id;
              const leftPct = isDragging ? canvasLivePosition.posX : table.posX;
              const topPct = isDragging ? canvasLivePosition.posY : table.posY;
              const size = getCanvasTableSize(table.shape, realisticCanvas);
              return (
                <div
                  key={table.id}
                  onPointerDown={(e) => handleCanvasPointerDown(table, e)}
                  onClickCapture={handleCanvasClickCapture}
                  className={`absolute ${
                    isDragging
                      ? 'z-30 scale-105 opacity-95 transition-none'
                      : 'z-10 transition-all duration-150'
                  }`}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: size.width,
                    height: size.height,
                  }}
                >
                  {realisticCanvas ? (
                    <RealisticTableCard
                      table={table}
                      onClick={onTableClick}
                      onContextMenu={onTableContextMenu}
                      isDraggable={!!onTableDragEnd}
                      isDragging={isDragging}
                      isSelected={selectedTableId === table.id}
                      orderTotal={orderInfo?.grandTotal}
                      orderStartedAt={orderInfo?.createdAt}
                      orderStatus={orderInfo?.orderStatus}
                      kotBadge={orderInfo?.kotBadge}
                    />
                  ) : (
                    <TableCard
                      table={table}
                      canvasView
                      onClick={onTableClick}
                      onContextMenu={onTableContextMenu}
                      isDraggable={!!onTableDragEnd}
                      isDragging={isDragging}
                      isSelected={selectedTableId === table.id}
                      orderTotal={orderInfo?.grandTotal}
                      orderItemCount={orderInfo?.itemCount}
                      orderStartedAt={orderInfo?.createdAt}
                      orderStatus={orderInfo?.orderStatus}
                      kotBadge={orderInfo?.kotBadge}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* Grid view: directly drag-and-drop any table anytime (clicks < 8px still open table normally) */
          <div key="grid" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 gap-3 panel-switch-enter">
            {sortedTables.map((table) => {
              const orderInfo = tableOrders?.get(table.id);
              const isDragging = gridDragState?.draggedId === table.id;
              const isDropTarget = gridDragState?.overId === table.id;
              const isBlockedTarget = gridDragState?.blockedOverId === table.id;

              return (
                <div
                  key={table.id}
                  data-table-drop-id={table.id}
                  onPointerDown={(e) => handleGridPointerDown(table, e)}
                  onClickCapture={handleGridClickCapture}
                  className={`relative transition-all duration-150 rounded-xl ${
                    isDragging ? 'opacity-35 scale-95' : ''
                  } ${
                    isDropTarget ? 'ring-2 ring-blue-500 ring-offset-2 scale-[1.03]' : ''
                  } ${
                    isBlockedTarget ? 'ring-2 ring-amber-400/80 ring-offset-1 opacity-75' : ''
                  }`}
                >
                  <TableCard
                    table={table}
                    onClick={onTableClick}
                    onContextMenu={onTableContextMenu}
                    isDraggable={!!onTableReorder}
                    isDragging={isDragging}
                    isSelected={selectedTableId === table.id}
                    orderTotal={orderInfo?.grandTotal}
                    orderItemCount={orderInfo?.itemCount}
                    orderStartedAt={orderInfo?.createdAt}
                    orderStatus={orderInfo?.orderStatus}
                    kotBadge={orderInfo?.kotBadge}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating drag preview badge */}
      {gridDragState &&
        createPortal(
          <div
            className="fixed top-0 left-0 z-[9999] pointer-events-none flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shadow-lg border bg-white dark:bg-slate-800 text-gray-900 dark:text-white border-blue-400 dark:border-blue-500 will-change-transform"
            style={{
              transform: `translate3d(${gridDragState.pointerX + 14}px, ${gridDragState.pointerY + 14}px, 0)`,
            }}
          >
            {gridDragState.blockedOverId !== null ? (
              <Lock size={12} className="text-amber-500 shrink-0" />
            ) : (
              <Move size={12} className="text-blue-600 dark:text-blue-400 shrink-0" />
            )}
            <span>{gridDragState.draggedName}</span>
          </div>,
          document.body
        )}
    </div>
  );
};

export default TableLayout;
