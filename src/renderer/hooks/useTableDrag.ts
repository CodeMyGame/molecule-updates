import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { reorderIdsByDrop } from '../lib/tableLayout';

const DRAG_BODY_THRESHOLD_PX = 8;
const DRAG_HANDLE_THRESHOLD_PX = 3;
const DRAG_CURSOR_STYLE_ID = 'table-drag-cursor-style';

function setGlobalDragCursor(active: boolean) {
  if (typeof document === 'undefined') return;
  if (active) {
    if (!document.getElementById(DRAG_CURSOR_STYLE_ID)) {
      const style = document.createElement('style');
      style.id = DRAG_CURSOR_STYLE_ID;
      style.textContent =
        'body[data-table-dragging="true"], body[data-table-dragging="true"] * { cursor: grabbing !important; user-select: none !important; }';
      document.head.appendChild(style);
    }
    document.body.setAttribute('data-table-dragging', 'true');
  } else {
    document.body.removeAttribute('data-table-dragging');
  }
}

export interface GridDragState {
  draggedId: number;
  draggedName: string;
  overId: number | null;
  blockedOverId: number | null;
  pointerX: number;
  pointerY: number;
}

interface DraggableGridTable {
  id: number;
  name: string;
  isPinned?: boolean;
}

interface UseTableGridDragOptions<T extends DraggableGridTable> {
  tables: readonly T[];
  onReorder?: (orderedIds: number[]) => void;
  pinnedNoticeText: string;
  disabled?: boolean;
  /** Data attribute used to detect drop targets (defaults to `data-table-drop-id`). */
  dropAttr?: string;
}

export function useTableGridDrag<T extends DraggableGridTable>({
  tables,
  onReorder,
  pinnedNoticeText,
  disabled = false,
  dropAttr = 'data-table-drop-id',
}: UseTableGridDragOptions<T>) {
  const [dragState, setDragState] = useState<GridDragState | null>(null);
  const tablesRef = useRef(tables);
  tablesRef.current = tables;
  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;
  const pinnedNoticeRef = useRef(pinnedNoticeText);
  pinnedNoticeRef.current = pinnedNoticeText;

  const suppressNextClickRef = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      setGlobalDragCursor(false);
    };
  }, []);

  const handleCardPointerDown = useCallback(
    (table: T, e: React.PointerEvent) => {
      if (disabled || !onReorderRef.current) return;
      if (e.button !== 0) return;

      const targetEl = e.target as HTMLElement | null;
      const isFromHandle = Boolean(targetEl?.closest('[data-drag-handle]'));

      // Allow normal vertical/horizontal scrolling on touchscreens unless grabbing the drag handle
      if (e.pointerType === 'touch' && !isFromHandle) return;

      const threshold = isFromHandle ? DRAG_HANDLE_THRESHOLD_PX : DRAG_BODY_THRESHOLD_PX;
      const startX = e.clientX;
      const startY = e.clientY;
      let active = false;
      let latestOverId: number | null = null;
      let latestBlockedOverId: number | null = null;
      let rafId: number | null = null;
      let latestMoveEvent: PointerEvent | null = null;

      cleanupRef.current?.();

      const finish = (commit: boolean) => {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        latestMoveEvent = null;
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
        cleanupRef.current = null;
        setGlobalDragCursor(false);
        setDragState(null);

        if (!active) return;

        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 250);

        if (!commit) return;

        const currentTables = tablesRef.current;
        if (latestBlockedOverId !== null) {
          toast(pinnedNoticeRef.current);
          return;
        }
        if (latestOverId !== null && latestOverId !== table.id) {
          const sourceTable = currentTables.find((tb) => tb.id === table.id);
          const destTable = currentTables.find((tb) => tb.id === latestOverId);
          if (sourceTable && destTable && !!sourceTable.isPinned !== !!destTable.isPinned) {
            toast(pinnedNoticeRef.current);
            return;
          }
          const nextIds = reorderIdsByDrop(currentTables, table.id, latestOverId);
          if (nextIds) {
            onReorderRef.current?.(nextIds);
          }
        }
      };

      const processPointerMove = () => {
        rafId = null;
        const ev = latestMoveEvent;
        if (!ev) return;

        const elements = document.elementsFromPoint(ev.clientX, ev.clientY);
        let hoveredId: number | null = null;
        for (const el of elements) {
          const dropEl = (el as HTMLElement).closest?.(`[${dropAttr}]`) as HTMLElement | null;
          if (dropEl) {
            const parsed = Number(dropEl.getAttribute(dropAttr));
            if (Number.isFinite(parsed) && parsed > 0) {
              hoveredId = parsed;
              break;
            }
          }
        }

        let nextOverId: number | null = null;
        let nextBlockedId: number | null = null;
        if (hoveredId !== null && hoveredId !== table.id) {
          const currentTables = tablesRef.current;
          const sourceTable = currentTables.find((tb) => tb.id === table.id);
          const destTable = currentTables.find((tb) => tb.id === hoveredId);
          if (sourceTable && destTable) {
            if (!!sourceTable.isPinned === !!destTable.isPinned) {
              nextOverId = hoveredId;
            } else {
              nextBlockedId = hoveredId;
            }
          }
        }

        latestOverId = nextOverId;
        latestBlockedOverId = nextBlockedId;

        setDragState({
          draggedId: table.id,
          draggedName: table.name,
          overId: nextOverId,
          blockedOverId: nextBlockedId,
          pointerX: ev.clientX,
          pointerY: ev.clientY,
        });
      };

      const onPointerMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;

        if (!active) {
          if (Math.hypot(dx, dy) < threshold) return;
          active = true;
          setGlobalDragCursor(true);
        }

        ev.preventDefault();
        latestMoveEvent = ev;
        if (rafId === null) {
          rafId = window.requestAnimationFrame(processPointerMove);
        }
      };

      const onPointerUp = () => finish(true);
      const onPointerCancel = () => finish(false);

      window.addEventListener('pointermove', onPointerMove, { passive: false });
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);

      cleanupRef.current = () => {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
      };
    },
    [disabled, dropAttr]
  );

  const handleCardClickCapture = useCallback((e: React.MouseEvent) => {
    if (suppressNextClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressNextClickRef.current = false;
    }
  }, []);

  return {
    dragState,
    handleCardPointerDown,
    handleCardClickCapture,
  };
}

