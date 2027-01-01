import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  ShoppingBag,
  FileText,
  Layers,
  CircleDot,
  ArrowRightLeft,
  Split,
  X,
  PlusCircle,
  Plus,
  Unlock,
  AlertTriangle,
  Edit2,
  Trash2,
  Pin,
  ArrowUpDown,
  ArrowDownAZ,
  ArrowUpZA,
  HelpCircle,
  Receipt,
  Clock,
  Banknote,
  Move,
  Lock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import TransferMergeModal from '../components/tables/TransferMergeModal';
import { useBillingStore } from '../stores/billing.store';
import { syncOrderDiscountToServer } from '../lib/syncOrderDiscount';
import { useMenu } from '../hooks/useMenu';
import { useOrders } from '../hooks/useOrders';
import { ipc } from '../lib/ipc';
import { formatCurrency, compareTableNames, formatElapsedDuration } from '../lib/formatters';
import { useTableGridDrag } from '../hooks/useTableDrag';
import { useSettings } from '../hooks/useSettings';
import MenuGrid from '../components/billing/MenuGrid';
import CartPanel from '../components/billing/CartPanel';
import PaymentModal from '../components/billing/PaymentModal';
import DiscountModal from '../components/billing/DiscountModal';
import BillPreview from '../components/billing/BillPreview';
import ShortcutsModal from '../components/billing/ShortcutsModal';
import VoidReasonModal from '../components/billing/VoidReasonModal';
import ParcelNameModal from '../components/billing/ParcelNameModal';
import TableCard from '../components/tables/TableCard';
import Tooltip from '../components/common/Tooltip';
import { useTranslation } from 'react-i18next';
import {
  resolveOrderItemTaxRateFallback,
  resolveTaxRateForCartLine,
} from '../lib/taxLocalePresets';
import { useTaxTerminology } from '../hooks/useTaxTerminology';
import { WHATSAPP_FEATURE_ENABLED } from '../../shared/featureFlags';
import type { Variation, Addon } from '../hooks/useMenu';
import { getUnsentQtyForMenuItem, hasLimitedStock } from '../lib/menuStock';

interface Table {
  id: number;
  floorId: number;
  name: string;
  floor_name?: string;
  status: any;
  capacity: number;
  posX: number;
  posY: number;
  shape: string;
  isPinned?: boolean;
  sortOrder?: number | null;
}

interface Floor {
  id: number;
  name: string;
}

const ORDER_TYPE_KEYS = [
  { key: 'dine_in' as const, tKey: 'billing.dineIn', icon: UtensilsCrossed },
  { key: 'takeaway' as const, tKey: 'billing.takeaway', icon: ShoppingBag },
];

function getElapsedMinutes(startedAt?: string): number {
  if (!startedAt) return 0;
  const ts = startedAt.endsWith('Z') ? startedAt : startedAt.replace(' ', 'T') + 'Z';
  const mins = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
  return Math.max(0, isNaN(mins) ? 0 : mins);
}

function getOrderStatusBadge(order: any, t: (key: string, options?: any) => string) {
  if (order.status === 'hold') {
    return {
      label: t('billing.orderHeldBadge', { defaultValue: 'Held' }),
      bg: 'bg-amber-100 text-amber-800 border-amber-300',
      dot: 'bg-amber-500',
    };
  }
  const items = order.items || [];
  if (items.length === 0) {
    return {
      label: t('tables.statusOccupied', { defaultValue: 'Occupied' }),
      bg: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800',
      dot: 'bg-rose-500',
    };
  }
  const kotStatuses: string[] = items.map((i: any) => i.kotStatus ?? i.kot_status ?? 'pending');
  const hasPending = kotStatuses.some((s) => s === 'pending');
  const allServed = kotStatuses.length > 0 && kotStatuses.every((s) => s === 'served');
  const allReady = kotStatuses.length > 0 && kotStatuses.every((s) => s === 'ready' || s === 'served');
  const hasReady = kotStatuses.some((s) => s === 'ready');
  const hasPreparing = kotStatuses.some((s) => s === 'preparing');

  if (allReady || hasReady) {
    return {
      label: t('tables.readyForPickup', { defaultValue: 'Ready for Pickup' }),
      bg: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800 font-bold animate-pulse',
      dot: 'bg-emerald-500',
    };
  }
  if (hasPreparing) {
    return {
      label: t('tables.preparingInKitchen', { defaultValue: 'Preparing' }),
      bg: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800 font-semibold',
      dot: 'bg-amber-500',
    };
  }
  if (hasPending) {
    return {
      label: t('tables.kotPending', { defaultValue: 'KOT Pending' }),
      bg: 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/70 dark:text-orange-300 dark:border-orange-800 font-semibold',
      dot: 'bg-orange-500',
    };
  }
  if (allServed) {
    return {
      label: t('billing.kotServed', { defaultValue: 'Served' }),
      bg: 'bg-gray-100 text-gray-700 border-gray-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      dot: 'bg-gray-400',
    };
  }
  return {
    label: t('billing.kotSent', { defaultValue: 'Sent to Kitchen' }),
    bg: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800',
    dot: 'bg-blue-500',
  };
}
const getParcelStatusBadge = getOrderStatusBadge;

