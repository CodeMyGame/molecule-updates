import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  Minus,
  Plus,
  X,
  StickyNote,
  Pause,
  Printer,
  Send,
  CreditCard,
  Trash2,
  ShoppingCart,
  Tag,
  Sparkles,
  Check,
  Pencil,
  Clock,
  MoreHorizontal,
  ArrowRightLeft,
  Split,
  RotateCw,
  Play,
  ShoppingBag,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useBillingStore } from '../../stores/billing.store';
import { formatCurrency } from '../../lib/formatters';
import { ipc } from '../../lib/ipc';
import Button from '../common/Button';
import Modal from '../common/Modal';
import Tooltip from '../common/Tooltip';
import VoidReasonModal from './VoidReasonModal';
import ParcelNameModal from './ParcelNameModal';
import { useTranslation } from 'react-i18next';
import { useMenuTranslations } from '../../hooks/useMenuTranslations';
import { useTaxTerminology } from '../../hooks/useTaxTerminology';
import { getTaxRegionForLanguage } from '../../lib/taxLocalePresets';
import { getUnsentQtyForMenuItem, hasLimitedStock } from '../../lib/menuStock';

// Clean perforated receipt tear divider with dashed line between KOT batches
const KotReceiptSeparator: React.FC<{
  label?: string;
  isPending?: boolean;
}> = ({ label, isPending }) => {
  return (
    <div className="relative my-0.5 select-none px-2">
      <div className="flex items-center gap-1">
        {/* Left ticket notch cutout */}
        <div className="w-2 h-2 rounded-full bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 -ml-0.5 shrink-0 shadow-inner" />

        {/* Perforated dashed tear line */}
        <div className="flex-1 border-t border-dashed border-gray-300 dark:border-gray-700" />

        {/* Center tear label badge */}
        <div className="px-1.5 py-0.2 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-[8px] font-mono font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-0.5 uppercase tracking-wider shrink-0 shadow-xs">
          <span className="text-[9px] text-gray-400 dark:text-gray-500">✂</span>
          <span>{label || (isPending ? 'Next KOT' : 'KOT Slip')}</span>
        </div>

        {/* Perforated dashed tear line */}
        <div className="flex-1 border-t border-dashed border-gray-300 dark:border-gray-700" />

        {/* Right ticket notch cutout */}
        <div className="w-2 h-2 rounded-full bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 -mr-0.5 shrink-0 shadow-inner" />
      </div>
    </div>
  );
};