export interface CanvasDragPosition {
  id: number;
  name: string;
  posX: number;
  posY: number;
}

interface UseTableCanvasDragOptions {
  containerRef: React.RefObject<HTMLDivElement | null>;
  onDragEnd?: (tableId: number, posX: number, posY: number) => void;
  disabled?: boolean;
}

export function useTableCanvasDrag({
  containerRef,
  onDragEnd,
  disabled = false,
}: UseTableCanvasDragOptions) {
  const [livePosition, setLivePosition] = useState<CanvasDragPosition | null>(null);
  const onDragEndRef = useRef(onDragEnd);
  onDragEndRef.current = onDragEnd;
  const suppressNextClickRef = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      setGlobalDragCursor(false);
    };
  }, []);

  const handleCanvasPointerDown = useCallback(
    (table: { id: number; name: string; posX: number; posY: number }, e: React.PointerEvent<HTMLElement>) => {
      if (disabled || !onDragEndRef.current) return;
      if (e.button !== 0) return;

      const targetEl = e.target as HTMLElement | null;
      const isFromHandle = Boolean(targetEl?.closest('[data-drag-handle]'));
      if (e.pointerType === 'touch' && !isFromHandle) return;

      const containerEl = containerRef.current;
      if (!containerEl) return;

      const cardRect = e.currentTarget.getBoundingClientRect();
      const offsetX = e.clientX - cardRect.left;
      const offsetY = e.clientY - cardRect.top;
      const threshold = isFromHandle ? DRAG_HANDLE_THRESHOLD_PX : DRAG_BODY_THRESHOLD_PX;
      const startX = e.clientX;
      const startY = e.clientY;
      let active = false;
      let lastPos = { posX: table.posX, posY: table.posY };

      cleanupRef.current?.();

      const computeCoords = (clientX: number, clientY: number) => {
        const containerRect = containerEl.getBoundingClientRect();
        if (containerRect.width <= 0 || containerRect.height <= 0) {
          return lastPos;
        }
        const rawX = Math.round(((clientX - containerRect.left - offsetX) / containerRect.width) * 100);
        const rawY = Math.round(((clientY - containerRect.top - offsetY) / containerRect.height) * 100);
        return {
          posX: Math.max(0, Math.min(rawX, 88)),
          posY: Math.max(0, Math.min(rawY, 86)),
        };
      };

      let canvasRafId: number | null = null;
      let pendingCoords: { posX: number; posY: number } | null = null;

      const finish = (commit: boolean) => {
        if (canvasRafId !== null) {
          window.cancelAnimationFrame(canvasRafId);
          canvasRafId = null;
        }
        pendingCoords = null;
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
        cleanupRef.current = null;
        setGlobalDragCursor(false);
        setLivePosition(null);

        if (!active) return;

        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 250);

        if (commit && (lastPos.posX !== table.posX || lastPos.posY !== table.posY)) {
          onDragEndRef.current?.(table.id, lastPos.posX, lastPos.posY);
        }
      };

      const onPointerMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;

        if (!active) {
          if (Math.hypot(dx, dy) < threshold) return;
          active = true;
          setGlobalDragCursor(true);
        }

        ev.preventDefault();
        lastPos = computeCoords(ev.clientX, ev.clientY);
        pendingCoords = lastPos;
        if (canvasRafId === null) {
          canvasRafId = window.requestAnimationFrame(() => {
            canvasRafId = null;
            if (!pendingCoords) return;
            setLivePosition({
              id: table.id,
              name: table.name,
              posX: pendingCoords.posX,
              posY: pendingCoords.posY,
            });
          });
        }
      };

      const onPointerUp = () => finish(true);
      const onPointerCancel = () => finish(false);

      window.addEventListener('pointermove', onPointerMove, { passive: false });
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);

      cleanupRef.current = () => {
        if (canvasRafId !== null) {
          window.cancelAnimationFrame(canvasRafId);
          canvasRafId = null;
        }
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
      };
    },
    [containerRef, disabled]
  );

  const handleCanvasClickCapture = useCallback((e: React.MouseEvent) => {
    if (suppressNextClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressNextClickRef.current = false;
    }
  }, []);

  return {
    livePosition,
    handleCanvasPointerDown,
    handleCanvasClickCapture,
  };
}