const Billing: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    categories,
    filteredItems,
    selectedCategoryId,
    searchQuery,
    loading: menuLoading,
    setSelectedCategoryId,
    setSearchQuery,
    getVariations,
    getAddons,
    refetch: refetchMenu,
    invalidateItemCache,
    reorderItems,
  } = useMenu();

  const {
    activeOrders,
    fetchActiveOrders,
    loading: ordersLoading,
    createOrder,
    holdOrder,
    unholdOrder,
    cancelOrder,
    printKot,
  } = useOrders();

  const { settings, fetchSettings } = useSettings();
  const { t, i18n } = useTranslation();
  const taxTerms = useTaxTerminology();

  useEffect(() => {
    void fetchSettings(['default_tax_rate', 'show_menu_prices', 'show_active_orders_header']);
  }, [fetchSettings]);

  const orderType = useBillingStore((s) => s.orderType);
  const setOrderType = useBillingStore((s) => s.setOrderType);
  const selectedTableId = useBillingStore((s) => s.selectedTableId);
  const setTable = useBillingStore((s) => s.setTable);
  const addToCart = useBillingStore((s) => s.addToCart);
  const addTempItemToCart = useBillingStore((s) => s.addTempItemToCart);
  const currentOrderId = useBillingStore((s) => s.currentOrderId);
  const clearCart = useBillingStore((s) => s.clearCart);
  const cart = useBillingStore((s) => s.cart);
  const syncedItemCount = useBillingStore((s) => s.syncedItemCount);
  const [unsavedSwitchTarget, setUnsavedSwitchTarget] = useState<number | null>(null);
  const [pendingDiscardConfirm, setPendingDiscardConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [tempItemError, setTempItemError] = useState<string>('');
  const applyDiscount = useBillingStore((s) => s.applyDiscount);
  const discount = useBillingStore((s) => s.discount);
  const getSubtotal = useBillingStore((s) => s.getSubtotal);
  const getGrandTotal = useBillingStore((s) => s.getGrandTotal);
  const draftParcelName = useBillingStore((s) => s.parcelName);
  const draftParcelNumber = useBillingStore((s) => s.parcelNumber);
  const loadOrderIntoCart = useBillingStore((s) => s.loadOrderIntoCart);
  const resetForNewTable = useBillingStore((s) => s.resetForNewTable);
  const showKotSeparators = useBillingStore((s) => s.showKotSeparators);
  const toggleKotSeparators = useBillingStore((s) => s.toggleKotSeparators);

  // Sync KOT view preference on mount
  useEffect(() => {
    if (window.electronAPI?.settings?.get) {
      ipc<string | null>(window.electronAPI.settings.get('show_kot_separators'))
        .then((val) => {
          if (val !== null && val !== undefined) {
            useBillingStore.getState().setShowKotSeparators(val === 'true');
          }
        })
        .catch(() => {});
    }
  }, []);

  // Modals
  const [showPayment, setShowPayment] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const isPaymentSubmittingRef = useRef(false);
  const [postPaymentOrderId, setPostPaymentOrderId] = useState<number | null>(null);
  const [showDiscount, setShowDiscount] = useState(false);
  const [showBillPreview, setShowBillPreview] = useState(false);
  const [billPreviewPostPayment, setBillPreviewPostPayment] = useState(false);
  const [billPreviewAutoPrint, setBillPreviewAutoPrint] = useState(false);
  const [billCustomerPhone, setBillCustomerPhone] = useState<string | undefined>();
  const [billCoinInfo, setBillCoinInfo] = useState<{ earned: number; redeemed: number } | undefined>();
  const [vegFilter, setVegFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [nameSort, setNameSort] = useState<'none' | 'asc' | 'desc'>('none');
  const [showTempItemModal, setShowTempItemModal] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showCancelOrderModal, setShowCancelOrderModal] = useState(false);
  const [orderToCancelId, setOrderToCancelId] = useState<number | null>(null);
  const [tempItemName, setTempItemName] = useState('');
  const [tempItemPrice, setTempItemPrice] = useState('');

  const sortedItems = useMemo(() => {
    if (nameSort === 'none') return filteredItems;
    return [...filteredItems].sort((a, b) => {
      const nameA = (a.name || '').toLowerCase();
      const nameB = (b.name || '').toLowerCase();
      if (nameSort === 'asc') return nameA.localeCompare(nameB);
      return nameB.localeCompare(nameA);
    });
  }, [filteredItems, nameSort]);

  // --- Resizable panel state ---
  const [cartWidth, setCartWidth] = useState(310);
  const [menuHeightPercent, setMenuHeightPercent] = useState(75);
  const [floorSidebarWidth, setFloorSidebarWidth] = useState(128);
  const mainRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);

  const startDrag = useCallback((onMove: (e: globalThis.PointerEvent) => void) => {
    let animId: number | null = null;
    let latestEvent: globalThis.PointerEvent | null = null;

    const throttledMove = (e: globalThis.PointerEvent) => {
      latestEvent = e;
      if (animId === null) {
        animId = requestAnimationFrame(() => {
          animId = null;
          if (latestEvent) {
            onMove(latestEvent);
          }
        });
      }
    };

    const onUp = () => {
      if (animId !== null) {
        cancelAnimationFrame(animId);
        animId = null;
      }
      document.removeEventListener('pointermove', throttledMove);
      document.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('pointermove', throttledMove);
    document.addEventListener('pointerup', onUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, []);

  const onCartHandleDown = useCallback(() => {
    startDrag((e) => {
      if (!mainRef.current) return;
      const rect = mainRef.current.getBoundingClientRect();
      const newWidth = rect.right - e.clientX;
      setCartWidth(Math.max(220, Math.min(500, newWidth)));
    });
  }, [startDrag]);

  const onMenuTableHandleDown = useCallback(() => {
    let animId: number | null = null;
    let latestEvent: globalThis.PointerEvent | null = null;

    const onMove = (e: globalThis.PointerEvent) => {
      latestEvent = e;
      if (animId === null) {
        animId = requestAnimationFrame(() => {
          animId = null;
          if (latestEvent && leftRef.current) {
            const rect = leftRef.current.getBoundingClientRect();
            const percent = ((latestEvent.clientY - rect.top) / rect.height) * 100;
            setMenuHeightPercent(Math.max(30, Math.min(90, percent)));
          }
        });
      }
    };

    const onUp = () => {
      if (animId !== null) {
        cancelAnimationFrame(animId);
        animId = null;
      }
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
  }, []);

  const onFloorHandleDown = useCallback(() => {
    startDrag((e) => {
      const target = (e.target as HTMLElement).closest('[data-table-picker]');
      const container = document.querySelector('[data-table-picker]');
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const newWidth = e.clientX - rect.left;
      setFloorSidebarWidth(Math.max(80, Math.min(220, newWidth)));
    });
  }, [startDrag]);
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = document.getElementById('header-center-slot');
    if (el) {
      setHeaderSlot(el);
      const handleWheel = (e: WheelEvent) => {
        if (e.deltaY !== 0) {
          e.preventDefault();
          el.scrollLeft += e.deltaY;
        }
      };
      el.addEventListener('wheel', handleWheel, { passive: false });
      return () => {
        el.removeEventListener('wheel', handleWheel);
        el.innerHTML = '';
      };
    }
  }, []);

  useEffect(() => {
    if (headerSlot && settings.show_active_orders_header !== 'true') {
      headerSlot.innerHTML = '';
    }
  }, [headerSlot, settings.show_active_orders_header]);

  // Tables
  const [tables, setTables] = useState<Table[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [tablesLoading, setTablesLoading] = useState(true);
  const [billingFloorId, setBillingFloorIdState] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('billing.activeFloorId');
      const parsed = saved ? Number(saved) : NaN;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    } catch {
      return null;
    }
  });
  const setBillingFloorId = useCallback((id: number | null) => {
    setBillingFloorIdState(id);
    try {
      if (id !== null) {
        localStorage.setItem('billing.activeFloorId', String(id));
      } else {
        localStorage.removeItem('billing.activeFloorId');
      }
    } catch {
      // ignore
    }
  }, []);
  const billingFloorTables = useMemo(
    () => tables.filter((t) => t.floorId === billingFloorId).sort(compareTableNames),
    [tables, billingFloorId]
  );
  const handleBillingTableReorder = useCallback(async (nextIds: number[]) => {
    const rank = new Map(nextIds.map((id, idx) => [id, idx]));
    setTables((prev) =>
      prev
        .map((tb) => (rank.has(tb.id) ? { ...tb, sortOrder: rank.get(tb.id)! } : tb))
        .sort(compareTableNames)
    );
    try {
      await ipc(window.electronAPI.tables.reorder(nextIds));
    } catch {
      // ignore
    }
  }, []);
  const {
    dragState: billingDragState,
    handleCardPointerDown: handleBillingCardPointerDown,
    handleCardClickCapture: handleBillingCardClickCapture,
  } = useTableGridDrag({
    tables: billingFloorTables,
    onReorder: handleBillingTableReorder,
    pinnedNoticeText: t(
      'tables.pinnedOrderNotice',
      'Pinned tables stay at the top — unpin first to reorder across groups'
    ),
  });
  const [tableOrdersMap, setTableOrdersMap] = useState<
    Map<
      number,
      {
        grandTotal: number;
        itemCount: number;
        createdAt: string;
        orderStatus?: string;
        orderId?: number;
        kotBadge?: { label: string; bg: string; dot: string };
      }
    >
  >(new Map());
  const [showAddFloorDialog, setShowAddFloorDialog] = useState(false);
  const [newFloorName, setNewFloorName] = useState('');
  const [savingFloor, setSavingFloor] = useState(false);
  const [showAddTableDialog, setShowAddTableDialog] = useState(false);
  const [newTableForm, setNewTableForm] = useState({ name: '', capacity: '4' });
  const [savingTable, setSavingTable] = useState(false);

  const handleQuickAddFloor = async () => {
    if (!newFloorName.trim()) return;
    setSavingFloor(true);
    try {
      const floor = await ipc<Floor>(window.electronAPI.tables.createFloor(newFloorName.trim()));
      const refreshed = await ipc<Floor[]>(window.electronAPI.tables.getFloors());
      setFloors(refreshed ?? []);
      if (floor) setBillingFloorId(floor.id);
      setNewFloorName('');
      setShowAddFloorDialog(false);
    } catch (err) {
      console.error('Failed to create floor', err);
    } finally {
      setSavingFloor(false);
    }
  };

  const handleQuickAddTable = async () => {
    if (!newTableForm.name.trim() || !billingFloorId) return;
    setSavingTable(true);
    try {
      await ipc(window.electronAPI.tables.create({
        floorId: billingFloorId,
        name: newTableForm.name.trim(),
        capacity: parseInt(newTableForm.capacity) || 4,
        shape: 'rectangle',
        posX: 0,
        posY: 0,
      }));
      const refreshed = await ipc<Table[]>(window.electronAPI.tables.getAll());
      setTables(refreshed ?? []);
      setNewTableForm({ name: '', capacity: '4' });
      setShowAddTableDialog(false);
    } catch (err) {
      console.error('Failed to create table', err);
    } finally {
      setSavingTable(false);
    }
  };

  // Offers
  const [activeOffers, setActiveOffers] = useState<any[]>([]);
  const [autoAppliedOfferId, setAutoAppliedOfferId] = useState<number | null>(null);

  useEffect(() => {
    try {
      ipc<any[]>(window.electronAPI.offers.getActive())
        .then((o) => setActiveOffers(o ?? []))
        .catch(() => {});
    } catch { /* offers API not available */ }
  }, []);

  // Auto-apply best offer when subtotal changes
  useEffect(() => {
    if (activeOffers.length === 0 || cart.length === 0) {
      if (autoAppliedOfferId !== null && discount?.reason?.startsWith('Auto:')) {
        applyDiscount(null);
        setAutoAppliedOfferId(null);
      }
      return;
    }
    const subtotal = getSubtotal();
    // Find best (highest discount) applicable offer
    let bestOffer: any = null;
    let bestDiscount = 0;
    for (const offer of activeOffers) {
      if (subtotal < offer.minOrderAmount) continue;
      let discountAmt = offer.type === 'percentage'
        ? Math.round((subtotal * offer.value) / 100)
        : offer.value;
      if (offer.maxDiscount) discountAmt = Math.min(discountAmt, offer.maxDiscount);
      if (discountAmt > bestDiscount) { bestDiscount = discountAmt; bestOffer = offer; }
    }
    if (bestOffer) {
      // Only auto-apply if no manual discount OR previous auto-offer was applied
      if (!discount || discount.reason?.startsWith('Auto:')) {
        const nextType = bestOffer.type === 'percentage' ? 'percent' : 'flat';
        const nextValue = bestOffer.value;
        const nextReason = `Auto: ${bestOffer.name}`;
        if (
          discount?.type !== nextType ||
          discount?.value !== nextValue ||
          discount?.reason !== nextReason
        ) {
          applyDiscount({
            type: nextType,
            value: nextValue,
            reason: nextReason,
          });
        }
        if (autoAppliedOfferId !== bestOffer.id) {
          setAutoAppliedOfferId(bestOffer.id);
        }
      }
    } else if (autoAppliedOfferId !== null && discount?.reason?.startsWith('Auto:')) {
      // Order dropped below threshold — remove auto offer
      applyDiscount(null);
      setAutoAppliedOfferId(null);
    }
  }, [cart, activeOffers]);

  const currentTableName = useMemo(
    () => tables.find((t) => t.id === selectedTableId)?.name,
    [tables, selectedTableId]
  );

  const handleOpenDiscount = useCallback(() => setShowDiscount(true), []);
  const handleClosePayment = useCallback(() => {
    setShowPayment(false);
    const params = new URLSearchParams(location.search);
    if (params.get('action') === 'pay') {
      navigate(location.pathname, { replace: true });
    }
  }, [location.pathname, location.search, navigate]);
  const handleCloseParcelModal = useCallback(() => setShowParcelModal(false), []);
  const handleCloseDiscount = useCallback(() => setShowDiscount(false), []);
  const handleCloseBillPreview = useCallback(() => {
    setShowBillPreview(false);
    if (billPreviewPostPayment) {
      setBillPreviewPostPayment(false);
      clearCart();
    }
    setBillPreviewAutoPrint(false);
    setPostPaymentOrderId(null);
    setBillCustomerPhone(undefined);
    setBillCoinInfo(undefined);
  }, [billPreviewPostPayment, clearCart]);
  const handleCloseShortcuts = useCallback(() => setShowShortcuts(false), []);
  const handleCloseCancelOrder = useCallback(() => {
    setShowCancelOrderModal(false);
    setOrderToCancelId(null);
  }, []);

  // Keep server order totals in sync when discount changes on an existing order (auto-offers, etc.)
  useEffect(() => {
    if (!currentOrderId || billPreviewPostPayment) return;
    const timer = setTimeout(() => {
      if (!billPreviewPostPayment && useBillingStore.getState().currentOrderId === currentOrderId) {
        syncOrderDiscountToServer(currentOrderId, discount).catch(() => {});
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [discount, currentOrderId, billPreviewPostPayment]);

  // Fetch tables
  const refreshTables = useCallback(() => {
    ipc<Table[]>(window.electronAPI.tables.getAll())
      .then((t) => setTables(t ?? []))
      .catch(() => {});
  }, []);

  const handleCartItemRemoved = useCallback(() => {
    refreshTables();
  }, [refreshTables]);

  // Derive table-card totals directly from activeOrders so they update on every
  // 5s poll. (Previously this fetched per-table over IPC only when `tables`
  // changed, which left totals stale when the cashier or a waiter tablet
  // appended items to an existing order.)
  useEffect(() => {
    const map = new Map<
      number,
      {
        grandTotal: number;
        itemCount: number;
        createdAt: string;
        orderStatus?: string;
        orderId?: number;
        kotBadge?: { label: string; bg: string; dot: string };
      }
    >();
    for (const order of activeOrders) {
      const tableId = (order as any).tableId ?? (order as any).table_id;
      if (!tableId) continue;
      map.set(tableId, {
        grandTotal: (order as any).grandTotal ?? 0,
        itemCount: ((order as any).items ?? []).length,
        createdAt: (order as any).createdAt ?? '',
        orderStatus: order.status,
        orderId: order.id,
        kotBadge: getOrderStatusBadge(order, t),
      });
    }
    setTableOrdersMap(map);
  }, [activeOrders, t]);

  const activeParcels = useMemo(() => {
    return activeOrders.filter(
      (o: any) =>
        (o.orderType === 'takeaway' || o.order_type === 'takeaway' || (!o.tableId && !o.table_id)) &&
        (o.status === 'active' || o.status === 'hold')
    );
  }, [activeOrders]);

  const activeDineInCount = useMemo(() => {
    return activeOrders.filter(
      (o: any) =>
        (o.orderType === 'dine_in' || o.order_type === 'dine_in' || (o.tableId ?? o.table_id)) &&
        (o.status === 'active' || o.status === 'hold')
    ).length;
  }, [activeOrders]);

  const [showParcelModal, setShowParcelModal] = useState(false);

  const handleNewParcel = useCallback(() => {
    setShowParcelModal(true);
  }, []);

  const handleConfirmParcelName = useCallback(
    async (name: string | null) => {
      let nextNum: number | null = null;
      try {
        if (window.electronAPI?.orders?.getNextParcelNumber) {
          nextNum = await ipc<number>(window.electronAPI.orders.getNextParcelNumber());
        }
      } catch {}
      useBillingStore.getState().resetForTakeaway(name, nextNum ?? activeParcels.length + 1);
    },
    [activeParcels.length]
  );

  // Fetch floors once (keep persisted active floor if still present)
  useEffect(() => {
    ipc<Floor[]>(window.electronAPI.tables.getFloors())
      .then((f) => {
        const list = f ?? [];
        setFloors(list);
        if (list.length > 0) {
          setBillingFloorIdState((curr) => {
            const valid = curr !== null && list.some((fl) => fl.id === curr);
            const nextId = valid ? curr : list[0].id;
            try {
              localStorage.setItem('billing.activeFloorId', String(nextId));
            } catch {
              // ignore
            }
            return nextId;
          });
        }
      })
      .catch(() => {});
  }, []);

  // Apply default_order_type setting on first load (only when no order is in progress)
  useEffect(() => {
    if (!currentOrderId) {
      const defaultType = settings.default_order_type as typeof orderType | undefined;
      if (defaultType && defaultType !== orderType) {
        setOrderType(defaultType);
      }
    }
  }, [settings.default_order_type]);

  // Fetch tables and auto-select first free table for new orders
  useEffect(() => {
    ipc<Table[]>(window.electronAPI.tables.getAll())
      .then((t) => {
        const allTables = t ?? [];
        setTables(allTables);
        // Read fresh store state to avoid stale closure race with the default order type effect
        const { orderType: freshType, selectedTableId: freshTableId, currentOrderId: freshOrderId } =
          useBillingStore.getState();
        if (freshType === 'dine_in' && !freshTableId && !freshOrderId) {
          const firstFree = allTables.find((tb) => tb.status === 'free');
          if (firstFree) {
            setTable(firstFree.id);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        setTablesLoading(false);
      });
  }, []);

  // Fetch active orders on mount + poll every 5s so kitchen status changes
  // (Accept/Ready/Served from a tablet) reflect in the order pills automatically.
  // Pauses when window is hidden/minimized to save CPU and battery.
  // Also pauses during active cart editing (cart.length > 0) or menu searching (searchQuery)
  // to avoid jitter and state update contention during customer order taking.
  const isBrowsingOrEditingRef = useRef(false);
  isBrowsingOrEditingRef.current = cart.length > 0 || !!searchQuery.trim();

  useEffect(() => {
    fetchActiveOrders();
    const pollInterval = settings.show_active_orders_header === 'true' ? 6000 : 10000;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (isBrowsingOrEditingRef.current) return;
      fetchActiveOrders();
    }, pollInterval);
    const onVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden && !isBrowsingOrEditingRef.current) {
        fetchActiveOrders();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fetchActiveOrders]);

  // Detect orders transitioning to "Ready" (all items ready/served, none pending)
  // AND newly-created orders coming from waiter tablets, then notify the cashier.
  const prevOrderReadyRef = useRef<Map<number, boolean>>(new Map());
  const seenOrderIdsRef = useRef<Set<number> | null>(null);
  // Baselines must wait until the first fetch actually completes; otherwise
  // the initial empty `activeOrders` becomes the baseline and every existing
  // order shows up as "new" the moment the fetch returns.
  const baselineSetRef = useRef(false);
  const seenLoadingRef = useRef(false);
  const billingAudioCtxRef = useRef<AudioContext | null>(null);

  const playBillingChime = (frequency: number, duration: number) => {
    try {
      const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!Ctor) return;
      const ctx: AudioContext = billingAudioCtxRef.current ?? new Ctor();
      billingAudioCtxRef.current = ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (ctx.state !== 'running') return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.6, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration);
    } catch {
      // ignore
    }
  };

  // Unlock audio on first user gesture so chimes actually play.
  useEffect(() => {
    const unlock = () => {
      if (billingAudioCtxRef.current && billingAudioCtxRef.current.state === 'running') return;
      try {
        const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!Ctor) return;
        const ctx: AudioContext = billingAudioCtxRef.current ?? new Ctor();
        billingAudioCtxRef.current = ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch { /* ignore */ }
    };
    const events: (keyof DocumentEventMap)[] = ['pointerdown', 'keydown'];
    events.forEach((e) => document.addEventListener(e, unlock, { passive: true }));
    return () => events.forEach((e) => document.removeEventListener(e, unlock));
  }, []);

  useEffect(() => {
    if (ordersLoading) seenLoadingRef.current = true;

    const next = new Map<number, boolean>();
    const justBecameReady: any[] = [];
    const ids = new Set<number>();
    const justArrived: any[] = [];

    for (const order of activeOrders) {
      ids.add(order.id);
      const items = (order as any).items ?? [];
      const statuses: string[] = items.map((i: any) => i.kotStatus ?? i.kot_status ?? 'pending');
      const isReady =
        statuses.length > 0 &&
        statuses.every((s) => s === 'ready' || s === 'served') &&
        statuses.some((s) => s === 'ready');

      const wasReady = prevOrderReadyRef.current.get(order.id);
      if (isReady && wasReady === false) {
        justBecameReady.push(order);
      }
      next.set(order.id, isReady);
    }
    prevOrderReadyRef.current = next;

    // Wait until the first fetch has actually completed before establishing the
    // baseline. The initial render has activeOrders=[] (loading hasn't started yet),
    // so baselining there would falsely flag every existing order as "new" once
    // the fetch returns.
    if (!baselineSetRef.current) {
      if (seenLoadingRef.current && !ordersLoading) {
        seenOrderIdsRef.current = ids;
        baselineSetRef.current = true;
      }
      return;
    }

    if (seenOrderIdsRef.current) {
      for (const order of activeOrders) {
        if (!seenOrderIdsRef.current.has(order.id)) {
          justArrived.push(order);
        }
      }
    }
    seenOrderIdsRef.current = ids;

    if (justBecameReady.length > 0) {
      for (const order of justBecameReady) {
        toast.success(
          t('billing.kotReadyToast', { orderNumber: String(order.id).padStart(3, '0') }),
          { duration: 6000, icon: '🔔' },
        );
      }
      playBillingChime(1046, 0.6); // C6
    }

    if (justArrived.length > 0) {
      for (const order of justArrived) {
        const tableId = (order as any).tableId ?? (order as any).table_id;
        const tableName = tables.find((t) => t.id === tableId)?.name;
        const orderNumStr = String(order.id).padStart(3, '0');
        toast.success(
          tableName
            ? t('billing.newOrderFromTableToast', { orderNumber: orderNumStr, tableName, defaultValue: 'New order #{{orderNumber}} on {{tableName}}' })
            : t('billing.newOrderToast', { orderNumber: orderNumStr, defaultValue: 'New order #{{orderNumber}} received' }),
          { duration: 6000, icon: '🛎️' },
        );
      }
      playBillingChime(880, 0.5);
      // Refresh table statuses so new occupations show up
      refreshTables();
    }
  }, [activeOrders, ordersLoading, t, tables, refreshTables]);

  // Helper to load a table's existing order into the cart
  const loadTableOrder = useCallback(
    async (tableId: number) => {
      const order = await ipc<any>(window.electronAPI.orders.getByTable(tableId));
      if (order) {
        const cartItems = (order.items || []).map((oi: any) => {
          const addons = (oi.addons ?? []).map((a: any) => ({
            id: a.addonId ?? a.addon_id ?? a.id,
            name: a.name,
            price: a.price,
          }));
          const addonsTotal = addons.reduce((sum: number, a: any) => sum + (a.price ?? 0), 0);
          const unitPrice = oi.unitPrice ?? oi.unit_price ?? 0;
          const basePrice = Math.max(0, unitPrice - addonsTotal);

          return {
            menuItem: {
              id: oi.menuItemId ?? oi.menu_item_id ?? 0,
              name: oi.name?.split(' (')[0] ?? oi.name,
              basePrice,
              categoryId: 0,
              taxRate: resolveOrderItemTaxRateFallback(
                oi.taxRate ?? oi.tax_rate,
                settings.default_tax_rate,
                i18n.language
              ),
              isVeg: false,
            },
            variation: oi.variationId
              ? { id: oi.variationId, name: oi.name?.match(/\(([^)]+)\)/)?.[1] ?? '', priceDelta: 0 }
              : undefined,
            addons,
            quantity: oi.quantity,
            unitPrice,
            total: unitPrice * oi.quantity,
            notes: oi.notes,
            sourceTableName: oi.sourceTableName ?? oi.source_table_name ?? undefined,
            orderItemId: oi.id,
            kotNumber: oi.kotNumber ?? oi.kot_number ?? undefined,
            kotStatus: oi.kotStatus ?? oi.kot_status ?? undefined,
            createdAt: oi.createdAt ?? oi.created_at ?? undefined,
          };
        });
        const orderDiscount = order.discountType
          ? { type: order.discountType === 'percentage' ? 'percent' : order.discountType, value: order.discountValue ?? 0, reason: order.discountReason }
          : null;
        const splitInfo = {
          splitFromOrderId: order.splitFromOrderId ?? (order as any).split_from_order_id ?? null,
          splitFromOrderNumber: order.splitFromOrderNumber ?? (order as any).split_from_order_number ?? null,
        };
        loadOrderIntoCart(order.id, tableId, cartItems, cartItems.length, order.orderType ?? order.order_type, orderDiscount, order.notes, order.kots ?? [], order.outboundTransfers ?? [], splitInfo, order.status, order.customerId ?? (order as any).customer_id ?? null, order.parcelName ?? (order as any).parcel_name ?? null, order.parcelNumber ?? (order as any).parcel_number ?? null);
      } else {
        resetForNewTable(tableId);
      }
    },
    [loadOrderIntoCart, resetForNewTable, settings.default_tax_rate, i18n.language]
  );

  // Sync deep-link query params (?tableId=X, ?action=pay|preview) from AI Assistant or shortcuts
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tableIdParam = params.get('tableId');
    const action = params.get('action');
    if (tableIdParam) {
      const tid = parseInt(tableIdParam, 10);
      if (!Number.isNaN(tid) && selectedTableId !== tid) {
        void loadTableOrder(tid);
        return;
      }
      if (!action && !Number.isNaN(tid) && selectedTableId === tid) {
        navigate(location.pathname, { replace: true });
      }
    }
    if (action === 'pay' && (currentOrderId || cart.length > 0)) {
      setShowPayment(true);
      navigate(location.pathname, { replace: true });
    } else if (action === 'preview' && (currentOrderId || cart.length > 0)) {
      setShowBillPreview(true);
      navigate(location.pathname, { replace: true });
    }
  }, [location.search, selectedTableId, currentOrderId, cart.length, loadTableOrder, navigate, location.pathname]);

  // Handle table switch — auto-save unsaved cart, then load existing order or start fresh
  const handleTableSwitch = useCallback(
    async (tableId: number | null) => {
      if (tableId === null) {
        setTable(null);
        return;
      }
      if (tableId === selectedTableId) return;

      // Warn if there are un-KOT'd items in the cart before switching away
      const hasUnsavedItems =
        cart.length > 0 && (!currentOrderId || cart.length > syncedItemCount);
      if (hasUnsavedItems && selectedTableId) {
        setUnsavedSwitchTarget(tableId);
        return;
      }

      try {
        await loadTableOrder(tableId);
      } catch {
        resetForNewTable(tableId);
      }
    },
    [selectedTableId, setTable, loadTableOrder, resetForNewTable, cart, currentOrderId, syncedItemCount]
  );

  // --- Table context menu: transfer, merge, split ---
  const [transferMenu, setTransferMenu] = useState<{
    sourceTableId: number;
    orderId: number;
    x: number;
    y: number;
  } | null>(null);

  const [transferMergeModal, setTransferMergeModal] = useState<{
    mode: 'transfer' | 'merge';
    table: Table;
    orderId: number;
    initialSelectedItemId?: number;
  } | null>(null);

  // Split bill state
  const [splitModal, setSplitModal] = useState<{
    orderId: number;
    sourceTableId: number;
    items: { id: number; name: string; quantity: number; total: number; selected: boolean }[];
    step: 'items' | 'table';
    targetTableId?: number;
  } | null>(null);

  const handleTableContextMenu = useCallback(
    async (e: React.MouseEvent, table: Table) => {
      e.preventDefault();
      const order = await ipc<any>(window.electronAPI.orders.getByTable(table.id)).catch(() => null);
      const orderId = order ? order.id : 0;
      setTransferMenu({ sourceTableId: table.id, orderId, x: e.clientX, y: e.clientY });
    },
    []
  );

  const handleTransferMergeSuccess = useCallback(
    async (targetTableId: number, isPartial: boolean) => {
      refreshTables();
      if (!transferMergeModal) return;
      const sourceId = transferMergeModal.table.id;
      if (selectedTableId === sourceId) {
        if (isPartial) {
          const activeSourceOrder = await ipc<any>(window.electronAPI.orders.getByTable(sourceId)).catch(() => null);
          if (activeSourceOrder?.id) {
            await loadTableOrder(sourceId);
          } else {
            await loadTableOrder(targetTableId);
          }
        } else {
          await loadTableOrder(targetTableId);
        }
      } else if (selectedTableId === targetTableId) {
        await loadTableOrder(targetTableId);
      }
    },
    [transferMergeModal, selectedTableId, refreshTables, loadTableOrder]
  );

  // Edit / delete table from context menu
  const [editTableDialog, setEditTableDialog] = useState<Table | null>(null);
  const [editTableForm, setEditTableForm] = useState({ name: '', capacity: '4' });
  const [savingEditTable, setSavingEditTable] = useState(false);
  const handleSaveEditTable = async () => {
    if (!editTableDialog || !editTableForm.name.trim()) return;
    setSavingEditTable(true);
    try {
      await ipc(window.electronAPI.tables.update(editTableDialog.id, {
        name: editTableForm.name.trim(),
        capacity: parseInt(editTableForm.capacity) || 4,
      }));
      const refreshed = await ipc<Table[]>(window.electronAPI.tables.getAll());
      setTables(refreshed ?? []);
      setEditTableDialog(null);
    } catch (err) {
      console.error('Failed to update table', err);
    } finally {
      setSavingEditTable(false);
    }
  };
  const [deleteTableConfirm, setDeleteTableConfirm] = useState<Table | null>(null);
  const [deleteTableError, setDeleteTableError] = useState<string | null>(null);
  const [allowForceDeleteTable, setAllowForceDeleteTable] = useState(false);
  const handleDeleteTable = (table: Table) => {
    setDeleteTableError(null);
    setAllowForceDeleteTable(false);
    setDeleteTableConfirm(table);
  };
  const confirmDeleteTable = async () => {
    if (!deleteTableConfirm) return;
    try {
      await ipc(window.electronAPI.tables.delete(deleteTableConfirm.id));
      const refreshed = await ipc<Table[]>(window.electronAPI.tables.getAll());
      setTables(refreshed ?? []);
      setDeleteTableConfirm(null);
    } catch (err: any) {
      setDeleteTableError(err?.message ?? t('billingPage.failedToDelete'));
      setAllowForceDeleteTable(true);
    }
  };
  const forceDeleteTableAction = async () => {
    if (!deleteTableConfirm) return;
    try {
      await ipc(window.electronAPI.tables.forceDelete(deleteTableConfirm.id));
      const refreshed = await ipc<Table[]>(window.electronAPI.tables.getAll());
      setTables(refreshed ?? []);
      setDeleteTableConfirm(null);
      setAllowForceDeleteTable(false);
    } catch (err: any) {
      setDeleteTableError(err?.message ?? t('billingPage.failedToForceDelete'));
    }
  };

  // Floor context menu
  const [floorContextMenu, setFloorContextMenu] = useState<{ x: number; y: number; floor: Floor } | null>(null);
  const [editFloorDialog, setEditFloorDialog] = useState<Floor | null>(null);
  const [editFloorName, setEditFloorName] = useState('');
  const handleSaveEditFloor = async () => {
    if (!editFloorDialog || !editFloorName.trim()) return;
    try {
      await ipc(window.electronAPI.tables.updateFloor(editFloorDialog.id, editFloorName.trim()));
      const refreshed = await ipc<Floor[]>(window.electronAPI.tables.getFloors());
      setFloors(refreshed ?? []);
      setEditFloorDialog(null);
    } catch (err: any) {
      toast.error(err?.message ?? t('billingPage.failedToRename'));
    }
  };
  const [deleteFloorConfirm, setDeleteFloorConfirm] = useState<Floor | null>(null);
  const [deleteFloorError, setDeleteFloorError] = useState<string | null>(null);
  const [allowForceDeleteFloor, setAllowForceDeleteFloor] = useState(false);
  const handleDeleteFloor = (floor: Floor) => {
    const hasTables = tables.some((t) => t.floorId === floor.id);
    setDeleteFloorError(hasTables ? t('billingPage.floorStillHasTables') : null);
    setAllowForceDeleteFloor(hasTables);
    setDeleteFloorConfirm(floor);
  };
  const refreshFloorsAndTables = async (deletedFloorId: number) => {
    const [fl, tb] = await Promise.all([
      ipc<Floor[]>(window.electronAPI.tables.getFloors()),
      ipc<Table[]>(window.electronAPI.tables.getAll()),
    ]);
    setFloors(fl ?? []);
    setTables(tb ?? []);
    if (billingFloorId === deletedFloorId) setBillingFloorId(fl && fl[0] ? fl[0].id : null);
  };
  const confirmDeleteFloor = async () => {
    if (!deleteFloorConfirm) return;
    try {
      await ipc(window.electronAPI.tables.deleteFloor(deleteFloorConfirm.id));
      await refreshFloorsAndTables(deleteFloorConfirm.id);
      setDeleteFloorConfirm(null);
    } catch (err: any) {
      setDeleteFloorError(err?.message ?? t('billingPage.failedToDelete'));
      setAllowForceDeleteFloor(true);
    }
  };
  const forceDeleteFloorAction = async () => {
    if (!deleteFloorConfirm) return;
    try {
      await ipc(window.electronAPI.tables.forceDeleteFloor(deleteFloorConfirm.id));
      await refreshFloorsAndTables(deleteFloorConfirm.id);
      setDeleteFloorConfirm(null);
      setAllowForceDeleteFloor(false);
    } catch (err: any) {
      setDeleteFloorError(err?.message ?? t('billingPage.failedToForceDelete'));
    }
  };

  const handleOpenSplitBill = useCallback(
    async (targetOrderId?: number, targetSourceTableId?: number) => {
      const ordId = targetOrderId ?? transferMenu?.orderId;
      const srcTblId = targetSourceTableId ?? transferMenu?.sourceTableId ?? 0;
      if (!ordId) return;
      try {
        const order = await ipc<any>(window.electronAPI.orders.getById(ordId));
        if (!order?.items?.length) { toast.error(t('billingPage.noItemsToSplit')); return; }
        setSplitModal({
          orderId: ordId,
          sourceTableId: srcTblId,
          items: order.items.map((oi: any) => ({
            id: oi.id,
            name: oi.name,
            quantity: oi.quantity,
            total: (oi.unitPrice ?? oi.unit_price) * oi.quantity,
            selected: false,
          })),
          step: 'items',
        });
      } catch (err: any) {
        toast.error(err?.message ?? t('billingPage.failedToLoadOrder'));
      }
      setTransferMenu(null);
    },
    [transferMenu, t]
  );

  const handleOpenCartTransfer = useCallback((initialOrderItemId?: number) => {
    if (!currentOrderId) return;
    const tbl = tables.find((t) => t.id === selectedTableId) || {
      id: selectedTableId ?? 0,
      name: selectedTableId ? `Table ${selectedTableId}` : `Order #${currentOrderId}`,
      capacity: 1,
      shape: 'rectangle',
      posX: 0,
      posY: 0,
      floorId: 0,
      status: 'occupied' as any,
    };
    setTransferMergeModal({
      mode: 'transfer',
      table: tbl,
      orderId: currentOrderId,
      initialSelectedItemId: initialOrderItemId,
    });
  }, [currentOrderId, selectedTableId, tables]);

  const handleOpenCartSplit = useCallback(() => {
    if (!currentOrderId) return;
    handleOpenSplitBill(currentOrderId, selectedTableId ?? 0);
  }, [currentOrderId, selectedTableId, handleOpenSplitBill]);

  const handleFreeTable = useCallback(async () => {
    if (!transferMenu) return;
    const ordId = transferMenu.orderId;
    const srcTableId = transferMenu.sourceTableId;
    setTransferMenu(null);
    if (ordId) {
      setOrderToCancelId(ordId);
      setShowCancelOrderModal(true);
    } else if (srcTableId) {
      try {
        await ipc(window.electronAPI.tables.updateStatus(srcTableId, 'free'));
        if (selectedTableId === srcTableId) {
          resetForNewTable(srcTableId);
        }
        toast.success(t('billingPage.tableFreedAndCancelled'));
        refreshTables();
      } catch (err: any) {
        toast.error(err?.message ?? t('billingPage.failedToFreeTable'));
      }
    }
  }, [transferMenu, selectedTableId, resetForNewTable, refreshTables, t]);

  const handleSplitBillNext = useCallback(() => {
    if (!splitModal) return;
    const selectedIds = splitModal.items.filter((i) => i.selected).map((i) => i.id);
    if (selectedIds.length === 0) { toast.error(t('billingPage.selectItemsToSplit')); return; }
    if (selectedIds.length === splitModal.items.length) { toast.error(t('billingPage.cannotSplitAll')); return; }
    setSplitModal({ ...splitModal, step: 'table' });
  }, [splitModal]);

  const handleSplitBillConfirm = useCallback(
    async (targetTableId: number) => {
      if (!splitModal) return;
      const selectedIds = splitModal.items.filter((i) => i.selected).map((i) => i.id);
      try {
        await ipc(window.electronAPI.orders.splitBill(splitModal.orderId, selectedIds, targetTableId));
        const targetName = tables.find((t) => t.id === targetTableId)?.name ?? `Table ${targetTableId}`;
        toast.success(t('billingPage.itemsSplitTo', { name: targetName }));
        if (selectedTableId === splitModal.sourceTableId) {
          await loadTableOrder(splitModal.sourceTableId);
        }
        refreshTables();
      } catch (err: any) {
        toast.error(err?.message ?? t('billingPage.splitFailed'));
      } finally {
        setSplitModal(null);
      }
    },
    [splitModal, tables, selectedTableId, loadTableOrder, refreshTables]
  );

  // Close context menu on click outside
  useEffect(() => {
    if (!transferMenu) return;
    const close = () => setTransferMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [transferMenu]);

  // Load any order by ID into cart
  const loadOrderById = useCallback(async (orderId: number) => {
    try {
      const fullOrder = await ipc<any>(window.electronAPI.orders.getById(orderId));
      if (fullOrder && fullOrder.items) {
        const cartItems = fullOrder.items.map((oi: any) => {
          const addons = (oi.addons ?? []).map((a: any) => ({
            id: a.addonId ?? a.addon_id ?? a.id,
            name: a.name,
            price: a.price,
          }));
          const addonsTotal = addons.reduce((sum: number, a: any) => sum + (a.price ?? 0), 0);
          const unitPrice = oi.unitPrice ?? oi.unit_price ?? 0;
          const basePrice = Math.max(0, unitPrice - addonsTotal);

          return {
            menuItem: {
              id: oi.menuItemId ?? oi.menu_item_id ?? 0,
              name: (oi.name ?? '').split(' (')[0],
              basePrice,
              categoryId: 0,
              taxRate: resolveOrderItemTaxRateFallback(
                oi.taxRate ?? oi.tax_rate,
                settings.default_tax_rate,
                i18n.language
              ),
              isVeg: false,
            },
            variation: oi.variationId
              ? { id: oi.variationId, name: (oi.name ?? '').match(/\(([^)]+)\)/)?.[1] ?? '', priceDelta: 0 }
              : undefined,
            addons,
            quantity: oi.quantity,
            unitPrice,
            total: unitPrice * oi.quantity,
            notes: oi.notes,
            sourceTableName: oi.sourceTableName ?? oi.source_table_name ?? undefined,
            orderItemId: oi.id,
            kotNumber: oi.kotNumber ?? oi.kot_number ?? undefined,
            kotStatus: oi.kotStatus ?? oi.kot_status ?? undefined,
            createdAt: oi.createdAt ?? oi.created_at ?? undefined,
          };
        });
        const tableId = fullOrder.tableId ?? fullOrder.table_id ?? null;
        // Restore discount and notes from the loaded order
        const orderDiscount = fullOrder.discountType
          ? { type: fullOrder.discountType === 'percentage' ? 'percent' : fullOrder.discountType, value: fullOrder.discountValue ?? 0, reason: fullOrder.discountReason }
          : null;
        const splitInfo = {
          splitFromOrderId: fullOrder.splitFromOrderId ?? (fullOrder as any).split_from_order_id ?? null,
          splitFromOrderNumber: fullOrder.splitFromOrderNumber ?? (fullOrder as any).split_from_order_number ?? null,
        };
        loadOrderIntoCart(
          orderId,
          tableId,
          cartItems,
          cartItems.length,
          fullOrder.orderType ?? fullOrder.order_type,
          orderDiscount,
          fullOrder.notes,
          fullOrder.kots ?? [],
          fullOrder.outboundTransfers ?? [],
          splitInfo,
          fullOrder.status,
          fullOrder.customerId ?? (fullOrder as any).customer_id ?? null,
          fullOrder.parcelName ?? fullOrder.parcel_name ?? null,
          fullOrder.parcelNumber ?? (fullOrder as any).parcel_number ?? null
        );
      }
    } catch {
      toast.error(t('toast.loadOrderFailed'));
    }
  }, [loadOrderIntoCart, setOrderType, t, settings.default_tax_rate, i18n.language]);

  const handlePayParcelOrder = useCallback(
    async (orderId: number, e: React.MouseEvent) => {
      e.stopPropagation();
      await loadOrderById(orderId);
      setShowPayment(true);
    },
    [loadOrderById]
  );

  const handleUnholdOrder = useCallback(async () => {
    if (!currentOrderId) return;
    try {
      await unholdOrder(currentOrderId);
      toast.success(t('toast.orderUnheld', 'Order resumed from hold'));
      refreshTables();
    } catch {
      toast.error(t('toast.unholdOrderFailed', 'Failed to resume order'));
    }
  }, [currentOrderId, unholdOrder, refreshTables, t]);

  const handleAddToCart = useCallback(
    (item: any, variation?: Variation, addons?: Addon[]) => {
      if (hasLimitedStock(item)) {
        const liveState = useBillingStore.getState();
        const unsentInCart = getUnsentQtyForMenuItem(
          liveState.cart,
          liveState.syncedItemCount,
          liveState.syncedQuantities,
          item.id
        );
        const stockLeft = Number(item.stockQuantity ?? 0);
        if (unsentInCart >= stockLeft) {
          toast.error(
            t('menu.stockLimitReached', {
              name: item.name,
              count: stockLeft,
              defaultValue: 'Only {{count}} left in stock for {{name}}',
            })
          );
          return;
        }
      }
      const menuRate = Number(item?.taxRate);
      const baseRate = Number.isFinite(menuRate) ? menuRate : 0;
      const taxRate = resolveTaxRateForCartLine(baseRate, settings.default_tax_rate, i18n.language);
      addToCart({ ...item, taxRate }, variation, addons);
    },
    [addToCart, settings.default_tax_rate, i18n.language, t]
  );

  const handleHoldOrder = useCallback(async () => {
    try {
      await holdOrder();
      toast.success(t('toast.orderHeld'));
      refreshTables();
    } catch {
      toast.error(t('toast.holdOrderFailed'));
    }
  }, [holdOrder, refreshTables, t]);

  const handleKot = useCallback(async () => {
    try {
      await printKot(undefined, false);
      toast.success(t('toast.kotSent'));
      await fetchActiveOrders();
      refreshTables();
    } catch (err: any) {
      toast.error(err?.message ?? t('toast.kotSendFailed'));
    }
  }, [printKot, fetchActiveOrders, refreshTables, t]);

  const handlePrintKot = useCallback(async () => {
    try {
      await printKot(undefined, true);
      toast.success(t('toast.kotPrintedAndSent'));
      await fetchActiveOrders();
      refreshTables();
    } catch (err: any) {
      if ((err as any).isPrintWarning) {
        toast(t('toast.kotSentPrinterWarn'), { icon: '⚠️' });
        await fetchActiveOrders();
        refreshTables();
      } else {
        toast.error(err?.message ?? t('toast.kotSendFailed'));
      }
    }
  }, [printKot, fetchActiveOrders, refreshTables, t]);

  // Keyboard shortcuts (placed after handler declarations to avoid TDZ errors)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName;
      const isInputActive = targetTag === 'INPUT' || targetTag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable;

      // Shortcuts Cheat Sheet (? or Ctrl+/)
      if ((e.ctrlKey && e.key === '/') || (!isInputActive && e.key === '?')) {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
        return;
      }

      // F1-F12 for categories (when not pressing modifiers)
      if (e.key.startsWith('F') && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const fNum = parseInt(e.key.slice(1));
        if (fNum >= 1 && fNum <= 12) {
          e.preventDefault();
          if (fNum === 1) {
            setSelectedCategoryId(null); // F1 = All
          } else if (fNum - 2 < categories.length) {
            setSelectedCategoryId(categories[fNum - 2].id);
          }
          return;
        }
      }

      // Order Type Switchers (Alt+1 = Dine In, Alt+2 = Takeaway)
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === '1') {
          e.preventDefault();
          if (orderType !== 'dine_in') requestOrderTypeSwitch('dine_in');
          return;
        }
        if (e.key === '2') {
          e.preventDefault();
          if (orderType !== 'takeaway') requestOrderTypeSwitch('takeaway');
          return;
        }
      }

      // Ctrl+T = Temp Item
      if (e.ctrlKey && e.key === 't') {
        e.preventDefault();
        setShowTempItemModal(true);
        return;
      }

      // Ctrl+P / Cmd+P or Ctrl+Enter = Pay / Checkout
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') || (e.ctrlKey && e.key === 'Enter')) {
        e.preventDefault();
        if (cart.length > 0) setShowPayment(true);
        return;
      }

      // Ctrl+H = Hold
      if (e.ctrlKey && e.key === 'h') {
        e.preventDefault();
        if (cart.length > 0) handleHoldOrder();
        return;
      }

      // Ctrl+K = KOT (digital only)
      if (e.ctrlKey && !e.shiftKey && e.key === 'k') {
        e.preventDefault();
        if (cart.length > 0) handleKot();
        return;
      }

      // Ctrl+Shift+K = Print KOT (digital + receipt)
      if (e.ctrlKey && e.shiftKey && (e.key === 'K' || e.key === 'k')) {
        e.preventDefault();
        if (cart.length > 0) handlePrintKot();
        return;
      }

      // Ctrl+D = Discount
      if (e.ctrlKey && e.key === 'd') {
        e.preventDefault();
        if (cart.length > 0) setShowDiscount(true);
        return;
      }

      // Ctrl+B = Bill preview
      if (e.ctrlKey && e.key === 'b') {
        e.preventDefault();
        if (cart.length > 0) setShowBillPreview(true);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [categories, cart.length, setSelectedCategoryId, setOrderType, handleHoldOrder, handleKot, handlePrintKot]);

  const requestOrderTypeSwitch = useCallback(
    (nextType: 'dine_in' | 'takeaway') => {
      if (orderType === nextType) return;
      const hasUnsaved = cart.length > 0 && (!currentOrderId || cart.length > syncedItemCount);
      if (hasUnsaved) {
        setPendingDiscardConfirm({
          title: t('billingPage.unsavedItems', 'Unsaved Cart Items'),
          message: t('billingPage.switchOrderTypeConfirm', 'Switching order type will clear your unsaved cart items. Continue?'),
          confirmLabel: t('billingPage.discardAndSwitch', 'Discard & Switch'),
          onConfirm: () => setOrderType(nextType),
        });
        return;
      }
      setOrderType(nextType);
    },
    [orderType, cart.length, currentOrderId, syncedItemCount, setOrderType, t]
  );

  const handlePay = useCallback(() => {
    setShowPayment(true);
  }, []);

  const handleCancelOrder = useCallback(async () => {
    if (currentOrderId) {
      setOrderToCancelId(currentOrderId);
      setShowCancelOrderModal(true);
    } else if (cart.length > 0) {
      setPendingDiscardConfirm({
        title: t('cart.clearCartTitle', 'Clear Unsaved Cart?'),
        message: t('cart.clearCartConfirm', {
          count: cart.length,
          defaultValue: 'Remove all {{count}} item(s) from the current cart?',
        }),
        confirmLabel: t('cart.clearCartAction', 'Clear Cart'),
        onConfirm: () => {
          clearCart();
          toast.success(t('toast.cartCleared'));
        },
      });
    } else {
      clearCart();
    }
  }, [currentOrderId, cart.length, clearCart, t]);

  const handleConfirmCancelOrder = useCallback(
    async (reason: string, staffId?: number) => {
      const targetOrderId = orderToCancelId || currentOrderId;
      if (!targetOrderId) return;
      try {
        await cancelOrder(targetOrderId, reason, staffId);
        toast.success(t('toast.orderCancelled'));
        setShowCancelOrderModal(false);
        setOrderToCancelId(null);
        refreshTables();
      } catch {
        toast.error(t('toast.cancelOrderFailed'));
      }
    },
    [orderToCancelId, currentOrderId, cancelOrder, refreshTables, t]
  );

  const handlePaymentComplete = useCallback(
    async (
      payments: { mode: string; amount: number; reference?: string }[],
      tip: number,
      printBill: boolean,
      customer?: { phone: string },
      sendWhatsApp?: boolean,
      coinsToRedeem?: number
    ) => {
      if (isPaymentSubmittingRef.current) return;
      isPaymentSubmittingRef.current = true;
      setIsProcessingPayment(true);
      try {
        let orderId = currentOrderId;
        if (!orderId) {
          const order = await createOrder();
          orderId = order.id;
        } else {
          await syncOrderDiscountToServer(orderId, useBillingStore.getState().discount);
        }

        const paymentResult = await ipc<any>(window.electronAPI.payments.create({
          order_id: orderId!,
          payments: payments.map((p) => ({
            mode: p.mode,
            amount: p.amount,
            reference: p.reference,
          })),
          tip: tip > 0 ? tip : undefined,
          customer: customer ? { phone: customer.phone } : undefined,
          coinsToRedeem: coinsToRedeem && coinsToRedeem > 0 ? coinsToRedeem : undefined,
        }));
        await fetchActiveOrders();

        setShowPayment(false);
        toast.success(t('toast.paymentCompleted'));
        refreshTables();

        // Store coin info for bill preview
        const earned = paymentResult?.coinsEarned ?? 0;
        const redeemed = paymentResult?.coinsRedeemed ?? 0;
        setBillCoinInfo((earned > 0 || redeemed > 0) ? { earned, redeemed } : undefined);

        if (WHATSAPP_FEATURE_ENABLED && sendWhatsApp && customer?.phone) {
          const billLabels = {
            componentA: taxTerms.componentA,
            componentB: taxTerms.componentB,
            businessTaxId: taxTerms.businessTaxId,
            foodLicense: taxTerms.foodLicense,
            tel: t('bill.tel'),
            orderNo: t('bill.orderNo'),
            type: t('bill.type'),
            customer: t('bill.customer'),
            item: t('bill.item'),
            qty: t('bill.qty'),
            rate: t('bill.rate'),
            amt: t('bill.amt'),
            note: t('bill.note'),
            subtotal: t('bill.subtotal'),
            discount: t('bill.discount'),
            roundOff: t('bill.roundOff'),
            grandTotal: t('bill.grandTotal'),
            payment: t('paymentModal.title'),
            tip: t('paymentModal.tip'),
            thankYou: t('bill.thankYou'),
          };
          ipc(window.electronAPI.whatsapp.sendBill({ orderId: orderId!, phone: customer.phone, labels: billLabels }))
            .then(() => toast.success(t('toast.whatsappBillSent')))
            .catch(() => toast.error(t('toast.whatsappBillFailed')));
        }

        setBillCustomerPhone(customer?.phone);

        if (printBill) {
          setPostPaymentOrderId(orderId);
          setBillPreviewPostPayment(true);
          setBillPreviewAutoPrint(
            settings.auto_print_bill === 'true' &&
            settings.auto_print_without_preview === 'true'
          );
          setShowBillPreview(true);
          // cart cleared when bill preview closes
        } else {
          setBillPreviewAutoPrint(false);
          clearCart();
        }
      } catch {
        toast.error(t('toast.paymentFailed'));
      } finally {
        isPaymentSubmittingRef.current = false;
        setIsProcessingPayment(false);
      }
    },
    [currentOrderId, createOrder, fetchActiveOrders, clearCart, refreshTables, t, settings.whatsapp_enabled, taxTerms]
  );

  const handleRefreshCartOrder = useCallback(async () => {
    if (!currentOrderId) return;
    if (orderType === 'dine_in' && selectedTableId) {
      await loadTableOrder(selectedTableId);
    } else if (currentOrderId) {
      const order = await ipc<any>(window.electronAPI.orders.getById(currentOrderId));
      if (order) {
        const cartItems = (order.items || []).map((oi: any) => {
          const addons = (oi.addons || []).map((a: any) => ({
            id: a.addonId ?? a.addon_id ?? a.id,
            name: a.name,
            price: a.price,
          }));
          const addonsTotal = addons.reduce((sum: number, a: any) => sum + (a.price ?? 0), 0);
          const unitPrice = oi.unitPrice ?? oi.unit_price ?? 0;
          const basePrice = Math.max(0, unitPrice - addonsTotal);

          return {
            menuItem: {
              id: oi.menuItemId ?? oi.menu_item_id ?? 0,
              name: oi.name?.split(' (')[0] ?? oi.name,
              basePrice,
              categoryId: 0,
              taxRate: resolveOrderItemTaxRateFallback(
                oi.taxRate ?? oi.tax_rate,
                settings.default_tax_rate,
                i18n.language
              ),
              isVeg: false,
            },
            quantity: oi.quantity,
            unitPrice,
            total: unitPrice * oi.quantity,
            notes: oi.notes ?? undefined,
            variation: oi.variationId
              ? { id: oi.variationId, name: oi.variationName ?? oi.name?.match(/\(([^)]+)\)/)?.[1] ?? '', priceDelta: 0 }
              : undefined,
            addons,
            isComplimentary: Boolean(oi.isComplimentary ?? oi.is_complimentary),
            complimentaryReason: oi.complimentaryReason ?? oi.complimentary_reason,
            sourceTableName: oi.sourceTableName ?? oi.source_table_name ?? undefined,
            orderItemId: oi.id,
            kotNumber: oi.kotNumber ?? oi.kot_number ?? undefined,
            kotStatus: oi.kotStatus ?? oi.kot_status ?? undefined,
            createdAt: oi.createdAt ?? oi.created_at ?? undefined,
          };
        });
        const orderDiscount = order.discountType
          ? { type: order.discountType === 'percentage' ? 'percent' : order.discountType, value: order.discountValue ?? 0, reason: order.discountReason }
          : null;
        const splitInfo = {
          splitFromOrderId: order.splitFromOrderId ?? (order as any).split_from_order_id ?? null,
          splitFromOrderNumber: order.splitFromOrderNumber ?? (order as any).split_from_order_number ?? null,
        };
        loadOrderIntoCart(
          order.id,
          selectedTableId,
          cartItems,
          cartItems.length,
          order.orderType ?? order.order_type,
          orderDiscount,
          order.notes,
          order.kots ?? [],
          order.outboundTransfers ?? [],
          splitInfo,
          order.status,
          order.customerId ?? (order as any).customer_id ?? null,
          order.parcelName ?? order.parcel_name ?? null,
          order.parcelNumber ?? (order as any).parcel_number ?? null
        );
      }
    }
    await fetchActiveOrders();
    refreshTables();
  }, [orderType, selectedTableId, currentOrderId, loadTableOrder, loadOrderIntoCart, i18n.language, settings.default_tax_rate, fetchActiveOrders, refreshTables]);

  const selectedTable = tables.find((tb) => tb.id === selectedTableId);

  const tableStatusColor: Record<string, string> = {
    free: 'bg-green-500',
    occupied: 'bg-red-500',
    reserved: 'bg-yellow-500',
    dirty: 'bg-gray-400',
  };

  const tableStatusTextColor: Record<string, string> = {
    free: 'text-gray-700',
    occupied: 'text-red-700',
    reserved: 'text-yellow-700',
    dirty: 'text-gray-500',
  };

  return (
    <div className="flex flex-col h-full bg-gray-50 dark:bg-slate-950 text-gray-900 dark:text-white">
      {/* Top bar (2nd Header - Order type, filters, view mode) */}
      <div className="flex-shrink-0 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 px-3.5 py-1.5 shadow-2xs">
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Order type selector */}
          <div className="flex bg-gray-200/90 dark:bg-slate-800/90 rounded-xl p-0.5 gap-1 border border-gray-300/60 dark:border-slate-700/60 shadow-2xs">
            {ORDER_TYPE_KEYS.map(({ key, tKey, icon: Icon }) => {
              const isTakeaway = key === 'takeaway';
              const isDineIn = key === 'dine_in';
              const count = isTakeaway ? activeParcels.length : isDineIn ? activeDineInCount : 0;
              const isSelected = orderType === key;

              return (
                <Tooltip key={key} text={t(tKey)} position="bottom">
                  <button
                    onClick={() => requestOrderTypeSwitch(key as 'dine_in' | 'takeaway')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold leading-none
                      transition-all select-none cursor-pointer
                      ${
                        isSelected
                          ? isTakeaway
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-blue-600 text-white shadow-xs'
                          : 'text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-300/50 dark:hover:bg-slate-700/50'
                      }`}
                  >
                    <Icon
                      size={13}
                      className={isSelected ? 'text-white' : 'text-gray-400 dark:text-slate-400'}
                    />
                    <span>{t(tKey)}</span>
                    {count > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold leading-none ${
                          isSelected
                            ? isTakeaway
                              ? 'bg-white text-emerald-700 shadow-2xs'
                              : 'bg-white text-blue-700 shadow-2xs'
                            : 'bg-gray-300/80 dark:bg-slate-700 text-gray-700 dark:text-slate-300'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                </Tooltip>
              );
            })}
          </div>

          {/* Menu Items Name Sorting (A-Z / Z-A) */}
          <Tooltip
            text={
              nameSort === 'asc'
                ? 'Sorted A to Z (Click for Z to A)'
                : nameSort === 'desc'
                ? 'Sorted Z to A (Click to reset)'
                : 'Sort items by name A-Z'
            }
            position="bottom"
          >
            <button
              onClick={() => {
                setNameSort((prev) => (prev === 'none' ? 'asc' : prev === 'asc' ? 'desc' : 'none'));
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors select-none ${
                nameSort !== 'none'
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shadow-xs'
                  : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-slate-700 border border-transparent dark:border-slate-700/60'
              }`}
            >
              {nameSort === 'asc' ? (
                <ArrowDownAZ size={13} className="text-blue-600 dark:text-blue-400" />
              ) : nameSort === 'desc' ? (
                <ArrowUpZA size={13} className="text-blue-600 dark:text-blue-400" />
              ) : (
                <ArrowUpDown size={12} className="text-gray-500 dark:text-slate-400" />
              )}
              <span>
                {nameSort === 'asc' ? 'A → Z' : nameSort === 'desc' ? 'Z → A' : 'Sort'}
              </span>
            </button>
          </Tooltip>

          {/* Veg / Non-veg filter */}
          <div className="flex items-center gap-1 bg-gray-100 dark:bg-slate-800 p-0.5 rounded-xl border border-gray-200 dark:border-slate-700">
            {([
              { key: 'all' as const, label: t('menuGrid.all'), color: 'bg-gray-600 dark:bg-slate-600' },
              { key: 'veg' as const, label: t('menu.veg'), color: 'bg-green-600' },
              { key: 'nonveg' as const, label: t('menu.nonVeg'), color: 'bg-red-600' },
            ] as const).map(({ key, label, color }) => (
              <button
                key={key}
                onClick={() => setVegFilter(key)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors
                  ${vegFilter === key
                    ? `${color} text-white shadow-2xs`
                    : 'text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
              >
                {key === 'veg' && <CircleDot size={8} className={vegFilter === key ? 'text-white' : 'text-green-600'} />}
                {key === 'nonveg' && <CircleDot size={8} className={vegFilter === key ? 'text-white' : 'text-red-600'} />}
                {label}
              </button>
            ))}
          </div>

          {/* Custom item button */}
          <Tooltip text={t('billing.customItemTooltip', 'Add an unlisted dish in order (Ctrl+T)')} position="bottom">
            <button
              onClick={() => setShowTempItemModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/40
                hover:bg-orange-100 dark:hover:bg-orange-900/50 border border-orange-200 dark:border-orange-800/60 rounded-xl transition-colors font-bold"
            >
              <PlusCircle size={13} />
              {t('billing.tempItem', 'Custom Item')}
            </button>
          </Tooltip>

          {/* New Parcel button (moved next to Custom Item) */}
          <Tooltip text={t('billing.newParcelTooltip', 'Start a new takeaway parcel order')} position="bottom">
            <button
              onClick={handleNewParcel}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40
                hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/60 rounded-xl transition-colors font-bold shadow-2xs"
            >
              <ShoppingBag size={13} className="text-emerald-600 dark:text-emerald-400" />
              <span>{t('tables.newParcel', 'New Parcel')}</span>
            </button>
          </Tooltip>

          <div className="ml-auto flex items-center gap-1.5">
            {/* KOT View toggle */}
            <Tooltip
              text={
                showKotSeparators
                  ? t('cart.disableKotView', 'KOT View: ON (Click to show combined list)')
                  : t('cart.enableKotView', 'KOT View: OFF (Click to separate by KOTs)')
              }
              position="bottom"
              delay={false}
            >
              <button
                type="button"
                onClick={toggleKotSeparators}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium transition-all border cursor-pointer select-none ${
                  showKotSeparators
                    ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 shadow-xs'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-100 hover:text-gray-800'
                }`}
              >
                <Receipt size={10} className={showKotSeparators ? 'text-blue-600' : 'text-gray-400'} />
                <span>{t('cart.kotViewToggle', 'KOT View')}</span>
                <span
                  className={`inline-flex items-center w-5 h-2.5 rounded-full p-0.5 transition-colors ${
                    showKotSeparators ? 'bg-blue-600' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full bg-white transition-transform duration-150 ${
                      showKotSeparators ? 'translate-x-2.5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            </Tooltip>

            {/* Shortcuts cheat sheet button */}
            <Tooltip text={t('shortcuts.tooltip', 'Keyboard Shortcuts (Press ? or Ctrl+/)')} position="bottom">
              <button
                onClick={() => setShowShortcuts(true)}
                className="flex items-center p-1.5 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-md transition-colors select-none"
                aria-label={t('shortcuts.button', 'Shortcuts')}
              >
                <HelpCircle size={14} />
              </button>
            </Tooltip>

            {/* Bill preview button */}
            {cart.length > 0 && (
              <Tooltip text={t('billing.previewBill')} position="bottom">
                <button
                  onClick={() => setShowBillPreview(true)}
                  className="flex items-center p-1.5 text-gray-600
                    hover:text-gray-800 hover:bg-gray-100 rounded-md transition-colors"
                >
                  <FileText size={14} />
                </button>
              </Tooltip>
            )}
          </div>
        </div>
      </div>

      {/* Active orders — portaled into header center slot */}
      {settings.show_active_orders_header === 'true' && headerSlot && (activeOrders.length > 0 || ordersLoading) && createPortal(
        <>
          <span className="text-[11px] font-medium text-gray-400 flex-shrink-0 leading-none">
            {t('billing.ordersBarLabel')}
          </span>
          {ordersLoading && activeOrders.length === 0 ? (
            <div className="flex items-center gap-1">
              <div className="shimmer h-4 w-12 rounded" />
              <div className="shimmer h-4 w-14 rounded" />
              <div className="shimmer h-4 w-10 rounded" />
            </div>
          ) : (
            activeOrders.map((order) => {
            const isCurrentOrder = currentOrderId === order.id;
            const isHeld = order.status === 'hold';
            const typeBg = isCurrentOrder
              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
              : isHeld
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 hover:border-gray-300';

            const orderItems = (order as any).items ?? [];
            const kotStatuses: string[] = orderItems.map((i: any) => i.kotStatus ?? i.kot_status ?? 'pending');
            const hasPending = kotStatuses.some((s) => s === 'pending');
            const allServed = kotStatuses.length > 0 && kotStatuses.every((s) => s === 'served');
            const allReady = kotStatuses.length > 0 && kotStatuses.every((s) => s === 'ready' || s === 'served');
            const hasReady = kotStatuses.some((s) => s === 'ready');
            const hasPreparing = kotStatuses.some((s) => s === 'preparing');

            let kotLabel: string | null = null;
            let kotColor = '';
            if (orderItems.length > 0) {
              if (hasPending) {
                kotLabel = t('billing.kotPending');
                kotColor = isCurrentOrder ? 'bg-orange-400 text-white' : 'bg-orange-100 text-orange-700';
              } else if (allServed) {
                kotLabel = t('billing.kotServed');
                kotColor = isCurrentOrder ? 'bg-gray-400 text-white' : 'bg-gray-100 text-gray-600';
              } else if (allReady || hasReady) {
                kotLabel = t('billing.kotReady');
                kotColor = isCurrentOrder ? 'bg-emerald-400 text-white' : 'bg-emerald-100 text-emerald-700';
              } else if (hasPreparing) {
                kotLabel = t('billing.kotPreparing');
                kotColor = isCurrentOrder ? 'bg-amber-400 text-white' : 'bg-amber-100 text-amber-700';
              } else {
                kotLabel = t('billing.kotSent');
                kotColor = isCurrentOrder ? 'bg-blue-400 text-white' : 'bg-blue-100 text-blue-700';
              }
            }

            return (
              <button
                key={order.id}
                onClick={async () => {
                  if (isCurrentOrder) return;
                  if (isHeld) {
                    await ipc(window.electronAPI.orders.updateStatus(order.id, 'active'));
                  }
                  await loadOrderById(order.id);
                  fetchActiveOrders();
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  const tblId = (order as any).tableId ?? (order as any).table_id ?? 0;
                  setTransferMenu({
                    sourceTableId: tblId,
                    orderId: order.id,
                    x: e.clientX,
                    y: e.clientY,
                  });
                }}
                className={`flex-shrink-0 flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px]
                  font-semibold border leading-tight transition-colors ${typeBg}`}
              >
                <span className="font-mono tracking-tight">#{String(order.id).padStart(3, '0')}</span>
                {isHeld && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-800 text-[8.5px] font-bold leading-none uppercase">
                    {t('billing.orderHeldBadge')}
                  </span>
                )}
                {kotLabel && (
                  <span className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold leading-none uppercase ${kotColor}`}>
                    {kotLabel}
                  </span>
                )}
              </button>
            );
          })
          )}
        </>,
        headerSlot
      )}

      {/* Main content area */}
      <div ref={mainRef} className="flex-1 flex min-h-0">
        {/* Left: Menu grid + table strip */}
        <div ref={leftRef} className="flex-1 min-w-0 border-r border-gray-200 bg-gray-50 flex flex-col">
          <div style={{ flex: `${menuHeightPercent} 0 0%` }} className="min-h-0">
            <MenuGrid
              categories={categories}
              items={sortedItems}
              selectedCategoryId={selectedCategoryId}
              searchQuery={searchQuery}
              onCategorySelect={setSelectedCategoryId}
              onSearchChange={setSearchQuery}
              onAddToCart={handleAddToCart}
              getVariations={getVariations}
              getAddons={getAddons}
              loading={menuLoading}
              onItemAdded={refetchMenu}
              invalidateItemCache={invalidateItemCache}
              onRefreshMenu={refetchMenu}
              onItemReorder={nameSort === 'none' && !searchQuery.trim() ? reorderItems : undefined}
              compact
              showPrices={(settings.show_menu_prices ?? 'true') !== 'false'}
              vegFilter={vegFilter}
            />
          </div>

          {/* Table picker — dine-in only */}
          {orderType === 'dine_in' && (
            <>
            {/* Horizontal resize handle (VS Code style sash) */}
            <div
              className="group relative flex-shrink-0 h-2.5 -my-[4px] cursor-row-resize z-20 flex items-center justify-center select-none touch-none"
              onPointerDown={onMenuTableHandleDown}
              title={t('billing.resizeMenuTable', 'Drag to resize')}
            >
              {/* Sash hairline */}
              <div className="h-[1px] w-full bg-gray-200 group-hover:bg-blue-500 group-active:bg-blue-600 transition-colors" />

              {/* VS Code micro grip indicator */}
              <div className="absolute left-1/2 -translate-x-1/2 h-[3px] w-6 rounded-full bg-gray-300 group-hover:bg-blue-500 group-hover:w-8 transition-all" />
            </div>
            <div key={`order-panel-${orderType}`} style={{ flex: `${100 - menuHeightPercent} 0 0%` }} className="min-h-0 bg-white flex flex-row panel-switch-enter" data-table-picker>
              {tablesLoading ? (
                <>
                  {/* Floor sidebar shimmer */}
                  <div className="flex flex-col gap-1 px-1.5 py-2 bg-gray-50 border-r border-gray-200 overflow-y-auto flex-shrink-0" style={{ width: floorSidebarWidth }}>
                    <div className="shimmer h-7 w-full rounded-lg" />
                    <div className="shimmer h-7 w-full rounded-lg" />
                  </div>
                  {/* Table grid shimmer */}
                  <div className="flex-1 overflow-y-auto p-2 min-w-0">
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-2">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div
                          key={i}
                          className="table-card relative flex flex-col items-center justify-center rounded-lg w-full border border-gray-200 bg-white min-h-[68px] p-1.5 shadow-xs"
                        >
                          <div className="shimmer absolute -top-1 -right-1 h-3 w-5 rounded-full" />
                          <div className="shimmer h-3 w-12 mb-1" />
                          <div className="shimmer h-2.5 w-8" />
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Floor tabs — vertical sidebar */}
                  {floors.length > 0 && (
                    <div className="flex flex-col gap-1 px-1.5 py-2 bg-gray-50 dark:bg-gray-900/60 border-r border-gray-200 dark:border-gray-800 overflow-y-auto flex-shrink-0 scrollbar-thin" style={{ width: floorSidebarWidth }}>
                      {floors.map((floor) => (
                        <button
                          key={floor.id}
                          onClick={() => setBillingFloorId(floor.id)}
                          onContextMenu={(e) => { e.preventDefault(); setFloorContextMenu({ x: e.clientX, y: e.clientY, floor }); }}
                          className={`w-full flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors select-none text-left
                            ${billingFloorId === floor.id
                              ? 'bg-blue-600 text-white shadow-sm'
                              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'
                            }`}
                        >
                          <Layers size={12} className="flex-shrink-0" />
                          <span className="truncate">{floor.name}</span>
                        </button>
                      ))}
                      {/* Add Floor button */}
                      <button
                        onClick={() => setShowAddFloorDialog(true)}
                        className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border-2 border-dashed border-gray-300 dark:border-gray-700 text-gray-400 dark:text-gray-500 hover:border-blue-400 dark:hover:border-blue-400 hover:text-blue-500 dark:hover:text-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-colors mt-1"
                      >
                        <Plus size={12} />
                        {t('common.add')}
                      </button>
                    </div>
                  )}

                  {/* Floor sidebar resize handle (VS Code style sash) */}
                  {floors.length > 0 && (
                    <div
                      className="group relative flex-shrink-0 w-2.5 -mx-[4px] cursor-col-resize z-10 flex items-center justify-center select-none touch-none"
                      onPointerDown={onFloorHandleDown}
                      title={t('billing.resizeFloorSidebar', 'Drag to resize')}
                    >
                      {/* Sash hairline */}
                      <div className="w-[1px] h-full bg-gray-200 dark:bg-gray-700 group-hover:bg-blue-500 group-active:bg-blue-600 transition-colors" />

                      {/* VS Code micro grip indicator */}
                      <div className="absolute top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-full bg-gray-300 dark:bg-gray-600 group-hover:bg-blue-500 group-hover:h-8 transition-all" />
                    </div>
                  )}

                  {/* Table grid */}
                  <div className="flex-1 overflow-y-auto p-2 min-w-0">
                    <div key={`floor-grid-${billingFloorId ?? 'none'}`} className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-2 panel-switch-enter">
                      {billingFloorTables.map((table) => {
                        const isDragging = billingDragState?.draggedId === table.id;
                        const isDropTarget = billingDragState?.overId === table.id;
                        const isBlockedTarget = billingDragState?.blockedOverId === table.id;
                        return (
                          <div
                            key={table.id}
                            data-table-drop-id={table.id}
                            onPointerDown={(e) => handleBillingCardPointerDown(table, e)}
                            onClickCapture={handleBillingCardClickCapture}
                            className={`relative transition-all duration-150 rounded-xl ${
                              isDragging ? 'opacity-35 scale-95' : ''
                            } ${
                              isDropTarget ? 'ring-2 ring-blue-500 ring-offset-1 scale-[1.03]' : ''
                            } ${
                              isBlockedTarget ? 'ring-2 ring-amber-400/80 ring-offset-1 opacity-75' : ''
                            }`}
                            onContextMenu={(e) => handleTableContextMenu(e, table)}
                          >
                            <TableCard
                              table={table as any}
                              onClick={(tb) => handleTableSwitch(tb.id)}
                              isDraggable
                              isDragging={isDragging}
                              isSelected={selectedTableId === table.id}
                              compact
                              orderTotal={tableOrdersMap.get(table.id)?.grandTotal}
                              orderItemCount={tableOrdersMap.get(table.id)?.itemCount}
                              orderStartedAt={tableOrdersMap.get(table.id)?.createdAt}
                              orderStatus={tableOrdersMap.get(table.id)?.orderStatus}
                              kotBadge={tableOrdersMap.get(table.id)?.kotBadge}
                            />
                          </div>
                        );
                      })}
                      {/* Add Table card */}
                      {billingFloorId !== null && (
                        <button
                          onClick={() => setShowAddTableDialog(true)}
                          className="table-card group min-h-[68px] flex flex-col items-center justify-center bg-white dark:bg-gray-800/60 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-colors"
                        >
                          <Plus size={20} className="text-gray-300 dark:text-gray-600 group-hover:text-blue-400 dark:group-hover:text-blue-400 transition-colors" />
                          <span className="text-[10px] text-gray-300 dark:text-gray-500 group-hover:text-blue-400 dark:group-hover:text-blue-400 transition-colors font-medium mt-0.5">
                            {t('billingPage.addTable')}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
            </>
          )}

          {/* Active parcels panel — takeaway only */}
          {orderType === 'takeaway' && (
            <>
            {/* Horizontal resize handle */}
            <div
              className="group relative flex-shrink-0 h-2.5 -my-[4px] cursor-row-resize z-20 flex items-center justify-center select-none touch-none"
              onPointerDown={onMenuTableHandleDown}
              title={t('billing.resizeMenuTable', 'Drag to resize')}
            >
              {/* Sash hairline */}
              <div className="h-[1px] w-full bg-gray-200 group-hover:bg-blue-500 group-active:bg-blue-600 transition-colors" />

              {/* VS Code micro grip indicator */}
              <div className="absolute left-1/2 -translate-x-1/2 h-[3px] w-6 rounded-full bg-gray-300 group-hover:bg-blue-500 group-hover:w-8 transition-all" />
            </div>
            <div key={`order-panel-${orderType}`} style={{ flex: `${100 - menuHeightPercent} 0 0%` }} className="min-h-0 bg-white flex flex-col p-2.5 overflow-y-auto panel-switch-enter" data-table-picker>
              {(() => {
                const hasDraftParcel =
                  orderType === 'takeaway' &&
                  !currentOrderId &&
                  (draftParcelNumber !== null || draftParcelName !== null || cart.length > 0);
                const draftParcelTotal = hasDraftParcel ? getGrandTotal() : 0;
                const draftItemsCount = hasDraftParcel
                  ? cart.reduce((sum, item) => sum + item.quantity, 0)
                  : 0;

                if (activeParcels.length === 0 && !hasDraftParcel) {
                  return (
                    <div className="flex-1 flex flex-col items-center justify-center text-gray-400 py-8">
                      <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2">
                        <ShoppingBag size={22} />
                      </div>
                      <p className="text-xs font-semibold text-gray-700">{t('tables.noActiveParcelsHint', { defaultValue: 'No active takeaway parcels' })}</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {t('billing.newParcelNextStep', { defaultValue: 'Tap any dish on the menu to add items to this parcel order.' })}
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5">
                    {/* Temporary unsaved draft parcel card for immediate visual feedback */}
                    {hasDraftParcel && (
                      <div
                        className="cart-row-enter relative flex flex-col justify-between p-2 rounded-xl border-2 border-dashed border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 ring-2 ring-emerald-500/25 shadow-sm min-h-[72px] overflow-hidden"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="font-bold text-xs text-emerald-950 dark:text-emerald-100 flex items-center gap-1 truncate">
                              <span>🛍️</span>
                              <span>
                                {draftParcelNumber
                                  ? t('tables.parcelCardTitle', { defaultValue: 'Parcel #{{number}}', number: draftParcelNumber })
                                  : t('tables.parcelShelfTitle', { defaultValue: 'New Parcel' })}
                              </span>
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="font-bold text-xs text-emerald-900 dark:text-emerald-200 font-mono">
                                {formatCurrency(draftParcelTotal)}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (cart.length > 0) {
                                    setPendingDiscardConfirm({
                                      title: t('tables.discardDraftParcel', 'Discard draft parcel?'),
                                      message: t('billingPage.discardDraftParcelMsg', {
                                        count: cart.length,
                                        defaultValue: 'Discard this draft parcel and clear {{count}} item(s)?',
                                      }),
                                      confirmLabel: t('common.discard', 'Discard'),
                                      onConfirm: () => clearCart(true),
                                    });
                                  } else {
                                    clearCart(true);
                                  }
                                }}
                                aria-label={t('tables.discardDraftParcel', 'Discard draft parcel')}
                                className="p-1.5 rounded-full text-emerald-700/70 hover:text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-colors"
                                title={t('tables.discardDraftParcel', 'Discard draft parcel')}
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-emerald-800/80 dark:text-emerald-300/90 gap-1 min-w-0">
                            <button
                              type="button"
                              onClick={() => setShowParcelModal(true)}
                              className="font-medium truncate max-w-[125px] text-left hover:underline"
                              title={draftParcelName || t('tables.walkInGuest', { defaultValue: 'Walk-in Guest' })}
                            >
                              {draftParcelName ? (
                                <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300 font-bold bg-white/90 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-700 text-[10px] shadow-2xs min-w-0">
                                  <span>🏷️</span>
                                  <span className="truncate max-w-[95px]">{draftParcelName}</span>
                                </span>
                              ) : (
                                <span className="text-emerald-700 dark:text-emerald-300 font-medium truncate">
                                  {t('tables.walkInGuest', { defaultValue: 'Walk-in Guest' })}
                                </span>
                              )}
                            </button>
                            {draftItemsCount > 0 && (
                              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                                {t('tables.itemsCount', { count: draftItemsCount, defaultValue: `${draftItemsCount} items` })}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-emerald-200/80 dark:border-emerald-800/60 gap-1.5 min-w-0">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] border bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 leading-tight font-semibold truncate">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
                            <span className="truncate">{t('tables.draftParcelBadge', 'Draft • Add items')}</span>
                          </span>
                          {cart.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handlePay()}
                              className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shrink-0 cursor-pointer"
                            >
                              <Banknote size={10} />
                              <span>{t('tables.payNow', { defaultValue: 'Pay' })}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Active parcel cards */}
                    {activeParcels.map((parcel, index) => {
                      const isSelected = currentOrderId === parcel.id;
                      const statusBadge = getParcelStatusBadge(parcel, t);
                      const parcelTime = (parcel as any).createdAt || (parcel as any).created_at || '';
                      const elapsedMins = getElapsedMinutes(parcelTime);
                      const parcelOrderNum = (parcel as any).orderNumber || (parcel as any).order_number || String(parcel.id).padStart(3, '0');
                      const parcelTotal = (parcel as any).grandTotal ?? (parcel as any).grand_total ?? 0;
                      const custName = (parcel as any).customerName || (parcel as any).customer_name;
                      const custPhone = (parcel as any).customerPhone || (parcel as any).customer_phone;

                      return (
                        <div
                          key={parcel.id}
                          onClick={() => loadOrderById(parcel.id)}
                          className={`relative flex flex-col justify-between p-2 rounded-xl border transition-all cursor-pointer min-h-[72px] overflow-hidden ${
                            isSelected
                              ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-500/30 shadow-md'
                              : 'border-emerald-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 hover:shadow-xs'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span
                                className="font-bold text-xs text-gray-900 dark:text-white flex items-center gap-1 truncate"
                                title={`Parcel #${parcel.parcelNumber || (parcel as any).parcel_number || (index + 1)} • Order #${parcelOrderNum}`}
                              >
                                <span>🛍️</span>
                                <span>{t('tables.parcelCardTitle', { defaultValue: 'Parcel #{{number}}', number: parcel.parcelNumber || (parcel as any).parcel_number || (index + 1) })}</span>
                              </span>
                              <span className="font-bold text-xs text-gray-900 dark:text-white font-mono">
                                {formatCurrency(parcelTotal)}
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 gap-1 min-w-0">
                              <span className="font-medium truncate max-w-[125px]" title={parcel.parcelName || (parcel as any).parcel_name || custName || custPhone}>
                                {(parcel.parcelName || (parcel as any).parcel_name) ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300 font-bold bg-emerald-100/90 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-800 text-[10px] shadow-2xs min-w-0">
                                    <span>🏷️</span>
                                    <span className="truncate max-w-[100px]">{parcel.parcelName || (parcel as any).parcel_name}</span>
                                  </span>
                                ) : custName ? (
                                  <span className="text-gray-700 dark:text-gray-300 font-medium truncate">👤 {custName}</span>
                                ) : custPhone ? (
                                  <span className="text-gray-700 dark:text-gray-300 font-medium">📞 {custPhone}</span>
                                ) : (
                                  <span className="text-gray-500 dark:text-gray-400 font-medium truncate">{t('tables.walkInGuest', { defaultValue: 'Walk-in Guest' })}</span>
                                )}
                              </span>
                              <span className="text-[10px] text-gray-400 dark:text-gray-500 flex items-center gap-0.5 shrink-0 font-medium">
                                <Clock size={10} />
                                <span>{formatElapsedDuration(elapsedMins)}</span>
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-gray-100 dark:border-slate-700/80 gap-1.5 min-w-0">
                            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] border leading-tight min-w-0 shrink truncate ${statusBadge.bg}`}>
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusBadge.dot}`} />
                              <span className="truncate max-w-[80px]">{statusBadge.label}</span>
                            </span>

                            <button
                              onClick={(e) => handlePayParcelOrder(parcel.id, e)}
                              className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-900 border border-emerald-200 transition-colors shrink-0 cursor-pointer"
                              title="Quick Pay"
                            >
                              <Banknote size={10} />
                              <span>{t('tables.payNow', { defaultValue: 'Pay' })}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
            </>
          )}
        </div>

        {/* Cart resize handle (VS Code style sash) */}
        <div
          className="group relative flex-shrink-0 w-2.5 -mx-[4px] cursor-col-resize z-20 flex items-center justify-center select-none touch-none"
          onPointerDown={onCartHandleDown}
          title={t('billing.resizeCart', 'Drag to resize')}
        >
          {/* Sash hairline */}
          <div className="w-[1px] h-full bg-gray-200 group-hover:bg-blue-500 group-active:bg-blue-600 transition-colors" />

          {/* VS Code micro grip indicator */}
          <div className="absolute top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-full bg-gray-300 group-hover:bg-blue-500 group-hover:h-8 transition-all" />
        </div>

        {/* Right: Cart panel */}
        <div className="flex-shrink-0 border-l border-gray-100 shadow-[-2px_0_8px_rgba(0,0,0,0.04)]" style={{ width: cartWidth }}>
          <CartPanel
            currentTableName={currentTableName}
            tables={tables}
            menuItems={sortedItems}
            onHoldOrder={handleHoldOrder}
            onUnholdOrder={handleUnholdOrder}
            onKot={handleKot}
            onPrintKot={handlePrintKot}
            onPay={handlePay}
            onCancelOrder={handleCancelOrder}
            onOpenDiscount={handleOpenDiscount}
            onItemRemoved={handleCartItemRemoved}
            onTransferOrder={handleOpenCartTransfer}
            onSplitBill={handleOpenCartSplit}
            onRefresh={handleRefreshCartOrder}
          />
        </div>
      </div>

      {/* Payment modal */}
      {showPayment && (
        <PaymentModal
          isOpen={showPayment}
          onClose={handleClosePayment}
          onComplete={handlePaymentComplete}
          isProcessing={isProcessingPayment}
        />
      )}

      {/* Parcel name / partner modal */}
      {showParcelModal && (
        <ParcelNameModal
          isOpen={showParcelModal}
          onClose={handleCloseParcelModal}
          onConfirm={handleConfirmParcelName}
          currentName={useBillingStore.getState().parcelName}
        />
      )}

      {/* Custom item modal */}
      {showTempItemModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 animate-fade-in" onClick={() => setShowTempItemModal(false)}>
          <div className="bg-white dark:bg-gray-800 border border-transparent dark:border-gray-700 rounded-xl shadow-xl w-80 p-5 animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-gray-800 dark:text-gray-100">{t('billing.addTempItem', 'Add Custom Item')}</h3>
              <button onClick={() => setShowTempItemModal(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">{t('billing.tempItemName')}</label>
                <input
                  type="text"
                  autoFocus
                  value={tempItemName}
                  onChange={(e) => setTempItemName(e.target.value)}
                  placeholder={t('billing.tempItemName')}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      (e.target as HTMLInputElement).closest('.space-y-3')?.querySelector<HTMLInputElement>('input[type="number"]')?.focus();
                    }
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">{t('billing.tempItemPrice')}</label>
                <input
                  type="number"
                  value={tempItemPrice}
                  onChange={(e) => {
                    setTempItemPrice(e.target.value);
                    if (tempItemError) setTempItemError('');
                  }}
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const name = tempItemName.trim();
                      const price = parseFloat(tempItemPrice);
                      if (!name || isNaN(price) || price <= 0) {
                        setTempItemError(t('billing.tempItemInvalid', 'Enter an item name and a price greater than 0.'));
                        return;
                      }
                      const taxRate = resolveTaxRateForCartLine(0, settings.default_tax_rate, i18n.language);
                      addTempItemToCart(name, Math.round(price * 100), taxRate);
                      setTempItemName('');
                      setTempItemPrice('');
                      setTempItemError('');
                      setShowTempItemModal(false);
                    }
                  }}
                />
                {tempItemError && <p className="mt-1 text-xs text-red-500">{tempItemError}</p>}
              </div>
              <button
                onClick={() => {
                  const name = tempItemName.trim();
                  const price = parseFloat(tempItemPrice);
                  if (!name || isNaN(price) || price <= 0) {
                    setTempItemError(t('billing.tempItemInvalid', 'Enter an item name and a price greater than 0.'));
                    return;
                  }
                  const taxRate = resolveTaxRateForCartLine(0, settings.default_tax_rate, i18n.language);
                  addTempItemToCart(name, Math.round(price * 100), taxRate);
                  setTempItemName('');
                  setTempItemPrice('');
                  setTempItemError('');
                  setShowTempItemModal(false);
                }}
                disabled={!tempItemName.trim() || !(parseFloat(tempItemPrice) > 0)}
                className="w-full py-2.5 text-sm font-medium text-white bg-orange-500 hover:bg-orange-600
                  dark:bg-orange-600 dark:hover:bg-orange-500 disabled:bg-gray-300 dark:disabled:bg-gray-700
                  disabled:text-gray-500 dark:disabled:text-gray-500 disabled:cursor-not-allowed rounded-lg transition-colors"
              >
                {t('billing.addTempItem', 'Add Custom Item')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Discount modal */}
      {showDiscount && (
        <DiscountModal isOpen={showDiscount} onClose={handleCloseDiscount} />
      )}

      {/* Bill preview modal */}
      {showBillPreview && (
        <BillPreview
          isOpen={showBillPreview}
          onClose={handleCloseBillPreview}
          orderId={postPaymentOrderId ?? currentOrderId}
          customerPhone={billCustomerPhone}
          coinInfo={billCoinInfo}
          autoPrint={billPreviewAutoPrint}
        />
      )}

      {/* Table context menu — transfer / merge / split */}
      {transferMenu && createPortal(
        <div
          className="fixed inset-0 z-[9998]"
          onClick={() => setTransferMenu(null)}
          onContextMenu={(e) => { e.preventDefault(); setTransferMenu(null); }}
        >
          <div
            className="absolute bg-white rounded-lg shadow-xl border border-gray-200 py-1 min-w-[180px] context-menu-enter"
            style={{
              top: Math.min(transferMenu.y, window.innerHeight - 240),
              left: Math.min(transferMenu.x, window.innerWidth - 200),
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {transferMenu.orderId > 0 && (
              <>
                <button
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2"
                  onClick={() => {
                    const tbl = tables.find((t) => t.id === transferMenu.sourceTableId) || {
                      id: transferMenu.sourceTableId,
                      name: transferMenu.sourceTableId ? `Table ${transferMenu.sourceTableId}` : `Order #${transferMenu.orderId}`,
                      capacity: 1,
                      shape: 'rectangle',
                      posX: 0,
                      posY: 0,
                      floorId: 0,
                      status: 'occupied' as any,
                    };
                    setTransferMergeModal({ mode: 'transfer', table: tbl, orderId: transferMenu.orderId });
                    setTransferMenu(null);
                  }}
                >
                  <ArrowRightLeft size={14} />
                  {t('billingPage.transferOrder')}
                </button>

                <button
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-orange-50 hover:text-orange-700 flex items-center gap-2"
                  onClick={() => handleOpenSplitBill()}
                >
                  <Split size={14} />
                  {t('billingPage.splitBill')}
                </button>
                <button
                  className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                  onClick={() => handleFreeTable()}
                >
                  <Unlock size={14} />
                  {t('billingPage.freeTable')}
                </button>
                <div className="border-t border-gray-100 my-1" />
              </>
            )}
            {(() => {
              const tbl = tables.find((t) => t.id === transferMenu.sourceTableId);
              const isFree = tbl?.status === 'free';
              const title = isFree ? undefined : t('billingPage.onlyFreeTablesEditable');
              return (
                <>
                  <button
                    disabled={!isFree}
                    title={title}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                    onClick={() => {
                      if (!tbl || !isFree) return;
                      setTransferMenu(null);
                      setEditTableDialog(tbl);
                      setEditTableForm({ name: tbl.name, capacity: String(tbl.capacity) });
                    }}
                  >
                    <Edit2 size={14} className="text-gray-500" />
                    {t('billingPage.editTable')}
                  </button>
                  <button
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                    onClick={async () => {
                      if (!tbl) return;
                      setTransferMenu(null);
                      try {
                        await ipc(window.electronAPI.tables.togglePin(tbl.id));
                        const refreshed = await ipc<Table[]>(window.electronAPI.tables.getAll());
                        setTables(refreshed ?? []);
                        toast.success(tbl.isPinned ? t('billingPage.unpinnedToast', { name: tbl.name }) : t('billingPage.pinnedToast', { name: tbl.name }));
                      } catch (err: any) {
                        toast.error(err?.message ?? t('billingPage.failedToUpdatePin'));
                      }
                    }}
                  >
                    <Pin size={14} className={tbl?.isPinned ? 'text-blue-500 fill-blue-500' : 'text-gray-500'} />
                    {tbl?.isPinned ? t('common.unpinFromTop') : t('common.pinToTop')}
                  </button>
                  <button
                    disabled={!isFree}
                    title={title}
                    className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                    onClick={() => {
                      if (!tbl || !isFree) return;
                      setTransferMenu(null);
                      handleDeleteTable(tbl);
                    }}
                  >
                    <Trash2 size={14} />
                    {t('billingPage.deleteTable')}
                  </button>
                </>
              );
            })()}
          </div>
        </div>,
        document.body
      )}

      {/* Floor right-click context menu */}
      {floorContextMenu && createPortal(
        <div
          className="fixed inset-0 z-[10000]"
          onClick={() => setFloorContextMenu(null)}
          onContextMenu={(e) => { e.preventDefault(); setFloorContextMenu(null); }}
        >
          <div
            className="absolute bg-white rounded-lg shadow-xl border border-gray-200 py-1 min-w-[180px] context-menu-enter"
            style={{ left: floorContextMenu.x, top: floorContextMenu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-1.5 text-[10px] uppercase tracking-wide text-gray-400 border-b border-gray-100">
              {floorContextMenu.floor.name}
            </div>
            <button
              onClick={() => {
                const fl = floorContextMenu.floor;
                setFloorContextMenu(null);
                setEditFloorDialog(fl);
                setEditFloorName(fl.name);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              <Edit2 size={14} className="text-gray-500" />
              {t('billingPage.renameFloor')}
            </button>
            <button
              onClick={() => {
                const fl = floorContextMenu.floor;
                setFloorContextMenu(null);
                handleDeleteFloor(fl);
              }}
              disabled={floors.length <= 1}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 size={14} />
              {t('billingPage.deleteFloor')}
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Delete Table Confirmation */}
      {deleteTableConfirm && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 animate-fade-in" onClick={() => setDeleteTableConfirm(null)}>
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-80 p-5 animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold text-gray-900 mb-2">{t('billingPage.deleteTable')}</h3>
            <p className="text-sm text-gray-600 mb-4">
              {t('billingPage.deleteTable')} <span className="font-medium">"{deleteTableConfirm.name}"</span>?
            </p>
            {deleteTableError && (
              <div className="mb-3 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {deleteTableError}
              </div>
            )}
            {allowForceDeleteTable && (
              <p className="mb-3 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                {t('billingPage.forceDeleteTableWarning')}
              </p>
            )}
            <div className="flex gap-2">
              <button onClick={() => setDeleteTableConfirm(null)} className="flex-1 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200">{t('common.cancel')}</button>
              {allowForceDeleteTable ? (
                <button onClick={forceDeleteTableAction} className="flex-1 px-3 py-2 text-sm font-medium text-white bg-red-700 rounded-lg hover:bg-red-800">{t('common.forceDelete')}</button>
              ) : (
                <button onClick={confirmDeleteTable} className="flex-1 px-3 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700">{t('common.delete')}</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Floor Confirmation */}
      {deleteFloorConfirm && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 animate-fade-in" onClick={() => setDeleteFloorConfirm(null)}>
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-80 p-5 animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold text-gray-900 mb-2">{t('billingPage.deleteFloor')}</h3>
            <p className="text-sm text-gray-600 mb-4">
              {t('billingPage.deleteFloor')} <span className="font-medium">"{deleteFloorConfirm.name}"</span>?
            </p>
            {deleteFloorError && (
              <div className="mb-3 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {deleteFloorError}
              </div>
            )}
            {allowForceDeleteFloor && (
              <p className="mb-3 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                {t('billingPage.forceDeleteFloorWarning1')} <em>{t('billingPage.forceDeleteFloorWarningEm')}</em>{t('billingPage.forceDeleteFloorWarning2')}
              </p>
            )}
            <div className="flex gap-2">
              <button onClick={() => setDeleteFloorConfirm(null)} className="flex-1 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200">{t('common.cancel')}</button>
              {allowForceDeleteFloor ? (
                <button onClick={forceDeleteFloorAction} className="flex-1 px-3 py-2 text-sm font-medium text-white bg-red-700 rounded-lg hover:bg-red-800">{t('common.forceDelete')}</button>
              ) : (
                <button onClick={confirmDeleteFloor} className="flex-1 px-3 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700">{t('common.delete')}</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Table Dialog */}
      {editTableDialog && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 animate-fade-in" onClick={() => setEditTableDialog(null)}>
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-80 p-5 animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('tables.editTableTitle')}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('tables.tableNameLabel')}</label>
                <input
                  autoFocus
                  type="text"
                  value={editTableForm.name}
                  onChange={(e) => setEditTableForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('tables.capacityLabel')}</label>
                <input
                  type="number"
                  min="1"
                  value={editTableForm.capacity}
                  onChange={(e) => setEditTableForm((f) => ({ ...f, capacity: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setEditTableDialog(null)} className="flex-1 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200">{t('common.cancel')}</button>
              <button
                onClick={handleSaveEditTable}
                disabled={savingEditTable || !editTableForm.name.trim()}
                className="flex-1 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingEditTable ? t('common.saving') : t('common.save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Floor Dialog */}
      {editFloorDialog && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 animate-fade-in" onClick={() => setEditFloorDialog(null)}>
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-80 p-5 animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('billingPage.renameFloorTitle')}</h3>
            <input
              autoFocus
              type="text"
              value={editFloorName}
              onChange={(e) => setEditFloorName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveEditFloor()}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 mb-4"
            />
            <div className="flex gap-2">
              <button onClick={() => setEditFloorDialog(null)} className="flex-1 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200">{t('common.cancel')}</button>
              <button
                onClick={handleSaveEditFloor}
                disabled={!editFloorName.trim()}
                className="flex-1 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('common.save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer / Merge Modal */}
      {transferMergeModal && (
        <TransferMergeModal
          isOpen={true}
          mode={transferMergeModal.mode}
          sourceTable={transferMergeModal.table}
          sourceOrderId={transferMergeModal.orderId}
          tables={tables}
          initialSelectedItemId={transferMergeModal.initialSelectedItemId}
          onClose={() => setTransferMergeModal(null)}
          onSuccess={handleTransferMergeSuccess}
        />
      )}

      {/* Split Bill modal      {/* Split Bill modal — step 1: select items, step 2: pick target table */}
      {splitModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 animate-fade-in" onClick={() => setSplitModal(null)}>
          <div
            className="bg-white rounded-xl shadow-2xl border border-gray-200 w-96 max-h-[80vh] flex flex-col animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            {splitModal.step === 'items' ? (
              <>
                <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700">{t('billingPage.splitBillSelectItems')}</h3>
                    <p className="text-xs text-gray-400">{t('billingPage.chooseItemsToMove')}</p>
                  </div>
                  <button onClick={() => setSplitModal(null)} className="p-1 hover:bg-gray-100 rounded">
                    <X size={16} className="text-gray-400" />
                  </button>
                </div>
                <div className="overflow-y-auto flex-1 p-2">
                  {splitModal.items.map((item, idx) => (
                    <label
                      key={item.id}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors
                        ${item.selected ? 'bg-orange-50 border border-orange-200' : 'hover:bg-gray-50 border border-transparent'}`}
                    >
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={() => {
                          const updated = [...splitModal.items];
                          updated[idx] = { ...updated[idx], selected: !updated[idx].selected };
                          setSplitModal({ ...splitModal, items: updated });
                        }}
                        className="w-4 h-4 rounded border-gray-300 text-orange-600 focus:ring-orange-500"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-800 truncate">{item.name}</p>
                        <p className="text-xs text-gray-400">{t('billingPage.qty', { count: item.quantity })}</p>
                      </div>
                      <span className="text-sm font-medium text-gray-600">{formatCurrency(item.total)}</span>
                    </label>
                  ))}
                </div>
                <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
                  <div className="text-xs text-gray-500">
                    {t('billingPage.itemsOfTotal', { shown: splitModal.items.filter((i) => i.selected).length, total: splitModal.items.length })}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setSplitModal(null)}
                      className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      onClick={handleSplitBillNext}
                      disabled={splitModal.items.filter((i) => i.selected).length === 0}
                      className="px-3 py-1.5 text-sm font-medium text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {t('billingPage.nextPickTable')}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700">{t('billingPage.splitBillChooseTable')}</h3>
                    <p className="text-xs text-gray-400">
                      {t('billingPage.itemsWillMove', { count: splitModal.items.filter((i) => i.selected).length })}
                    </p>
                  </div>
                  <button onClick={() => setSplitModal({ ...splitModal, step: 'items' })} className="px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 rounded">
                    {t('common.back')}
                  </button>
                </div>
                <div className="overflow-y-auto flex-1">
                  {tables
                    .filter((t) => t.id !== splitModal.sourceTableId && t.status !== 'occupied')
                    .map((t) => (
                      <button
                        key={t.id}
                        className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-orange-50 hover:text-orange-700 border-b border-gray-50 last:border-0"
                        onClick={() => handleSplitBillConfirm(t.id)}
                      >
                        {t.name}
                      </button>
                    ))}
                  {tables.filter((t) => t.id !== splitModal.sourceTableId && t.status !== 'occupied').length === 0 && (
                    <div className="px-4 py-3 text-sm text-gray-400 text-center">{t('billingPage.noFreeTablesAvailable')}</div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Unsaved cart warning modal — shown when switching tables with un-KOT'd items */}
      {unsavedSwitchTarget !== null && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 animate-fade-in"
          onClick={() => setUnsavedSwitchTarget(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-[340px] overflow-hidden animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gray-50 px-6 pt-5 pb-4 text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-3">
                <AlertTriangle size={22} className="text-red-600" />
              </div>
              <h3 className="text-base font-semibold text-gray-900">{t('billingPage.unsavedItems')}</h3>
              <p className="text-xs text-gray-500 mt-1">{t('billingPage.notSentToKitchen')}</p>
            </div>
            <div className="px-6 py-4">
              <p className="text-sm text-gray-600 text-center">
                {t('billingPage.unsavedItemsWarning', { count: cart.length - (currentOrderId ? syncedItemCount : 0) })}
              </p>
            </div>
            <div className="px-6 pb-5 flex flex-col gap-2">
              <button
                onClick={async () => {
                  const target = unsavedSwitchTarget;
                  setUnsavedSwitchTarget(null);
                  try {
                    await handleKot();
                    await loadTableOrder(target);
                  } catch {
                    resetForNewTable(target);
                  }
                }}
                className="w-full py-2.5 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors"
              >
                {t('billingPage.sendToKotAndSwitch')}
              </button>
              <div className="flex gap-3">
                <button
                  onClick={() => setUnsavedSwitchTarget(null)}
                  className="flex-1 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={async () => {
                    const target = unsavedSwitchTarget;
                    setUnsavedSwitchTarget(null);
                    try {
                      await loadTableOrder(target);
                    } catch {
                      resetForNewTable(target);
                    }
                  }}
                  className="flex-1 py-2.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
                >
                  {t('billingPage.discardAndSwitch')}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Generic Unsaved Discard Confirmation Modal (order type switch, clear cart, draft parcel) */}
      {pendingDiscardConfirm && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 animate-fade-in"
          onClick={() => setPendingDiscardConfirm(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-700 w-[340px] overflow-hidden animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gray-50 dark:bg-slate-800 px-6 pt-5 pb-4 text-center">
              <div className="w-11 h-11 rounded-full bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center mx-auto mb-3">
                <AlertTriangle size={20} className="text-amber-600 dark:text-amber-400" />
              </div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">{pendingDiscardConfirm.title}</h3>
            </div>
            <div className="px-6 py-4">
              <p className="text-sm text-gray-600 dark:text-slate-300 text-center">{pendingDiscardConfirm.message}</p>
            </div>
            <div className="px-6 pb-5 flex gap-3">
              <button
                type="button"
                onClick={() => setPendingDiscardConfirm(null)}
                className="flex-1 py-2.5 text-sm font-medium text-gray-700 dark:text-slate-200 bg-gray-100 dark:bg-slate-800 rounded-lg hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = pendingDiscardConfirm.onConfirm;
                  setPendingDiscardConfirm(null);
                  fn();
                }}
                className="flex-1 py-2.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
              >
                {pendingDiscardConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Quick Add Floor Dialog */}
      {showAddFloorDialog && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 animate-fade-in" onClick={() => setShowAddFloorDialog(false)}>
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-72 p-5 animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('tables.addFloorTitle')}</h3>
            <input
              autoFocus
              type="text"
              value={newFloorName}
              onChange={(e) => setNewFloorName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleQuickAddFloor()}
              placeholder={t('billingPage.floorNamePlaceholder')}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 mb-4"
            />
            <div className="flex gap-2">
              <button onClick={() => setShowAddFloorDialog(false)} className="flex-1 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
                {t('common.cancel')}
              </button>
              <button
                onClick={handleQuickAddFloor}
                disabled={savingFloor || !newFloorName.trim()}
                className="flex-1 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingFloor ? t('common.adding') : t('common.add')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Table Dialog */}
      {showAddTableDialog && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 animate-fade-in" onClick={() => setShowAddTableDialog(false)}>
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-80 p-5 animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('billingPage.addTable')}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('tables.tableNameLabel')}</label>
                <input
                  autoFocus
                  type="text"
                  value={newTableForm.name}
                  onChange={(e) => setNewTableForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder={t('billingPage.tableNamePlaceholder')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('tables.capacityLabel')}</label>
                <input
                  type="number"
                  min="1"
                  value={newTableForm.capacity}
                  onChange={(e) => setNewTableForm((f) => ({ ...f, capacity: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setShowAddTableDialog(false)} className="flex-1 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
                {t('common.cancel')}
              </button>
              <button
                onClick={handleQuickAddTable}
                disabled={savingTable || !newTableForm.name.trim()}
                className="flex-1 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingTable ? t('common.adding') : t('billingPage.addTable')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Cheat Sheet Modal */}
      {showShortcuts && (
        <ShortcutsModal isOpen={showShortcuts} onClose={handleCloseShortcuts} />
      )}

      {/* Cancel Order Void Reason Modal */}
      {showCancelOrderModal && (
        <VoidReasonModal
          isOpen={showCancelOrderModal}
          onClose={handleCloseCancelOrder}
          onConfirm={handleConfirmCancelOrder}
          title={t('voidModal.cancelOrderTitle', 'Cancel Order — Select Reason')}
        />
      )}

      {/* Floating drag preview badge while rearranging tables */}
      {billingDragState &&
        createPortal(
          <div
            className="fixed top-0 left-0 z-[9999] pointer-events-none flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shadow-lg border bg-white dark:bg-slate-800 text-gray-900 dark:text-white border-blue-400 dark:border-blue-500 will-change-transform"
            style={{
              transform: `translate3d(${billingDragState.pointerX + 14}px, ${billingDragState.pointerY + 14}px, 0)`,
            }}
          >
            {billingDragState.blockedOverId !== null ? (
              <Lock size={12} className="text-amber-500 shrink-0" />
            ) : (
              <Move size={12} className="text-blue-600 dark:text-blue-400 shrink-0" />
            )}
            <span>{billingDragState.draggedName}</span>
          </div>,
          document.body
        )}
    </div>
  );
};

export default Billing;