function formatKotTime(isoString?: string): string {
  if (!isoString) return '';
  try {
    const d = new Date(isoString.includes('T') ? isoString : isoString.replace(' ', 'T') + 'Z');
    if (isNaN(d.getTime())) {
      const fallback = new Date(isoString);
      if (isNaN(fallback.getTime())) return '';
      return fallback.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

const PRESET_COOKING_INSTRUCTIONS = [
  { id: 'less_spicy', label: '🌶️ Less Spicy', text: 'Less Spicy' },
  { id: 'extra_spicy', label: '🔥 Extra Spicy', text: 'Extra Spicy' },
  { id: 'jain', label: '🧅 Jain (No Onion/Garlic)', text: 'Jain (No Onion/Garlic)' },
  { id: 'no_sugar', label: '🚫 No Sugar', text: 'No Sugar' },
  { id: 'extra_sauce', label: '🥫 Extra Sauce', text: 'Extra Sauce' },
  { id: 'extra_cheese', label: '🧀 Extra Cheese', text: 'Extra Cheese' },
  { id: 'crispy', label: '⚡ Extra Crispy', text: 'Extra Crispy' },
  { id: 'pack_sep', label: '🥡 Pack Separately', text: 'Pack Separately' },
  { id: 'less_salt', label: '🧂 Less Salt', text: 'Less Salt' },
  { id: 'less_oil', label: '🫒 Less Oil', text: 'Less Oil' },
  { id: 'less_ice', label: '🧊 Less Ice', text: 'Less Ice' },
];

interface CartPanelProps {
  currentTableName?: string;
  tables?: any[];
  menuItems?: { id: number; stockQuantity?: number | null }[];
  onHoldOrder: () => void;
  onUnholdOrder?: () => void;
  onKot: () => void;
  onPrintKot: () => void;
  onPay: () => void;
  onCancelOrder: () => void;
  onOpenDiscount: () => void;
  onItemRemoved?: () => void;
  onTransferOrder?: (orderItemId?: number) => void;
  onSplitBill?: () => void;
  onRefresh?: () => void | Promise<void>;
}

const CartPanel: React.FC<CartPanelProps> = ({
  currentTableName,
  tables,
  menuItems,
  onHoldOrder,
  onUnholdOrder,
  onKot,
  onPrintKot,
  onPay,
  onCancelOrder,
  onOpenDiscount,
  onItemRemoved,
  onTransferOrder,
  onSplitBill,
  onRefresh,
}) => {
  const { t, i18n } = useTranslation();
  const orderStatus = useBillingStore((s) => s.orderStatus);
  const [showOrderMenu, setShowOrderMenu] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      if (onRefresh) {
        await onRefresh();
      }
      toast.success(t('cart.orderRefreshed', 'Order refreshed'), { duration: 1500 });
    } catch {
      toast.error(t('cart.refreshFailed', 'Failed to refresh order'));
    } finally {
      setTimeout(() => setIsRefreshing(false), 350);
    }
  }, [onRefresh, t]);
  const [showTransferTooltip, setShowTransferTooltip] = useState(false);
  const cart = useBillingStore((s) => s.cart);
  const orderNotes = useBillingStore((s) => s.notes);
  const outboundTransfers = useBillingStore((s) => s.outboundTransfers);
  const currentOrderId = useBillingStore((s) => s.currentOrderId);
  const orderType = useBillingStore((s) => s.orderType);
  const parcelName = useBillingStore((s) => s.parcelName);
  const setParcelName = useBillingStore((s) => s.setParcelName);
  const parcelNumber = useBillingStore((s) => s.parcelNumber);
  const setParcelNumber = useBillingStore((s) => s.setParcelNumber);
  const [draftParcelNumber, setDraftParcelNumber] = useState<number | null>(null);
  const [showParcelModal, setShowParcelModal] = useState(false);

  useEffect(() => {
    if (orderType === 'takeaway' && !currentOrderId && !parcelNumber) {
      if (window.electronAPI?.orders?.getNextParcelNumber) {
        ipc<number>(window.electronAPI.orders.getNextParcelNumber())
          .then((num) => {
            if (num) {
              setDraftParcelNumber(num);
              setParcelNumber(num);
            }
          })
          .catch(() => {});
      }
    }
  }, [orderType, currentOrderId, parcelNumber, setParcelNumber]);

  const handleConfirmParcelName = useCallback(
    async (name: string | null) => {
      setParcelName(name);
      if (currentOrderId) {
        try {
          await ipc(window.electronAPI.orders.updateParcelName(currentOrderId, name));
          toast.success(
            name
              ? t('billing.parcelTaggedToast', { defaultValue: `🏷️ Tagged as "${name}"`, name })
              : t('billing.parcelTagClearedToast', { defaultValue: 'Parcel tag cleared' })
          );
          if (onRefresh) {
            await onRefresh();
          }
        } catch {
          toast.error(t('toast.updateOrderFailed', { defaultValue: 'Failed to update order' }));
        }
      } else if (name) {
        toast.success(t('billing.parcelTaggedToast', { defaultValue: `🏷️ Tagged as "${name}"`, name }));
      }
    },
    [currentOrderId, setParcelName, onRefresh, t]
  );

  // Helper to resolve an order number (e.g. "ORD-20261031-021") to a table name if known
  const resolveTableName = useCallback((nameOrOrder: string) => {
    if (nameOrOrder.toUpperCase().startsWith('ORD-') && tables && tables.length > 0) {
      for (const tbl of tables) {
        if (tbl.activeOrder?.orderNumber === nameOrOrder || tbl.orderNumber === nameOrOrder) {
          return tbl.name;
        }
      }
    }
    return nameOrOrder;
  }, [tables]);

  // Outbound transfer details (transferred / merged into)
  const outboundTransfersInfo = useMemo(() => {
    const tableMap = new Map<string, { tableName: string; items: Map<string, { name: string; quantity: number }> }>();

    const addTransferItem = (rawTable: string, itemName: string, qty: number) => {
      const resolved = resolveTableName(rawTable.trim());
      if (!resolved || !itemName.trim() || qty <= 0) return;
      if (currentTableName && resolved.toLowerCase() === currentTableName.toLowerCase()) return;

      const tblKey = resolved.toLowerCase();
      if (!tableMap.has(tblKey)) {
        tableMap.set(tblKey, { tableName: resolved, items: new Map() });
      }
      const entry = tableMap.get(tblKey)!;
      if (entry.tableName.startsWith('ORD-') && !resolved.startsWith('ORD-')) {
        entry.tableName = resolved;
      }

      const itemKey = itemName.trim().toLowerCase();
      const existing = entry.items.get(itemKey);
      if (existing) {
        existing.quantity = Math.max(existing.quantity, qty);
      } else {
        entry.items.set(itemKey, { name: itemName.trim(), quantity: qty });
      }
    };

    // 1. From store outboundTransfers for currentOrderId
    const storeEvents = currentOrderId ? outboundTransfers[currentOrderId] || [] : [];
    for (const evt of storeEvents) {
      if (evt.items && evt.items.length > 0) {
        for (const it of evt.items) {
          addTransferItem(evt.targetTableName, it.name, it.quantity);
        }
      } else {
        const resolved = resolveTableName(evt.targetTableName.trim());
        if (resolved && (!currentTableName || resolved.toLowerCase() !== currentTableName.toLowerCase())) {
          const tblKey = resolved.toLowerCase();
          if (!tableMap.has(tblKey)) {
            tableMap.set(tblKey, { tableName: resolved, items: new Map() });
          }
        }
      }
    }

    // 2. Parse transfer / merge from orderNotes
    if (orderNotes) {
      orderNotes.split('|').forEach((n) => {
        const trimmed = n.trim();
        if (/\bfrom\b/i.test(trimmed)) return;

        const match = trimmed.match(/(?:transferred(?:\s+partial\s+items)?\s+(?:to|into)|merged(?:\s+partial\s+items)?\s+(?:to|into))\s+([^:,|]+)(?::\s*([^|]+))?/i);
        if (match && match[1]) {
          const rawTbl = match[1].trim();
          const resolved = resolveTableName(rawTbl);
          if (resolved && (!currentTableName || resolved.toLowerCase() !== currentTableName.toLowerCase())) {
            const tblKey = resolved.toLowerCase();
            if (!tableMap.has(tblKey)) {
              tableMap.set(tblKey, { tableName: resolved, items: new Map() });
            }

            if (match[2]) {
              const rawItems = match[2].split(',');
              rawItems.forEach((ri) => {
                const itemStr = ri.trim();
                if (!itemStr) return;
                const qtyMatch = itemStr.match(/(.+?)\s*[xX×]\s*(\d+)/) || itemStr.match(/(\d+)\s*[xX×]\s*(.+)/);
                if (qtyMatch) {
                  if (/^\d+$/.test(qtyMatch[1])) {
                    addTransferItem(resolved, qtyMatch[2], parseInt(qtyMatch[1], 10));
                  } else {
                    addTransferItem(resolved, qtyMatch[1], parseInt(qtyMatch[2], 10));
                  }
                } else {
                  addTransferItem(resolved, itemStr, 1);
                }
              });
            }
          }
        }
      });
    }

    return Array.from(tableMap.values()).map((t) => ({
      tableName: t.tableName,
      items: Array.from(t.items.values()),
    }));
  }, [orderNotes, currentTableName, currentOrderId, outboundTransfers, resolveTableName]);

  const outboundTables = useMemo(() => {
    return Array.from(new Set(outboundTransfersInfo.map((o) => o.tableName)));
  }, [outboundTransfersInfo]);


  // Inbound transferred items (items on this table that came from another table)
  const transferredInItems = useMemo(() => {
    return cart.filter((item) => item.sourceTableName && item.sourceTableName !== currentTableName);
  }, [cart, currentTableName]);

  const uniqueInboundSources = useMemo(() => {
    return Array.from(new Set(transferredInItems.map((i) => i.sourceTableName).filter(Boolean)));
  }, [transferredInItems]);

  const discount = useBillingStore((s) => s.discount);
  const syncedItemCount = useBillingStore((s) => s.syncedItemCount);
  const syncedQuantities = useBillingStore((s) => s.syncedQuantities);
  const kots = useBillingStore((s) => s.kots);
  const addToCart = useBillingStore((s) => s.addToCart);
  const updateQuantity = useBillingStore((s) => s.updateQuantity);
  const incrementQuantity = useBillingStore((s) => s.incrementQuantity);
  const removeFromCart = useBillingStore((s) => s.removeFromCart);
  const updateItemNotes = useBillingStore((s) => s.updateItemNotes);
  const getSubtotal = useBillingStore((s) => s.getSubtotal);
  const getDiscountAmount = useBillingStore((s) => s.getDiscountAmount);
  const getTaxBreakdown = useBillingStore((s) => s.getTaxBreakdown);
  const getRoundOff = useBillingStore((s) => s.getRoundOff);
  const getGrandTotal = useBillingStore((s) => s.getGrandTotal);

  const taxTerms = useTaxTerminology();
  const taxRegion = getTaxRegionForLanguage(i18n.language);
  const showIndiaGstSplit = taxRegion === 'in';
  const { getName } = useMenuTranslations(cart.map((i) => i.menuItem));
  const [editingItemNote, setEditingItemNote] = useState<{
    indices: number[];
    itemName: string;
    variationName?: string;
  } | null>(null);
  const [noteText, setNoteText] = useState('');
  const [comboSuggestions, setComboSuggestions] = useState<any[]>([]);
  const [dismissedCombos, setDismissedCombos] = useState<Set<number>>(new Set());
  const lastClickTimeRef = useRef<number>(0);
  const combosCacheRef = useRef<any[] | null>(null);

  // KOT separation view toggle (persisted via billing store)
  const showKotSeparators = useBillingStore((s) => s.showKotSeparators);

  // Fetch combos and suggest matching ones based on cart items (debounced & cached)
  useEffect(() => {
    if (cart.length === 0) {
      setComboSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        let combos = combosCacheRef.current;
        if (!combos) {
          combos = await ipc<any[]>(window.electronAPI.menu.getCombos());
          if (combos) {
            combosCacheRef.current = combos;
          }
        }
        if (!combos) return;

        const cartItemIds = new Set(cart.map((c) => c.menuItem.id));
        const suggestions = combos.filter((combo) => {
          if (dismissedCombos.has(combo.id)) return false;
          // If any item in the combo is in the cart, suggest the combo
          const comboItemIds: number[] = (combo.items ?? combo.menuItemIds ?? []).map((i: any) => i.menuItemId ?? i);
          return comboItemIds.some((id) => cartItemIds.has(id));
        });
        setComboSuggestions(suggestions.slice(0, 2)); // max 2 suggestions
      } catch {
        // ignore
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [cart, dismissedCombos]);

  const subtotal = getSubtotal();
  const discountAmount = getDiscountAmount();
  const taxBreakdown = getTaxBreakdown();
  const totalTax = taxBreakdown.reduce((sum, t) => sum + t.total, 0);
  const roundOff = getRoundOff();
  const grandTotal = getGrandTotal();

  // Group cart items by KOT batch so that each KOT slip and pending batch
  // remain clearly distinct and separated by the bill-paper zig-zag separator.
  type CartGroup = {
    key: string;
    indices: number[];
    representative: typeof cart[number];
    totalQuantity: number;
    totalAmount: number;
    isSynced: boolean;
  };

  type KotBatch = {
    id: string;
    kotNumber?: string;
    kotIndex?: number;
    isPending: boolean;
    createdAt?: string;
    status?: string;
    station?: string;
    groups: CartGroup[];
    totalQuantity: number;
    totalAmount: number;
  };

  const sortedBatches = useMemo<KotBatch[]>(() => {
    const kotMetaByNumber = new Map<string, any>();
    for (const k of kots) {
      if (k.kotNumber) kotMetaByNumber.set(k.kotNumber, k);
    }

    const batches: KotBatch[] = [];
    const batchMap = new Map<string, KotBatch>();
    const groupMaps = new Map<string, Map<string, CartGroup>>();
    let sentCounter = 1;
    const kotIndexMap = new Map<string, number>();

    for (let i = 0; i < cart.length; i++) {
      const item = cart[i];
      const isItemSynced = i < syncedItemCount;
      const hasKotNum = !!item.kotNumber;
      const isPending = !hasKotNum && !isItemSynced;

      const batchKey = hasKotNum
        ? `kot:${item.kotNumber}`
        : isItemSynced
        ? 'kot:synced'
        : 'pending';

      let batch = batchMap.get(batchKey);
      let gMap = groupMaps.get(batchKey);
      if (!batch || !gMap) {
        const kotMeta = item.kotNumber ? kotMetaByNumber.get(item.kotNumber) : undefined;
        let kotIdx: number | undefined = undefined;
        if (!isPending) {
          if (item.kotNumber && !kotIndexMap.has(item.kotNumber)) {
            kotIndexMap.set(item.kotNumber, sentCounter++);
          }
          kotIdx = item.kotNumber ? kotIndexMap.get(item.kotNumber) : sentCounter++;
        }

        batch = {
          id: batchKey,
          kotNumber: item.kotNumber,
          kotIndex: kotIdx,
          isPending,
          createdAt: kotMeta?.createdAt || kotMeta?.printedAt || item.createdAt,
          status: kotMeta?.status || item.kotStatus || (isPending ? 'pending' : 'sent'),
          station: kotMeta?.station,
          groups: [],
          totalQuantity: 0,
          totalAmount: 0,
        };
        gMap = new Map<string, CartGroup>();
        batchMap.set(batchKey, batch);
        groupMaps.set(batchKey, gMap);
        batches.push(batch);
      }

      const addonKey = item.addons.length > 0 ? [...item.addons.map((a) => a.id)].sort((a, b) => a - b).join(',') : '';
      const noteKey = (item.notes ?? '').trim();
      const variationKey = item.variation?.id ?? 'none';
      const itemKey = !item.menuItem.id
        ? `temp:${i}:${item.menuItem.name}:${item.unitPrice}`
        : String(item.menuItem.id);
      const sourceKey = item.sourceTableName ? `src:${item.sourceTableName}` : 'local';
      const key = `${itemKey}|${variationKey}|${addonKey}|${noteKey}|${sourceKey}`;

      const existingGroup = gMap.get(key);
      if (existingGroup) {
        existingGroup.indices.push(i);
        existingGroup.totalQuantity += item.quantity;
        existingGroup.totalAmount += item.total;
      } else {
        const nextGroup: CartGroup = {
          key,
          indices: [i],
          representative: item,
          totalQuantity: item.quantity,
          totalAmount: item.total,
          isSynced: isItemSynced || hasKotNum,
        };
        gMap.set(key, nextGroup);
        batch.groups.push(nextGroup);
      }

      batch.totalQuantity += item.quantity;
      batch.totalAmount += item.total;
    }

    return batches.sort((a, b) => {
      if (a.isPending && !b.isPending) return -1;
      if (!a.isPending && b.isPending) return 1;
      return 0;
    });
  }, [cart, syncedItemCount, kots]);

  type CollapsedGroup = {
    key: string;
    indices: number[];
    representative: typeof cart[number];
    totalQuantity: number;
    totalAmount: number;
    minSyncedQty: number;
  };
  const collapsedGroups = useMemo<CollapsedGroup[]>(() => {
    const groups: CollapsedGroup[] = [];
    const groupMap = new Map<string, CollapsedGroup>();
    for (let i = 0; i < cart.length; i++) {
      const item = cart[i];
      const addonKey = item.addons.length > 0 ? [...item.addons.map((a) => a.id)].sort((a, b) => a - b).join(',') : '';
      const noteKey = (item.notes ?? '').trim();
      const variationKey = item.variation?.id ?? 'none';
      const itemKey = !item.menuItem.id
        ? `temp:${i}:${item.menuItem.name}:${item.unitPrice}`
        : String(item.menuItem.id);
      const sourceKey = item.sourceTableName ? `src:${item.sourceTableName}` : 'local';
      const key = `${itemKey}|${variationKey}|${addonKey}|${noteKey}|${sourceKey}`;
      const existing = groupMap.get(key);
      const syncedQty = i < syncedItemCount ? (syncedQuantities[i] ?? 0) : 0;
      if (existing) {
        existing.indices.push(i);
        existing.totalQuantity += item.quantity;
        existing.totalAmount += item.total;
        existing.minSyncedQty += syncedQty;
      } else {
        const nextGroup: CollapsedGroup = {
          key,
          indices: [i],
          representative: item,
          totalQuantity: item.quantity,
          totalAmount: item.total,
          minSyncedQty: syncedQty,
        };
        groupMap.set(key, nextGroup);
        groups.push(nextGroup);
      }
    }
    return groups;
  }, [cart, syncedItemCount, syncedQuantities]);

  const orderScopeKey = `${orderType}:${currentTableName ?? ''}:${currentOrderId ?? 'new'}`;
  const prevOrderScopeRef = useRef<string>(orderScopeKey);
  const prevQtyMapRef = useRef<Map<string, number>>(new Map());
  const prevGrandTotalRef = useRef<number>(grandTotal);
  const totalItemsQty = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const prevItemCountRef = useRef<number>(totalItemsQty);
  const isSameScope = prevOrderScopeRef.current === orderScopeKey;
  const isGrandTotalChanged = isSameScope && prevGrandTotalRef.current !== grandTotal;
  const isItemCountChanged = isSameScope && prevItemCountRef.current !== totalItemsQty;

  const activeCartRows = useMemo(
    () =>
      showKotSeparators
        ? sortedBatches.flatMap((b) => b.groups.map((g) => ({ key: `${b.id}:${g.key}`, qty: g.totalQuantity })))
        : collapsedGroups.map((g) => ({ key: `flat:${g.key}`, qty: g.totalQuantity })),
    [showKotSeparators, sortedBatches, collapsedGroups]
  );

  useEffect(() => {
    prevOrderScopeRef.current = orderScopeKey;
    prevGrandTotalRef.current = grandTotal;
    prevItemCountRef.current = totalItemsQty;
    const nextMap = new Map<string, number>();
    for (const row of activeCartRows) {
      nextMap.set(row.key, row.qty);
    }
    prevQtyMapRef.current = nextMap;
  }, [orderScopeKey, grandTotal, totalItemsQty, activeCartRows]);

  const handleOpenNotes = useCallback((indices: number[], itemName: string, variationName?: string, currentNotes?: string) => {
    setEditingItemNote({ indices, itemName, variationName });
    setNoteText(currentNotes ?? '');
  }, []);

  const handleSaveNotes = useCallback(() => {
    if (editingItemNote && editingItemNote.indices.length > 0) {
      const trimmed = noteText.trim();
      for (const idx of editingItemNote.indices) {
        updateItemNotes(idx, trimmed);
      }
      setEditingItemNote(null);
      setNoteText('');
    }
  }, [editingItemNote, noteText, updateItemNotes]);

  const togglePreset = useCallback((presetText: string) => {
    setNoteText((prev) => {
      const parts = prev.split(',').map((p) => p.trim()).filter(Boolean);
      const existingIndex = parts.findIndex((p) => p.toLowerCase() === presetText.toLowerCase());
      if (existingIndex >= 0) {
        parts.splice(existingIndex, 1);
      } else {
        parts.push(presetText);
      }
      return parts.join(', ');
    });
  }, []);

  const isPresetActive = useCallback((presetText: string) => {
    const parts = noteText.split(',').map((p) => p.trim().toLowerCase());
    return parts.includes(presetText.toLowerCase());
  }, [noteText]);

  const [pendingVoid, setPendingVoid] = useState<{
    indices: number[];
    name: string;
    quantity: number;
    amount: number;
  } | null>(null);

  const clearCart = useBillingStore((s) => s.clearCart);

  // Remove item: if it's already saved to the DB order, delete it there with reason
  const handleRemove = useCallback(async (index: number, reason?: string, staffId?: number) => {
    const item = cart[index];
    if (currentOrderId && index < syncedItemCount && item.orderItemId) {
      try {
        await ipc(window.electronAPI.orders.removeItem(currentOrderId, item.orderItemId, reason, staffId));
      } catch {
        // DB removal failed — still remove from local cart to stay consistent
      }
    }

    // Check if this is the last item — if so, cancel the entire order
    const isLastItem = cart.length === 1;
    if (isLastItem && currentOrderId) {
      try {
        await ipc(window.electronAPI.orders.updateStatus(currentOrderId, 'cancelled', reason, staffId));
      } catch { /* ignore */ }
      clearCart();
      onItemRemoved?.();
      return;
    }

    removeFromCart(index);
    onItemRemoved?.();
  }, [cart, currentOrderId, syncedItemCount, removeFromCart, clearCart, onItemRemoved]);

  const handleConfirmVoid = useCallback(async (reason: string, staffId?: number) => {
    if (!pendingVoid) return;
    for (const idx of [...pendingVoid.indices].sort((a, b) => b - a)) {
      await handleRemove(idx, reason, staffId);
    }
    setPendingVoid(null);
  }, [pendingVoid, handleRemove]);

  const handleGroupDecrement = useCallback((group: CartGroup) => {
    const now = Date.now();
    if (now - lastClickTimeRef.current < 40) return;
    lastClickTimeRef.current = now;

    if (group.isSynced) {
      // Sent KOT item: prompt void modal with reason
      const targetIdx = group.indices[group.indices.length - 1];
      const targetItem = cart[targetIdx];
      setPendingVoid({
        indices: [targetIdx],
        name: getName(targetItem.menuItem),
        quantity: 1,
        amount: targetItem.unitPrice,
      });
      return;
    }

    // Pending item: decrement or remove
    const targetIdx = group.indices[group.indices.length - 1];
    const targetItem = cart[targetIdx];
    if (targetItem.quantity <= 1) {
      handleRemove(targetIdx);
    } else {
      incrementQuantity(targetIdx, -1);
    }
  }, [cart, getName, handleRemove, incrementQuantity]);

  const canIncrementMenuItem = useCallback((menuItemId: number, fallbackStock?: number | null, itemName?: string): boolean => {
    if (!menuItemId) return true;
    const liveItem = menuItems?.find((m) => m.id === menuItemId);
    const effectiveStock = liveItem !== undefined ? liveItem.stockQuantity : fallbackStock;
    if (!hasLimitedStock({ stockQuantity: effectiveStock })) return true;

    const liveState = useBillingStore.getState();
    const unsentQty = getUnsentQtyForMenuItem(
      liveState.cart,
      liveState.syncedItemCount,
      liveState.syncedQuantities,
      menuItemId
    );
    const stockLeft = Number(effectiveStock ?? 0);
    if (unsentQty >= stockLeft) {
      toast.error(
        t('menu.stockLimitReached', {
          name: itemName ?? '',
          count: stockLeft,
          defaultValue: 'Only {{count}} left in stock for {{name}}',
        })
      );
      return false;
    }
    return true;
  }, [menuItems, t]);

  const handleGroupIncrement = useCallback((group: CartGroup) => {
    const now = Date.now();
    if (now - lastClickTimeRef.current < 40) return;
    lastClickTimeRef.current = now;

    const rep = group.representative;
    if (!canIncrementMenuItem(rep.menuItem.id, rep.menuItem.stockQuantity, getName(rep.menuItem))) {
      return;
    }

    if (group.isSynced) {
      // Sent KOT item: queue +1 in the new pending batch for the next KOT
      const addonsTotal = (rep.addons ?? []).reduce((sum, a) => sum + (a.price ?? 0), 0);
      const normalizedBasePrice = (rep.unitPrice && rep.addons.length > 0 && rep.menuItem.basePrice >= rep.unitPrice)
        ? Math.max(0, rep.unitPrice - addonsTotal)
        : rep.menuItem.basePrice;
      addToCart({ ...rep.menuItem, basePrice: normalizedBasePrice }, rep.variation, rep.addons);
      toast.success(t('cart.addedToNextKot', 'Added 1 to new items for next KOT'));
      return;
    }

    // Pending item: increment directly
    const targetIdx = group.indices[group.indices.length - 1];
    incrementQuantity(targetIdx, 1);
  }, [addToCart, incrementQuantity, canIncrementMenuItem, getName, t]);

  const handleGroupRemove = useCallback(async (group: CartGroup) => {
    if (group.isSynced) {
      setPendingVoid({
        indices: group.indices,
        name: getName(group.representative.menuItem),
        quantity: group.totalQuantity,
        amount: group.totalAmount,
      });
      return;
    }

    for (const idx of [...group.indices].sort((a, b) => b - a)) {
      await handleRemove(idx);
    }
  }, [getName, handleRemove]);

  if (cart.length === 0) {
    return (
      <div data-tour="cart-panel" className="flex flex-col h-full bg-white">
        {/* Header */}
        <div className="px-3 py-1.5 border-b border-gray-200">
          <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-gray-900">
            {orderType === 'takeaway' ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <ShoppingBag size={13} />
                <span>
                  {parcelNumber || draftParcelNumber
                    ? `Parcel #${parcelNumber || draftParcelNumber}`
                    : currentOrderId
                    ? `Parcel #${currentOrderId}`
                    : t('tables.parcelShelfTitle', { defaultValue: 'New Takeaway Parcel' })}
                </span>
                {parcelName ? (
                  <button
                    type="button"
                    onClick={() => setShowParcelModal(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200 transition-colors cursor-pointer"
                    title={t('billing.editParcelName', { defaultValue: 'Edit parcel tag' })}
                  >
                    <span>🏷️</span>
                    <span className="max-w-[90px] truncate">{parcelName}</span>
                    <Pencil size={8} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowParcelModal(true)}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-dashed border-emerald-300 transition-colors cursor-pointer"
                    title={t('billing.addParcelName', { defaultValue: 'Add parcel tag (e.g. Zomato, Swiggy)' })}
                  >
                    <Tag size={9} />
                    <span>+ Tag</span>
                  </button>
                )}
              </span>
            ) : (
              <>
                {t('cart.currentOrder')}
                {currentOrderId && (
                  <span className="ml-1.5 text-[10px] font-normal text-gray-500">
                    #{String(currentOrderId).padStart(3, '0')}
                  </span>
                )}
              </>
            )}
            <span
              key={isItemCountChanged ? `${orderScopeKey}-cnt-${totalItemsQty}` : undefined}
              className={`ml-2 inline-flex items-center px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60 align-middle ${
                isItemCountChanged ? 'cart-qty-pop' : ''
              }`}
            >
              {t('tables.itemsCount', { count: totalItemsQty, defaultValue: `${totalItemsQty} items` })}
            </span>
          </h2>
          <div className="flex items-center gap-1.5">
            {Boolean(currentOrderId && onRefresh) && (
              <Tooltip text={t('cart.refreshOrder', 'Refresh Order')} position="bottom" delay={false}>
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  aria-label={t('cart.refreshOrder', 'Refresh Order')}
                  className="flex items-center justify-center w-8 h-8 rounded-full border border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100 hover:text-gray-800 hover:border-gray-300 transition-all active:scale-95 disabled:opacity-50"
                  title={t('cart.refreshOrder', 'Refresh Order')}
                >
                  <RotateCw size={13} className={isRefreshing ? 'animate-spin text-blue-600' : ''} />
                </button>
              </Tooltip>
            )}
          </div>
        </div>
      </div>

        {/* Empty state */}
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 px-4">
          {orderType === 'takeaway' && !currentOrderId ? (
            <div className="flex flex-col items-center text-center max-w-[220px]">
              <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 shadow-xs">
                <ShoppingBag size={26} strokeWidth={2} />
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 mb-2">
                🛍️ {parcelName ? `New Parcel (${parcelName})` : t('tables.parcelShelfTitle', { defaultValue: 'New Takeaway Parcel' })}
              </span>
              <p className="text-xs font-bold text-gray-800">{t('billing.newParcelStartedPrompt', { defaultValue: 'Select dishes from the menu' })}</p>
              <p className="text-[11px] text-gray-500 mt-1 leading-snug">
                {t('billing.newParcelNextStep', { defaultValue: 'Tap any dish on the menu to add items to this parcel order.' })}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center max-w-[220px]">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-blue-500/20 dark:to-indigo-500/20 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-500/30 flex items-center justify-center mb-3 shadow-xs">
                <ShoppingCart size={26} strokeWidth={2} />
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-500/30 mb-2">
                🛒 {t('cart.currentOrder')}
              </span>
              <p className="text-xs font-bold text-gray-800 dark:text-gray-100">{t('cart.empty')}</p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 leading-snug">{t('cart.emptyDesc')}</p>
            </div>
          )}

          {currentOrderId && (
            <Button
              variant="danger"
              size="sm"
              icon={<Trash2 size={13} />}
              onClick={onCancelOrder}
              className="mt-4"
            >
              {t('cart.cancelOrder', 'Cancel Order')}
            </Button>
          )}
        </div>
        {showParcelModal && (
          <ParcelNameModal
            isOpen={showParcelModal}
            onClose={() => setShowParcelModal(false)}
            currentName={parcelName}
            onConfirm={handleConfirmParcelName}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-l border-gray-200 dark:border-slate-800 text-gray-900 dark:text-white">
      {/* Header */}
      <div className="px-3.5 py-2 border-b border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-shrink-0">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-gray-900 dark:text-white">
            {orderType === 'takeaway' ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <ShoppingBag size={13} />
                <span>
                  {parcelNumber || draftParcelNumber
                    ? `Parcel #${parcelNumber || draftParcelNumber}`
                    : currentOrderId
                    ? `Parcel #${currentOrderId}`
                    : t('tables.parcelShelfTitle', { defaultValue: 'Takeaway Parcel' })}
                </span>
                {parcelName ? (
                  <button
                    type="button"
                    onClick={() => setShowParcelModal(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200 transition-colors cursor-pointer"
                    title={t('billing.editParcelName', { defaultValue: 'Edit parcel tag' })}
                  >
                    <span>🏷️</span>
                    <span className="max-w-[90px] truncate">{parcelName}</span>
                    <Pencil size={8} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowParcelModal(true)}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-dashed border-emerald-300 transition-colors cursor-pointer"
                    title={t('billing.addParcelName', { defaultValue: 'Add parcel tag (e.g. Zomato, Swiggy)' })}
                  >
                    <Tag size={9} />
                    <span>+ Tag</span>
                  </button>
                )}
              </span>
            ) : (
              <>
                {t('cart.currentOrder')}
                {currentOrderId && (
                  <span className="ml-1.5 text-[10px] font-normal text-gray-500">
                    #{String(currentOrderId).padStart(3, '0')}
                  </span>
                )}
              </>
            )}
            <span
              key={isItemCountChanged ? `${orderScopeKey}-cnt-${totalItemsQty}` : undefined}
              className={`ml-2 inline-flex items-center px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60 align-middle ${
                isItemCountChanged ? 'cart-qty-pop' : ''
              }`}
            >
              {t('tables.itemsCount', { count: totalItemsQty, defaultValue: `${totalItemsQty} items` })}
            </span>
          </h2>
          <div className="flex items-center gap-1.5">
            {/* Refresh Order Button */}
            {Boolean(currentOrderId && onRefresh) && (
              <Tooltip text={t('cart.refreshOrder', 'Refresh Order')} position="bottom" delay={false}>
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  aria-label={t('cart.refreshOrder', 'Refresh Order')}
                  className="flex items-center justify-center w-8 h-8 rounded-full border border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100 hover:text-gray-800 hover:border-gray-300 transition-all active:scale-95 disabled:opacity-50"
                  title={t('cart.refreshOrder', 'Refresh Order')}
                >
                  <RotateCw size={13} className={isRefreshing ? 'animate-spin text-blue-600' : ''} />
                </button>
              </Tooltip>
            )}

            {/* Order options icon near to KOT view */}
            {currentOrderId && (onTransferOrder || onSplitBill) && (
              <div className="relative">
                <Tooltip text={t('cart.orderOptions', 'Order Options')} position="bottom" delay={false}>
                  <button
                    type="button"
                    onClick={() => setShowOrderMenu((v) => !v)}
                    aria-label={t('cart.orderOptions', 'Order Options')}
                    className="w-8 h-8 rounded-full text-gray-500 hover:text-gray-800 hover:bg-gray-100 border border-gray-200 transition-colors flex items-center justify-center"
                  >
                    <MoreHorizontal size={15} />
                  </button>
                </Tooltip>

                {showOrderMenu && (
                  <>
                    <div className="fixed inset-0 z-[9990]" onClick={() => setShowOrderMenu(false)} />
                    <div className="absolute right-0 top-full mt-1 z-[9991] bg-white rounded-xl shadow-xl border border-gray-200 py-1 min-w-[160px] context-menu-enter">
                      {onTransferOrder && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowOrderMenu(false);
                            onTransferOrder();
                          }}
                          className="w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2"
                        >
                          <ArrowRightLeft size={13} className="text-blue-600" />
                          <span>{t('billingPage.transferOrder')}</span>
                        </button>
                      )}

                      {onSplitBill && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowOrderMenu(false);
                            onSplitBill();
                          }}
                          className="w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-orange-50 hover:text-orange-700 flex items-center gap-2"
                        >
                          <Split size={13} className="text-orange-600" />
                          <span>{t('billingPage.splitBill')}</span>
                        </button>
                      )}

                      <div className="border-t border-gray-100 my-0.5" />
                      <button
                        type="button"
                        onClick={() => {
                          setShowOrderMenu(false);
                          onCancelOrder();
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 flex items-center gap-2"
                      >
                        <Trash2 size={13} />
                        <span>{t('cart.cancelOrder', 'Cancel Order')}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cart items */}
      <div className="flex-1 overflow-y-auto">
        {/* Outbound transfer notice for source table (T1) */}
        {outboundTables.length > 0 && (
          <div
            onMouseEnter={() => setShowTransferTooltip(true)}
            onMouseLeave={() => setShowTransferTooltip(false)}
            onClick={() => setShowTransferTooltip((prev) => !prev)}
            className="group/transferBanner relative mx-2.5 my-1.5 px-3 py-2 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-300/80 dark:border-amber-800/60 rounded-xl text-xs text-amber-950 dark:text-amber-200 flex items-center justify-between shadow-2xs cursor-pointer select-none"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="p-1 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 shrink-0">
                <ArrowRightLeft size={13} className="text-amber-700 dark:text-amber-300" />
              </span>
              <p className="font-semibold text-xs text-amber-950 dark:text-amber-200 truncate">
                {t('cart.someItemsTransferredTo', { table: outboundTables.join(', '), defaultValue: 'Some items transferred to {{table}}' })}
              </p>
            </div>

            {/* Hover popover / tooltip listing transferred items */}
            {showTransferTooltip && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-gray-900/95 text-white p-3 rounded-xl shadow-2xl border border-gray-700 context-menu-enter">
                <div className="font-semibold text-amber-300 pb-1 mb-2 border-b border-gray-700/80 flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5">
                    <ArrowRightLeft size={12} className="text-amber-400" />
                    <span>{t('cart.transferredItemsTitle', 'Transferred Items')}</span>
                  </span>
                  <span className="text-[10px] text-gray-400">
                    {outboundTables.join(', ')}
                  </span>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {outboundTransfersInfo.map((info, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400/90">
                        {t('cart.transferredTo', { table: info.tableName, defaultValue: `To ${info.tableName}:` })}
                      </div>
                      {info.items.length > 0 ? (
                        <ul className="space-y-1 pl-1">
                          {info.items.map((it, iIdx) => (
                            <li key={iIdx} className="text-xs text-gray-200 flex items-center justify-between gap-2">
                              <span className="truncate">• {it.name}</span>
                              <span className="font-mono text-amber-300 text-[11px] shrink-0 font-medium">×{it.quantity}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[11px] text-gray-400 italic pl-1">
                          {t('cart.itemsTransferredNotice', 'Items moved to table')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Inbound transfer notice for destination table (T2) */}
        {transferredInItems.length > 0 && (
          <div className="mx-2.5 my-2 p-2.5 bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-50 dark:from-blue-950/70 dark:via-indigo-950/50 dark:to-blue-950/70 border border-blue-300 dark:border-blue-800/80 rounded-xl text-xs text-blue-950 dark:text-blue-100 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="p-1 rounded-lg bg-blue-200/80 dark:bg-blue-900/80 text-blue-800 dark:text-blue-300 shrink-0">
                  <ArrowRightLeft size={13} className="text-blue-800 dark:text-blue-300" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-[12px] text-blue-950 dark:text-blue-200 truncate">
                    {t('cart.transferredInTitle', { source: uniqueInboundSources.join(', '), defaultValue: 'Transferred from {{source}}' })}
                  </p>
                  <p className="text-[10px] text-blue-700/80 dark:text-blue-300/90 truncate">
                    {t('cart.transferredInSubtitle', 'Highlighted items were moved from another table')}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-200 dark:bg-blue-900/80 text-blue-900 dark:text-blue-200 border border-transparent dark:border-blue-700/60 shrink-0">
                {transferredInItems.length} {t('common.items', 'items')}
              </span>
            </div>
          </div>
        )}
        {showKotSeparators ? (
          <div className="py-0.5">
            {sortedBatches.map((batch, batchIdx) => {
              const formattedTime = formatKotTime(batch.createdAt);
              const isFirstBatch = batchIdx === 0;

              return (
                <React.Fragment key={batch.id}>
                  {/* Perforated dashed bill paper separator between KOT batches */}
                  {!isFirstBatch && (
                    <KotReceiptSeparator
                      label={batch.isPending ? t('cart.newItems', 'New Items') : (batch.kotIndex ? `KOT #${batch.kotIndex}` : undefined)}
                      isPending={batch.isPending}
                    />
                  )}

                  {/* Receipt slip card container for this KOT batch */}
                  <div className={`mx-2 my-0.5 rounded-lg border transition-shadow ${
                    batch.isPending
                      ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/20 dark:bg-gray-800/90 shadow-xs'
                      : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-xs'
                  }`}>
                    {/* KOT Slip Header */}
                    {batch.isPending ? (
                      <div className="px-2.5 py-1.5 bg-gradient-to-r from-amber-50/90 to-orange-50/70 dark:from-amber-950/70 dark:to-orange-950/50 border-b border-amber-200 dark:border-amber-900/60 rounded-t-lg flex items-center justify-between">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-5 h-5 rounded-md bg-amber-200 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200 flex items-center justify-center font-bold text-[10px] shrink-0">
                            ⏳
                          </div>
                          <div className="min-w-0">
                            <span className="text-[11px] font-bold text-amber-950 dark:text-amber-200 tracking-tight">
                              {sortedBatches.length > 1
                                ? t('cart.newItemsPending', 'New Items (Pending KOT)')
                                : t('cart.pendingKot', 'Order Items (Pending KOT)')}
                            </span>
                            <p className="text-[9px] text-amber-700/80 dark:text-amber-400/90">
                              {t('cart.notSentToKitchen', 'Not sent to kitchen yet')}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800/70 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                            {t('cart.unsent', 'Unsent')}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="px-2.5 py-1.5 bg-gradient-to-r from-gray-50 to-slate-50 dark:from-gray-800 dark:to-gray-800 border-b border-gray-200 dark:border-gray-700 rounded-t-lg flex items-center justify-between">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-5 h-5 rounded-md bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-[10px] shrink-0">
                            #{batch.kotIndex ?? 1}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-bold text-gray-900 dark:text-gray-100 tracking-tight">
                                {batch.kotNumber ? `KOT #${batch.kotIndex}` : t('cart.kotSlip', 'KOT Slip')}
                              </span>
                              {batch.station && (
                                <span className="text-[9px] font-medium bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-1 py-0.2 rounded">
                                  {batch.station}
                                </span>
                              )}
                            </div>
                            {batch.kotNumber && (
                              <p className="text-[9px] font-mono text-gray-400 dark:text-gray-500 truncate">
                                {batch.kotNumber}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {formattedTime && (
                            <span className="text-[10px] text-gray-500 dark:text-gray-400 font-mono flex items-center gap-0.5">
                              <Clock size={10} className="text-gray-400 dark:text-gray-500" />
                              {formattedTime}
                            </span>
                          )}
                          <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full flex items-center gap-1 border ${
                            batch.status === 'ready'
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                              : batch.status === 'preparing'
                              ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                              : batch.status === 'served'
                              ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                              : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                          }`}>
                            <Check size={9} />
                            {batch.status ? (batch.status.charAt(0).toUpperCase() + batch.status.slice(1)) : 'Sent'}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Items in this batch */}
                    <div className="divide-y divide-gray-100 dark:divide-gray-800">
                      {batch.groups.map((group) => {
                        const item = group.representative;
                        const totalQty = group.totalQuantity;
                        const totalAmt = group.totalAmount;

                        const isTransferredIn = Boolean(item.sourceTableName && item.sourceTableName !== currentTableName);
                        const rowKey = `${batch.id}:${group.key}`;
                        const prevQty = isSameScope ? prevQtyMapRef.current.get(rowKey) : undefined;
                        const isNewlyAdded = isSameScope && prevQty === undefined;
                        const isQtyChanged = isSameScope && prevQty !== undefined && prevQty !== totalQty;
                        return (
                          <div
                            key={group.key}
                            style={
                              isTransferredIn
                                ? { borderLeftColor: '#3b82f6', borderLeftWidth: '3px' }
                                : undefined
                            }
                            className={`px-2.5 py-1.5 group hover:bg-gray-50/50 transition-colors ${
                              isNewlyAdded ? 'cart-row-enter' : ''
                            } ${
                              isTransferredIn
                                ? "bg-blue-50/40 border-l-[3px] !border-l-blue-500 pl-2"
                                : ""
                            }`}
                          >
                            <div className="flex items-start gap-1.5">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-1.5">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <p className="text-xs font-medium text-gray-900 dark:text-gray-100 truncate">
                                        {getName(item.menuItem)}
                                      </p>
                                      {isTransferredIn && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                                          <ArrowRightLeft size={9} className="text-blue-600 dark:text-blue-400" />
                                          {t('cart.fromTable', { name: item.sourceTableName, defaultValue: 'From {{name}}' })}
                                        </span>
                                      )}
                                    </div>
                                    {item.variation && (
                                      <p className="text-[10px] text-gray-500 dark:text-gray-400">{item.variation.name}</p>
                                    )}
                                  </div>
                                  <p className="text-xs font-semibold text-gray-900 dark:text-gray-100 flex-shrink-0">
                                    {formatCurrency(totalAmt)}
                                  </p>
                                </div>

                                {item.addons.length > 0 && (
                                  <div className="space-y-0">
                                    {item.addons.map((addon) => (
                                      <p key={addon.id} className="text-[10px] text-gray-400 dark:text-gray-500">
                                        + {addon.name} ({formatCurrency(addon.price)})
                                      </p>
                                    ))}
                                  </div>
                                )}

                                {item.notes ? (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenNotes(group.indices, getName(item.menuItem), item.variation?.name, item.notes)}
                                    className="mt-1 flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 rounded-lg px-1.5 py-0.5 text-[10px] cursor-pointer transition-colors max-w-full text-left font-medium"
                                  >
                                    <StickyNote size={10} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
                                    <span className="truncate">{item.notes}</span>
                                    <Pencil size={9} className="text-amber-500 dark:text-amber-400 flex-shrink-0 opacity-70 ml-0.5" />
                                  </button>
                                ) : null}

                                <div className="flex items-center gap-1.5 mt-1">
                                  <div className="flex items-center border border-gray-200 dark:border-gray-700 rounded-md bg-white dark:bg-gray-900">
                                    <Tooltip
                                      text={group.isSynced ? t('cart.voidItemTooltip', 'Cancel sent item (requires reason)') : t('cart.decreaseQty', 'Decrease quantity')}
                                      position="top"
                                      delay={false}
                                    >
                                      <button
                                        onClick={() => handleGroupDecrement(group)}
                                        aria-label={t('cart.decreaseQty', 'Decrease quantity')}
                                        className={`px-1.5 py-1 rounded-l-md transition-all active:scale-90 ${
                                          group.isSynced
                                            ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40'
                                            : 'text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40'
                                        }`}
                                      >
                                        <Minus size={11} />
                                      </button>
                                    </Tooltip>
                                    <span
                                      key={isQtyChanged ? `${rowKey}-q-${totalQty}` : undefined}
                                      className={`px-1.5 text-[11px] font-semibold text-gray-900 dark:text-gray-100 min-w-[20px] text-center ${
                                        isQtyChanged ? 'cart-qty-pop' : ''
                                      }`}
                                    >
                                      {totalQty}
                                    </span>
                                    <Tooltip
                                      text={group.isSynced ? t('cart.addToNextKotTooltip', 'Add 1 more to new items (for next KOT)') : t('cart.increaseQty', 'Increase quantity')}
                                      position="top"
                                      delay={false}
                                    >
                                      <button
                                        onClick={() => handleGroupIncrement(group)}
                                        aria-label={t('cart.increaseQty', 'Increase quantity')}
                                        className="px-1.5 py-1 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-r-md transition-all active:scale-90"
                                      >
                                        <Plus size={11} />
                                      </button>
                                    </Tooltip>
                                  </div>

                                  <span className="text-[10px] text-gray-400 dark:text-gray-500">
                                    @ {formatCurrency(item.unitPrice)}
                                  </span>

                                  <div className="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                    {currentOrderId && onTransferOrder && item.orderItemId && (
                                      <Tooltip text={t('cart.transferItem', 'Transfer item')} position="top" delay={false}>
                                        <button
                                          type="button"
                                          onClick={() => onTransferOrder(item.orderItemId)}
                                          aria-label={t('cart.transferItem', 'Transfer item')}
                                          className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                                        >
                                          <ArrowRightLeft size={12} />
                                        </button>
                                      </Tooltip>
                                    )}
                                    <Tooltip text={item.notes ? t('cart.editNote', 'Edit cooking note') : t('cart.addNote', 'Add cooking note')} position="top" delay={false}>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenNotes(group.indices, getName(item.menuItem), item.variation?.name, item.notes)}
                                        aria-label={item.notes ? t('cart.editNote', 'Edit cooking note') : t('cart.addNote', 'Add cooking note')}
                                        className={`p-1.5 rounded-lg transition-colors ${
                                          item.notes
                                            ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                                            : 'text-gray-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                        }`}
                                      >
                                        <StickyNote size={13} />
                                      </button>
                                    </Tooltip>
                                    <Tooltip text={group.isSynced ? t('cart.voidItem', 'Cancel item') : t('cart.removeItem', 'Remove item')} position="top" delay={false}>
                                      <button
                                        onClick={() => handleGroupRemove(group)}
                                        aria-label={group.isSynced ? t('cart.voidItem', 'Cancel item') : t('cart.removeItem', 'Remove item')}
                                        className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                                      >
                                        <X size={13} />
                                      </button>
                                    </Tooltip>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Batch subtotal footer */}
                    <div className="px-2.5 py-1 bg-gray-50/70 dark:bg-gray-900/60 border-t border-gray-100 dark:border-gray-800 rounded-b-lg flex items-center justify-between text-[10px] text-gray-500 dark:text-gray-400">
                      <span>{t('cart.slipItems', '{{count}} items', { count: batch.totalQuantity })}</span>
                      <span className="font-semibold text-gray-700 dark:text-gray-200">
                        {formatCurrency(batch.totalAmount)}
                      </span>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {collapsedGroups.map((group) => {
              const item = group.representative;
              const lastIndex = group.indices[group.indices.length - 1];
              const totalQty = group.totalQuantity;
              const totalAmt = group.totalAmount;
              const isMerged = group.indices.length > 1;

              const isTransferredIn = Boolean(item.sourceTableName && item.sourceTableName !== currentTableName);
              const flatRowKey = `flat:${group.key}`;
              const prevQty = isSameScope ? prevQtyMapRef.current.get(flatRowKey) : undefined;
              const isNewlyAdded = isSameScope && prevQty === undefined;
              const isQtyChanged = isSameScope && prevQty !== undefined && prevQty !== totalQty;
              return (
                <div
                  key={group.key}
                  style={
                    isTransferredIn
                      ? { borderLeftColor: '#3b82f6', borderLeftWidth: '3px' }
                      : undefined
                  }
                  className={`px-3 py-1.5 group hover:bg-gray-50/50 transition-colors ${
                    isNewlyAdded ? 'cart-row-enter' : ''
                  } ${
                    isTransferredIn
                      ? "bg-blue-50/40 dark:bg-blue-950/20 border-l-[3px] !border-l-blue-500 pl-2.5"
                      : ""
                  }`}
                >
                  <div className="flex items-start gap-1.5">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-medium text-gray-900 dark:text-gray-100 truncate">
                              {getName(item.menuItem)}
                            </p>
                            {isTransferredIn && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                                <ArrowRightLeft size={9} className="text-blue-600 dark:text-blue-400" />
                                {t('cart.fromTable', { name: item.sourceTableName, defaultValue: 'From {{name}}' })}
                              </span>
                            )}
                          </div>
                          {item.variation && (
                            <p className="text-[10px] text-gray-500 dark:text-gray-400">{item.variation.name}</p>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-gray-900 dark:text-gray-100 flex-shrink-0">
                          {formatCurrency(totalAmt)}
                        </p>
                      </div>

                      {item.addons.length > 0 && (
                        <div className="space-y-0">
                          {item.addons.map((addon) => (
                            <p key={addon.id} className="text-[10px] text-gray-400 dark:text-gray-500">
                              + {addon.name} ({formatCurrency(addon.price)})
                            </p>
                          ))}
                        </div>
                      )}

                      {item.notes ? (
                        <button
                          type="button"
                          onClick={() => handleOpenNotes(group.indices, getName(item.menuItem), item.variation?.name, item.notes)}
                          className="mt-1 flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 rounded-lg px-1.5 py-0.5 text-[10px] cursor-pointer transition-colors max-w-full text-left font-medium"
                        >
                          <StickyNote size={10} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
                          <span className="truncate">{item.notes}</span>
                          <Pencil size={9} className="text-amber-500 dark:text-amber-400 flex-shrink-0 opacity-70 ml-0.5" />
                        </button>
                      ) : null}

                      <div className="flex items-center gap-1.5 mt-1">
                        <div className="flex items-center border border-gray-200 dark:border-gray-700 rounded-md bg-white dark:bg-gray-900">
                          <button
                            onClick={() => {
                              const now = Date.now();
                              if (now - lastClickTimeRef.current < 40) return;
                              lastClickTimeRef.current = now;

                              const targetIdx = lastIndex;
                              const targetItem = cart[targetIdx];
                              const newQty = targetItem.quantity - 1;
                              const minQty = targetIdx < syncedItemCount ? (syncedQuantities[targetIdx] ?? 1) : 1;
                              if (newQty < minQty) {
                                const isSyncedRow = currentOrderId && targetIdx < syncedItemCount && targetItem?.orderItemId;
                                if (isSyncedRow) {
                                  setPendingVoid({
                                    indices: [targetIdx],
                                    name: getName(targetItem.menuItem),
                                    quantity: 1,
                                    amount: targetItem.unitPrice,
                                  });
                                } else {
                                  handleRemove(targetIdx);
                                }
                                return;
                              }
                              incrementQuantity(targetIdx, -1);
                            }}
                            aria-label={t('cart.decreaseQty', 'Decrease quantity')}
                            className="px-1.5 py-1 text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-l-md transition-all active:scale-90"
                          >
                            <Minus size={11} />
                          </button>
                          <span
                            key={isQtyChanged ? `${flatRowKey}-q-${totalQty}` : undefined}
                            className={`px-1.5 text-[11px] font-semibold text-gray-900 dark:text-gray-100 min-w-[20px] text-center ${
                              isQtyChanged ? 'cart-qty-pop' : ''
                            }`}
                          >
                            {totalQty}
                          </span>
                          <button
                            onClick={() => {
                              const now = Date.now();
                              if (now - lastClickTimeRef.current < 40) return;
                              lastClickTimeRef.current = now;

                              const targetIdx = lastIndex;
                              const targetItem = cart[targetIdx];
                              if (
                                targetItem &&
                                !canIncrementMenuItem(
                                  targetItem.menuItem.id,
                                  targetItem.menuItem.stockQuantity,
                                  getName(targetItem.menuItem)
                                )
                              ) {
                                return;
                              }
                              incrementQuantity(targetIdx, 1);
                            }}
                            aria-label={t('cart.increaseQty', 'Increase quantity')}
                            className="px-1.5 py-1 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-r-md transition-all active:scale-90"
                          >
                            <Plus size={11} />
                          </button>
                        </div>

                        <span className="text-[10px] text-gray-400">
                          @ {formatCurrency(item.unitPrice)}
                        </span>
                        {isMerged && (
                          <span className="text-[9px] text-gray-400 italic">
                            {t('cart.kotCount', { count: group.indices.length })}
                          </span>
                        )}

                        <div className="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          {currentOrderId && onTransferOrder && (
                            <Tooltip text={t('cart.transferItem', 'Transfer item')} position="top" delay={false}>
                              <button
                                type="button"
                                onClick={() => {
                                  const targetItemId = group.indices.map((i) => cart[i]?.orderItemId).find(Boolean);
                                  onTransferOrder(targetItemId);
                                }}
                                aria-label={t('cart.transferItem', 'Transfer item')}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                              >
                                <ArrowRightLeft size={12} />
                              </button>
                            </Tooltip>
                          )}
                          <Tooltip text={item.notes ? t('cart.editNote', 'Edit cooking note') : t('cart.addNote', 'Add cooking note')} position="top" delay={false}>
                            <button
                              type="button"
                              onClick={() => handleOpenNotes(group.indices, getName(item.menuItem), item.variation?.name, item.notes)}
                              aria-label={item.notes ? t('cart.editNote', 'Edit cooking note') : t('cart.addNote', 'Add cooking note')}
                              className={`p-1.5 rounded-lg transition-colors ${
                                item.notes
                                  ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                                  : 'text-gray-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                              }`}
                            >
                              <StickyNote size={13} />
                            </button>
                          </Tooltip>
                          <Tooltip text={t('cart.removeItem')} position="top" delay={false}>
                            <button
                              onClick={async () => {
                                const hasSyncedItem = currentOrderId && group.indices.some((idx) => idx < syncedItemCount && cart[idx]?.orderItemId);
                                if (hasSyncedItem) {
                                  setPendingVoid({
                                    indices: group.indices,
                                    name: getName(item.menuItem),
                                    quantity: group.totalQuantity,
                                    amount: group.totalAmount,
                                  });
                                } else {
                                  for (const idx of [...group.indices].sort((a, b) => b - a)) {
                                    await handleRemove(idx);
                                  }
                                }
                              }}
                              aria-label={t('cart.removeItem')}
                              className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                            >
                              <X size={13} />
                            </button>
                          </Tooltip>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {comboSuggestions.length > 0 && (
        <div className="px-3 py-1 border-t border-gray-100 bg-amber-50 flex-shrink-0">
          {comboSuggestions.map((combo) => (
            <div key={combo.id} className="flex items-center gap-1.5 py-1">
              <Sparkles size={11} className="text-amber-500 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-medium text-amber-800 truncate">
                  {combo.name}
                  {combo.price ? ` — ${formatCurrency(combo.price)}` : ''}
                </p>
              </div>
              <button
                onClick={() => setDismissedCombos((prev) => new Set([...prev, combo.id]))}
                className="p-0.5 text-amber-400 hover:text-amber-600 flex-shrink-0"
              >
                <X size={10} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Totals section */}
      <div className="border-t border-gray-200 dark:border-slate-800 bg-gray-50/60 dark:bg-slate-900/60 flex-shrink-0">
        <div className="px-3.5 py-2 space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-gray-600 dark:text-slate-400">{t('cart.subtotal')}</span>
            <span className="text-gray-900 dark:text-white font-mono font-medium">{formatCurrency(subtotal)}</span>
          </div>

          <button
            onClick={onOpenDiscount}
            className="flex justify-between items-center text-xs w-full hover:bg-gray-100 dark:hover:bg-slate-800 -mx-1 px-1.5 py-1.5 rounded-lg transition-colors"
          >
            <span className="text-gray-600 dark:text-slate-400 flex items-center gap-1 flex-wrap">
              <Tag size={11} className="text-amber-500" />
              <span>{t('cart.discount')}</span>
              {discount?.reason?.startsWith('Auto:') ? (
                <span className="text-[9px] font-semibold bg-green-100 dark:bg-emerald-950/80 text-green-700 dark:text-emerald-300 px-1.5 py-0 rounded-full">
                  🎉 {discount.reason.replace('Auto: ', '')}
                </span>
              ) : discount ? (
                <span className="text-[10px] text-green-600 dark:text-emerald-400">
                  ({discount.type === 'percent' ? `${discount.value}%` : t('cart.flat')})
                </span>
              ) : null}
            </span>
            <span className={discountAmount > 0 ? 'text-green-600 dark:text-emerald-400 font-mono font-medium' : 'text-gray-400 dark:text-slate-500 font-mono'}>
              {discountAmount > 0 ? `- ${formatCurrency(discountAmount)}` : formatCurrency(0)}
            </span>
          </button>

          {taxBreakdown.filter((tax) => tax.total > 0).map((tax) => (
            <div key={tax.rate} className="flex justify-between text-[10px] text-gray-500 dark:text-slate-400">
              <span>
                {showIndiaGstSplit ? (
                  <>
                    {taxTerms.scheme} {tax.rate}% ({taxTerms.componentA} {formatCurrency(tax.cgst)} +{' '}
                    {taxTerms.componentB} {formatCurrency(tax.sgst)})
                  </>
                ) : (
                  t('cart.taxSlabSimple', { scheme: taxTerms.scheme, rate: tax.rate })
                )}
              </span>
              <span className="font-mono">{formatCurrency(tax.total)}</span>
            </div>
          ))}

          {roundOff !== 0 && (
            <div className="flex justify-between text-[10px] text-gray-500 dark:text-slate-400">
              <span>{t('cart.roundOff')}</span>
              <span className="font-mono">{roundOff > 0 ? '+' : ''}{formatCurrency(roundOff)}</span>
            </div>
          )}

          <div className="flex justify-between items-center pt-1.5 border-t border-gray-200 dark:border-slate-800">
            <span className="text-xs font-bold text-gray-900 dark:text-white">{t('cart.grandTotal')}</span>
            <span
              key={isGrandTotalChanged ? `${orderScopeKey}-gt-${grandTotal}` : undefined}
              className={`text-base font-mono font-bold text-gray-900 dark:text-white tracking-tight ${
                isGrandTotalChanged ? 'cart-total-pulse' : ''
              }`}
            >
              {formatCurrency(grandTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div data-tour="cart-actions" className="px-3.5 py-2.5 border-t border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-shrink-0">
        <div className="grid grid-cols-3 gap-1.5 mb-2">
          {orderStatus === 'hold' ? (
            <Button
              variant="warning"
              size="sm"
              icon={<Play size={12} className="fill-current" />}
              onClick={onUnholdOrder}
              fullWidth
            >
              {t('cart.unhold', 'Unhold')}
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              icon={<Pause size={13} />}
              onClick={onHoldOrder}
              fullWidth
            >
              {t('cart.hold')}
            </Button>
          )}
          <Button
            variant="warning"
            size="sm"
            icon={<Send size={13} />}
            onClick={onKot}
            fullWidth
            className="min-h-[36px] font-semibold"
          >
            {t('cart.kot')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<Printer size={13} />}
            onClick={onPrintKot}
            fullWidth
            className="min-h-[36px]"
          >
            {t('cart.printKot')}
          </Button>
        </div>
        <div className="grid grid-cols-[1fr,auto] gap-2">
          <Button
            variant="success"
            size="md"
            icon={<CreditCard size={16} />}
            onClick={onPay}
            fullWidth
            className="py-2.5 font-bold shadow-xs text-sm"
          >
            {t('cart.pay')} {formatCurrency(grandTotal)}
          </Button>
          <Button
            variant="danger"
            size="md"
            icon={<Trash2 size={15} />}
            onClick={onCancelOrder}
            className="px-3.5 py-2.5"
          >
            <span className="sr-only sm:not-sr-only">{t('cart.cancel')}</span>
          </Button>
        </div>
      </div>

      {/* Cooking Instructions & Preparation Notes Modal */}
      {editingItemNote && (
        <Modal
          isOpen={true}
          onClose={() => setEditingItemNote(null)}
          title={t('cart.cookingInstructions', 'Cooking Instructions & Notes')}
          size="md"
          footer={
            <div className="flex items-center justify-between w-full">
              <button
                type="button"
                onClick={() => setNoteText('')}
                className="text-xs text-gray-500 hover:text-red-600 transition-colors font-medium"
              >
                {t('common.clear', 'Clear Note')}
              </button>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEditingItemNote(null)}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button variant="primary" size="sm" onClick={handleSaveNotes}>
                  {t('common.save', 'Save Instructions')}
                </Button>
              </div>
            </div>
          }
        >
          <div className="space-y-3.5">
            {/* Target Item Header */}
            <div className="bg-amber-50/80 border border-amber-200 rounded-lg p-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 flex-shrink-0">
                <StickyNote size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-gray-900 truncate">
                  {editingItemNote.itemName}
                </p>
                {editingItemNote.variationName && (
                  <p className="text-[10px] text-gray-500">{editingItemNote.variationName}</p>
                )}
              </div>
            </div>

            {/* Quick Presets Section */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                {t('cart.quickPresets', 'Quick Presets (Click to Add / Remove)')}:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_COOKING_INSTRUCTIONS.map((preset) => {
                  const active = isPresetActive(preset.text);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => togglePreset(preset.text)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all select-none border flex items-center gap-1 ${
                        active
                          ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 hover:border-gray-300'
                      }`}
                    >
                      {active && <Check size={11} />}
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Instruction Input */}
            <div>
              <label className="text-xs font-semibold text-gray-700 block mb-1">
                {t('cart.customInstructions', 'Custom Preparation Note')}:
              </label>
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={t('cart.notePlaceholder', 'e.g., Less spicy, no onion/garlic, extra crispy...')}
                rows={3}
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-amber-400 resize-none"
                autoFocus
              />
              <p className="text-[10px] text-gray-400 mt-1">
                {t('cart.kotNoteHint', 'These notes will be printed on the KOT and displayed on the Kitchen Display System (KDS).')}
              </p>
            </div>
          </div>
        </Modal>
      )}

      {/* Void Reason Picker Modal */}
      <VoidReasonModal
        isOpen={!!pendingVoid}
        onClose={() => setPendingVoid(null)}
        onConfirm={handleConfirmVoid}
        itemInfo={
          pendingVoid
            ? {
                name: pendingVoid.name,
                quantity: pendingVoid.quantity,
                amount: pendingVoid.amount,
              }
            : undefined
        }
      />

      {/* Parcel Name Tagging Modal */}
      {showParcelModal && (
        <ParcelNameModal
          isOpen={showParcelModal}
          onClose={() => setShowParcelModal(false)}
          currentName={parcelName}
          onConfirm={handleConfirmParcelName}
        />
      )}
    </div>
  );
};

export default React.memo(CartPanel);
