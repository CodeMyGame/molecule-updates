import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, Plus, Minus, Trash2, ShoppingCart, Check, Loader2, RefreshCw, Search, X, Printer, StickyNote } from 'lucide-react';
import {
  PRESET_COOKING_INSTRUCTIONS,
  toggleCookingInstructionPreset,
  isCookingInstructionPresetActive,
} from '../../shared/cooking-instructions';
import {
  waiterApi,
  type MenuCategory,
  type MenuItem,
  type Variation,
  type AddonGroup,
  type Table,
} from '../lib/waiterApi';
import { OrderType } from '../../shared/enums';
import { formatCurrency, compareTableNames } from '../lib/formatters';
import { hasLimitedStock, isItemLowStock, isItemOutOfStock } from '../lib/menuStock';

interface CartLine {
  uid: string; // unique per cart line so duplicates with diff variations/addons coexist
  menuItemId: number;
  name: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  variationId?: number;
  variationName?: string;
  addonIds: number[];
  addonNames: string[];
  notes?: string;
}

const TakeOrder: React.FC = () => {
  const { t } = useTranslation();
  // Setup phase
  const [phase, setPhase] = useState<'setup' | 'menu'>('setup');
  const [tables, setTables] = useState<Table[]>([]);
  const [tableId, setTableId] = useState<number | null>(null);

  // If picked table already has an active order, we add items to it instead of creating a new one.
  const [existingOrderId, setExistingOrderId] = useState<number | null>(null);
  const [existingOrderItems, setExistingOrderItems] = useState<any[]>([]);

  // Pseudo-category keys for Favorites + Top Selling tabs at the start of the bar.
  const FAV = 'favorites' as const;
  const TOP = 'top' as const;

  // Menu data
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [topSellingIds, setTopSellingIds] = useState<number[]>([]);
  const [activeCategoryId, setActiveCategoryId] = useState<number | string | null>(null);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [debouncedMenuSearch, setDebouncedMenuSearch] = useState('');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const variationsCacheRef = useRef<Map<number, Variation[]>>(new Map());
  const addonsCacheRef = useRef<Map<number, AddonGroup[]>>(new Map());
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    if (!menuSearch) {
      setDebouncedMenuSearch('');
      return;
    }
    const timer = window.setTimeout(() => setDebouncedMenuSearch(menuSearch), 120);
    return () => window.clearTimeout(timer);
  }, [menuSearch]);
  const [showExistingItems, setShowExistingItems] = useState(false);
  const [pendingTableSwitch, setPendingTableSwitch] = useState<Table | null>(null);
  const [pickerError, setPickerError] = useState('');
  const [editingNoteLine, setEditingNoteLine] = useState<CartLine | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Item picker (variations + addons)
  const [pickerItem, setPickerItem] = useState<MenuItem | null>(null);
  const [pickerVariations, setPickerVariations] = useState<Variation[]>([]);
  const [pickerAddons, setPickerAddons] = useState<AddonGroup[]>([]);
  const [pickerVariationId, setPickerVariationId] = useState<number | null>(null);
  const [pickerSelectedAddonIds, setPickerSelectedAddonIds] = useState<Set<number>>(new Set());
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerNotes, setPickerNotes] = useState('');

  const [cart, setCart] = useState<CartLine[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [submitMode, setSubmitMode] = useState<'send' | 'print' | null>(null);
  const [reprintingKot, setReprintingKot] = useState(false);
  const [refreshingMenu, setRefreshingMenu] = useState(false);
  const submitting = submitMode !== null;

  const loadWaiterMenu = useCallback(async (showSpinner: boolean) => {
    if (showSpinner) setLoadingMenu(true);
    try {
      const [cats, allItems, favs, top] = await Promise.all([
        waiterApi.getCategories(),
        waiterApi.getItems(),
        waiterApi.getFavorites().catch(() => []),
        waiterApi.getTopSelling(10).catch(() => []),
      ]);
      setCategories(cats);
      setItems(allItems);
      setFavoriteIds(favs);
      setTopSellingIds(top);
      setActiveCategoryId((current) => {
        if (current !== null) return current;
        if (favs.length > 0) return FAV;
        if (cats.length > 0) return cats[0].id;
        return null;
      });
    } catch (err: any) {
      if (showSpinner) toast.error(err?.message ?? t('waiter.failedToLoadMenu'));
    } finally {
      if (showSpinner) setLoadingMenu(false);
    }
  }, [t]);

  // Load menu when entering menu phase + poll every 10s so changes from the
  // billing PC (new items, availability toggles) reflect on the tablet.
  useEffect(() => {
    if (phase !== 'menu') return;
    void loadWaiterMenu(true);
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void loadWaiterMenu(false);
    }, 10000);
    return () => { clearInterval(interval); };
  }, [phase, loadWaiterMenu]);

  const handleRefreshWaiterMenu = async () => {
    if (refreshingMenu) return;
    setRefreshingMenu(true);
    variationsCacheRef.current.clear();
    addonsCacheRef.current.clear();
    try {
      await loadWaiterMenu(false);
    } finally {
      setRefreshingMenu(false);
    }
  };

  // Load tables on mount + poll every 3s while on table setup screen (pause on menu/hidden).
  const [tablesError, setTablesError] = useState<string | null>(null);
  useEffect(() => {
    let firstFetch = true;
    const refresh = () =>
      waiterApi.getTables().then(
        (rows) => {
          setTables((rows || []).sort(compareTableNames));
          setTablesError(null);
        },
        (err) => {
          const msg = err?.message ?? t('waiter.failedToLoadTables');
          if (firstFetch) {
            setTablesError(msg);
            toast.error(msg);
          }
        },
      ).finally(() => { firstFetch = false; });
    refresh();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (phaseRef.current !== 'setup') return;
      refresh();
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const itemsById = useMemo(() => {
    const m = new Map<number, MenuItem>();
    for (const it of items) m.set(it.id, it);
    return m;
  }, [items]);

  const filteredItems = useMemo(() => {
    let base: MenuItem[];
    if (debouncedMenuSearch.trim()) {
      const q = debouncedMenuSearch.trim().toLowerCase();
      base = items.filter(
        (i) => i.name.toLowerCase().includes(q) || (i.shortCode ?? '').toLowerCase().includes(q)
      );
    } else if (activeCategoryId === FAV) {
      base = favoriteIds.map((id) => itemsById.get(id)).filter(Boolean) as MenuItem[];
    } else if (activeCategoryId === TOP) {
      base = topSellingIds.map((id) => itemsById.get(id)).filter(Boolean) as MenuItem[];
    } else if (typeof activeCategoryId === 'number') {
      base = items.filter((i) => i.categoryId === activeCategoryId);
    } else {
      base = items;
    }
    if (dietFilter === 'veg') return base.filter((i) => i.isVeg ?? i.isVegetarian);
    if (dietFilter === 'nonveg') return base.filter((i) => !(i.isVeg ?? i.isVegetarian));
    return base;
  }, [items, itemsById, activeCategoryId, favoriteIds, topSellingIds, debouncedMenuSearch, dietFilter]);

  const cartQtyByItemId = useMemo(() => {
    const map = new Map<number, number>();
    for (const l of cart) {
      map.set(l.menuItemId, (map.get(l.menuItemId) ?? 0) + l.quantity);
    }
    return map;
  }, [cart]);

  const cartTotal = useMemo(
    () => cart.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0),
    [cart],
  );
  const cartCount = cart.reduce((sum, l) => sum + l.quantity, 0);

  const openPicker = async (item: MenuItem) => {
    const cachedVars = variationsCacheRef.current.get(item.id);
    const cachedAddons = addonsCacheRef.current.get(item.id);
    if (cachedVars && cachedAddons) {
      if (cachedVars.length === 0 && cachedAddons.length === 0) {
        addToCart(item, null, [], '');
        return;
      }
      setPickerItem(item);
      setPickerVariationId(null);
      setPickerSelectedAddonIds(new Set());
      setPickerNotes('');
      setPickerVariations(cachedVars);
      setPickerAddons(cachedAddons);
      const def = cachedVars.find((v) => v.isDefault) ?? cachedVars[0];
      if (def) setPickerVariationId(def.id);
      return;
    }

    setPickerItem(item);
    setPickerVariationId(null);
    setPickerSelectedAddonIds(new Set());
    setPickerNotes('');
    setPickerLoading(true);
    try {
      const [vars, addonGroups] = await Promise.all([
        waiterApi.getVariations(item.id),
        waiterApi.getAddonGroups(item.id),
      ]);
      variationsCacheRef.current.set(item.id, vars);
      addonsCacheRef.current.set(item.id, addonGroups);
      setPickerVariations(vars);
      setPickerAddons(addonGroups);
      const def = vars.find((v) => v.isDefault) ?? vars[0];
      if (def) setPickerVariationId(def.id);

      // Fast path: no variations and no addons → add directly with quantity 1
      if (vars.length === 0 && addonGroups.length === 0) {
        addToCart(item, null, [], '');
        setPickerItem(null);
      }
    } catch (err: any) {
      toast.error(err?.message ?? t('waiter.failedToLoadOptions'));
      setPickerItem(null);
    } finally {
      setPickerLoading(false);
    }
  };

  const addToCart = (
    item: MenuItem,
    variation: Variation | null,
    addonIds: number[],
    notes: string,
  ) => {
    if (hasLimitedStock(item)) {
      const currentInCart = cart
        .filter((l) => l.menuItemId === item.id)
        .reduce((sum, l) => sum + l.quantity, 0);
      const stockLeft = Number(item.stockQuantity ?? 0);
      if (currentInCart >= stockLeft) {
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

    const allAddons = pickerAddons.flatMap((g) => g.addons);
    const chosenAddons = allAddons.filter((a) => addonIds.includes(a.id));
    const addonNames = chosenAddons.map((a) => a.name);
    const addonExtra = chosenAddons.reduce((sum, a) => {
      if (variation && a.variationPrices && a.variationPrices[variation.name] !== undefined) {
        return sum + (a.variationPrices[variation.name] ?? 0);
      }
      return sum + a.price;
    }, 0);

    const unitPrice = item.basePrice + (variation?.priceDelta ?? 0) + addonExtra;
    const sortedAddonIds = [...addonIds].sort((a, b) => a - b);
    const noteKey = (notes || '').trim();

    setCart((prev) => {
      // Stack identical lines (same item + variation + addons + notes) instead
      // of creating a new line each time the waiter taps the same item.
      const existingIdx = prev.findIndex((l) => {
        if (l.menuItemId !== item.id) return false;
        if ((l.variationId ?? null) !== (variation?.id ?? null)) return false;
        if ((l.notes ?? '').trim() !== noteKey) return false;
        const sortedLineAddons = [...l.addonIds].sort((a, b) => a - b);
        if (sortedLineAddons.length !== sortedAddonIds.length) return false;
        for (let i = 0; i < sortedLineAddons.length; i++) {
          if (sortedLineAddons[i] !== sortedAddonIds[i]) return false;
        }
        return true;
      });

      if (existingIdx !== -1) {
        const next = [...prev];
        next[existingIdx] = { ...next[existingIdx], quantity: next[existingIdx].quantity + 1 };
        return next;
      }

      const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const line: CartLine = {
        uid,
        menuItemId: item.id,
        name: variation ? `${item.name} (${variation.name})` : item.name,
        quantity: 1,
        unitPrice,
        taxRate: item.taxRate,
        variationId: variation?.id,
        variationName: variation?.name,
        addonIds,
        addonNames,
        notes: notes || undefined,
      };
      return [...prev, line];
    });

    toast.success(t('waiter.addedToast', { name: item.name }), { duration: 1500 });
  };

  const confirmPicker = () => {
    if (!pickerItem) return;
    const variation = pickerVariations.find((v) => v.id === pickerVariationId) ?? null;

    // Validate required addon groups with inline error inside picker modal
    for (const group of pickerAddons) {
      const selectedInGroup = group.addons.filter((a) => pickerSelectedAddonIds.has(a.id)).length;
      if (group.isRequired && selectedInGroup < group.minSelect) {
        setPickerError(t('waiter.atLeastFromGroup', { count: group.minSelect, name: group.name }));
        return;
      }
      if (selectedInGroup > group.maxSelect) {
        setPickerError(t('waiter.atMostFromGroup', { count: group.maxSelect, name: group.name }));
        return;
      }
    }

    setPickerError('');
    addToCart(pickerItem, variation, [...pickerSelectedAddonIds], pickerNotes);
    setPickerItem(null);
  };

  const applyTableSelection = async (tbl: Table) => {
    setTableId(tbl.id);
    setExistingOrderId(null);
    setExistingOrderItems([]);
    setShowExistingItems(false);
    if (tbl.status === 'occupied') {
      try {
        const order = await waiterApi.getOrderByTable(tbl.id);
        if (order) {
          setExistingOrderId(order.id);
          setExistingOrderItems(order.items ?? []);
        }
      } catch { /* ignore */ }
    }
  };

  const updateLineQty = (uid: string, delta: number) => {
    if (delta > 0) {
      const target = cart.find((l) => l.uid === uid);
      if (target) {
        const menuItem = itemsById.get(target.menuItemId);
        if (menuItem && hasLimitedStock(menuItem)) {
          const currentInCart = cart
            .filter((l) => l.menuItemId === target.menuItemId)
            .reduce((sum, l) => sum + l.quantity, 0);
          const stockLeft = Number(menuItem.stockQuantity ?? 0);
          if (currentInCart >= stockLeft) {
            toast.error(
              t('menu.stockLimitReached', {
                name: menuItem.name,
                count: stockLeft,
                defaultValue: 'Only {{count}} left in stock for {{name}}',
              })
            );
            return;
          }
        }
      }
    }
    setCart((prev) =>
      prev.flatMap((l) => {
        if (l.uid !== uid) return [l];
        const next = l.quantity + delta;
        if (next <= 0) return [];
        return [{ ...l, quantity: next }];
      }),
    );
  };

  const removeLine = (uid: string) => {
    setCart((prev) => prev.filter((l) => l.uid !== uid));
  };

  const handleReprintKot = async () => {
    if (!existingOrderId || reprintingKot) return;
    setReprintingKot(true);
    try {
      await waiterApi.printLatestKot(existingOrderId);
      toast.success(t('waiter.kotReprinted', 'KOT reprinted!'), { duration: 2500, icon: '🖨️' });
    } catch (err: any) {
      toast.error(err?.message ?? t('waiter.failedToPrintKot', 'Could not print KOT'));
    } finally {
      setReprintingKot(false);
    }
  };

  const submitOrder = async (shouldPrint: boolean) => {
    if (cart.length === 0) {
      toast.error(t('waiter.cartEmpty'));
      return;
    }
    if (!tableId) {
      toast.error(t('waiter.pickTableFirst'));
      return;
    }
    setSubmitMode(shouldPrint ? 'print' : 'send');
    try {
      const orderTypeEnum = OrderType.DINE_IN;

      const apiItems = cart.map((l) => ({
        menuItemId: l.menuItemId,
        variationId: l.variationId,
        name: l.name,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        taxRate: l.taxRate,
        notes: l.notes,
        addonIds: l.addonIds.length > 0 ? l.addonIds : undefined,
      }));

      let result: any;
      if (existingOrderId) {
        // Append to the open order so we don't replace what the cashier/other waiters
        // already added. Server creates a KOT for just the new items.
        result = await waiterApi.addItemsToOrder(existingOrderId, apiItems, shouldPrint);
      } else {
        result = await waiterApi.createOrder({
          orderType: orderTypeEnum,
          tableId,
          staffId: 1, // tablet has no logged-in user; use a default staff id
          items: apiItems,
          printKot: shouldPrint,
        });
      }

      if (shouldPrint && result?.printError) {
        toast(
          t('waiter.orderSentPrinterWarn', {
            error: result.printError,
            defaultValue: 'KOT sent, but print failed: {{error}}',
          }),
          { duration: 5000, icon: '⚠️' },
        );
      } else if (shouldPrint && result?.printed) {
        toast.success(
          existingOrderId
            ? t('waiter.itemsAddedAndPrinted', 'Items added & KOT printed!')
            : t('waiter.orderSentAndPrinted', 'Order sent & KOT printed!'),
          { duration: 3000, icon: '🖨️' },
        );
      } else {
        toast.success(
          existingOrderId ? t('waiter.itemsAdded') : t('waiter.orderSent'),
          { duration: 3000, icon: '✅' },
        );
      }

      // Reset for the next order
      setCart([]);
      setShowCart(false);
      setPhase('setup');
      setTableId(null);
      setExistingOrderId(null);
      setExistingOrderItems([]);
    } catch (err: any) {
      toast.error(err?.message ?? t('waiter.failedToSendOrder'));
    } finally {
      setSubmitMode(null);
    }
  };

  // ─── Setup phase ─────────────────────────────────────────────────────────
  if (phase === 'setup') {
    const groupedTables = new Map<string, Table[]>();
    for (const tbl of tables) {
      const key = tbl.floorName ?? t('waiter.allFloors');
      if (!groupedTables.has(key)) groupedTables.set(key, []);
      groupedTables.get(key)!.push(tbl);
    }

    return (
      <div className="min-h-screen bg-gray-50 p-4">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">{t('waiter.takeOrder')}</h1>
          <p className="text-sm text-gray-500 mb-6">{t('waiter.pickTableHint')}</p>

          <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4">
              <p className="text-sm font-medium text-gray-700 mb-2">{t('waiter.table')}</p>
              {tablesError ? (
                <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="font-medium">{t('waiter.couldntLoadTables')}</p>
                  <p className="text-xs mt-1">{tablesError}</p>
                  <p className="text-xs mt-2 text-red-600">{t('waiter.checkSettingsHint')}</p>
                </div>
              ) : tables.length === 0 ? (
                <p className="text-sm text-gray-400">{t('waiter.noTablesConfigured')}</p>
              ) : (
                Array.from(groupedTables.entries()).map(([floor, tbls]) => (
                  <div key={floor} className="mb-3 last:mb-0">
                    <p className="text-xs uppercase text-gray-400 font-medium mb-1">{floor}</p>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                      {tbls.map((tbl) => {
                        const isOccupied = tbl.status === 'occupied';
                        const isDirty = tbl.status === 'dirty';
                        const isReserved = tbl.status === 'reserved';
                        const isSelected = tableId === tbl.id;
                        const isLocked = !!tbl.lockedToOther;
                        const isMine = !!tbl.ownedByMe;
                        return (
                          <button
                            key={tbl.id}
                            disabled={isLocked}
                            onClick={async () => {
                              if (isLocked) {
                                toast.error(t('waiter.tableLockedByOtherWaiter'));
                                return;
                              }
                              if (cart.length > 0 && tableId !== null && tableId !== tbl.id) {
                                setPendingTableSwitch(tbl);
                                return;
                              }
                              await applyTableSelection(tbl);
                            }}
                            className={`px-2 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium flex flex-col items-center justify-center ${
                              isLocked
                                ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                                : isSelected
                                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                  : isMine
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-400 ring-1 ring-emerald-300'
                                    : isOccupied
                                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                                      : isDirty
                                        ? 'bg-slate-100 text-slate-600 border-slate-300'
                                        : isReserved
                                          ? 'bg-purple-50 text-purple-800 border-purple-300'
                                          : 'bg-white text-gray-700 border-gray-300'
                            }`}
                            title={
                              isLocked
                                ? t('waiter.lockedByOtherWaiter')
                                : isMine
                                  ? t('waiter.yourTableTooltip')
                                  : undefined
                            }
                          >
                            <span>{isLocked ? `🔒 ${tbl.name}` : isMine ? `★ ${tbl.name}` : tbl.name}</span>
                            <span className="text-[10px] opacity-75">
                              {isLocked ? 'Busy' : isOccupied ? 'Running' : isDirty ? 'Dirty' : isReserved ? 'Reserved' : 'Free'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

          <div className="sticky bottom-0 pt-2 pb-1 bg-gray-50">
            <button
              onClick={async () => {
                if (!tableId) {
                  toast.error(t('waiter.pickTableFirst'));
                  return;
                }
                try {
                  await waiterApi.claimTable(tableId);
                } catch (err: any) {
                  toast.error(err?.message ?? t('waiter.couldNotClaim'));
                  waiterApi.getTables().then(setTables).catch(() => {});
                  setTableId(null);
                  return;
                }
                setPhase('menu');
              }}
              className="w-full min-h-[48px] bg-blue-600 text-white font-semibold py-3 rounded-xl shadow-md hover:bg-blue-700 active:bg-blue-800"
            >
              {t('waiter.continue')}
            </button>
          </div>
        </div>
        {pendingTableSwitch && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-xs w-full p-4 space-y-3 shadow-xl">
              <p className="font-semibold text-sm text-gray-900">
                {t('waiter.switchTableTitle', 'Switch table & clear cart?')}
              </p>
              <p className="text-xs text-gray-600">
                {t('waiter.switchTableDesc', {
                  count: cart.length,
                  table: pendingTableSwitch.name,
                  defaultValue: 'You have {{count}} unsent item(s). Clear cart and switch to {{table}}?',
                })}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPendingTableSwitch(null)}
                  className="flex-1 min-h-[40px] px-3 py-2 border border-gray-300 rounded-lg text-xs font-semibold text-gray-700"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  onClick={async () => {
                    const target = pendingTableSwitch;
                    setPendingTableSwitch(null);
                    setCart([]);
                    await applyTableSelection(target);
                  }}
                  className="flex-1 min-h-[40px] px-3 py-2 bg-red-600 text-white rounded-lg text-xs font-semibold"
                >
                  {t('waiter.clearAndSwitch', 'Clear & Switch')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ─── Menu phase ─────────────────────────────────────────────────────────
  const tableLabel = tables.find((tbl) => tbl.id === tableId)?.name ?? '—';

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="flex-shrink-0 bg-white border-b border-gray-200 px-3 py-2 flex items-center justify-between">
        <button onClick={() => setPhase('setup')} className="min-h-[40px] px-2 -ml-1 flex items-center gap-1 text-sm text-gray-600 rounded-lg active:bg-gray-100">
          <ChevronLeft size={18} />
          {t('waiter.back')}
        </button>
        <div className="text-sm font-semibold text-gray-900">{tableLabel}</div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefreshWaiterMenu()}
            disabled={refreshingMenu}
            title={t('menu.refreshMenuItems', 'Refresh menu items')}
            aria-label={t('menu.refreshMenuItems', 'Refresh menu items')}
            className="flex items-center justify-center w-10 h-10 rounded-lg border border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100 disabled:opacity-50"
          >
            <RefreshCw size={16} className={refreshingMenu ? 'animate-spin text-blue-600' : ''} />
          </button>
          <button
            onClick={() => setShowCart(true)}
            className="relative flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium"
          >
            <ShoppingCart size={16} />
            <span>{cartCount}</span>
            {cartCount > 0 && (
              <span className="ml-1 text-[11px] opacity-90">{formatCurrency(cartTotal)}</span>
            )}
          </button>
        </div>
      </header>

      {/* Append-mode banner with expandable active order preview */}
      {existingOrderId && (
        <div className="flex-shrink-0 bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-800">
          <div className="flex items-center justify-between gap-2">
            <span>
              {t('waiter.addingToOrder', { orderNumber: String(existingOrderId).padStart(3, '0') })}
              {existingOrderItems.length > 0 && ` · ${t('waiter.alreadyOnTable', { count: existingOrderItems.length })}`}
            </span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleReprintKot}
                disabled={reprintingKot}
                className="flex items-center gap-1 px-2 py-1 rounded-md bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 font-semibold text-[11px] disabled:opacity-50"
              >
                {reprintingKot ? <Loader2 size={12} className="animate-spin" /> : <Printer size={12} />}
                {t('waiter.reprintKot', 'Reprint KOT')}
              </button>
              {existingOrderItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowExistingItems((v) => !v)}
                  className="font-semibold underline text-amber-900 shrink-0"
                >
                  {showExistingItems ? t('common.hide', 'Hide') : t('waiter.viewExisting', 'View Items')}
                </button>
              )}
            </div>
          </div>
          {showExistingItems && existingOrderItems.length > 0 && (
            <div className="mt-1.5 pt-1.5 border-t border-amber-200/70 space-y-0.5 max-h-28 overflow-y-auto">
              {existingOrderItems.map((it: any, idx: number) => (
                <div key={it.id ?? idx} className="flex justify-between text-[11px]">
                  <span>{it.quantity}× {it.name}</span>
                  <span className="font-mono">{formatCurrency((it.unitPrice ?? 0) * (it.quantity ?? 1))}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search + Veg/Non-Veg filter bar */}
      <div className="flex-shrink-0 bg-white border-b border-gray-200 px-3 py-2 flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={menuSearch}
            onChange={(e) => setMenuSearch(e.target.value)}
            placeholder={t('menu.searchPlaceholder', 'Search menu...')}
            className="w-full pl-8 pr-7 py-1.5 min-h-[38px] bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-400"
          />
          {menuSearch && (
            <button
              type="button"
              onClick={() => setMenuSearch('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {(['all', 'veg', 'nonveg'] as const).map((df) => (
            <button
              key={df}
              type="button"
              onClick={() => setDietFilter(df)}
              className={`min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                dietFilter === df
                  ? df === 'veg'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : df === 'nonveg'
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-blue-600 text-white border-blue-600'
                  : 'bg-gray-50 text-gray-700 border-gray-200'
              }`}
            >
              {df === 'all' ? 'All' : df === 'veg' ? 'Veg' : 'Non-Veg'}
            </button>
          ))}
        </div>
      </div>

      {/* Category bar */}
      <div className="flex-shrink-0 bg-white border-b border-gray-200 overflow-x-auto no-scrollbar">
        <div className="flex gap-2 p-2 min-w-max">
          {favoriteIds.length > 0 && (
            <button
              onClick={() => setActiveCategoryId(FAV)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap ${
                activeCategoryId === FAV ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'
              }`}
            >
              ⭐ {t('waiter.favorites')}
            </button>
          )}
          {topSellingIds.length > 0 && (
            <button
              onClick={() => setActiveCategoryId(TOP)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap ${
                activeCategoryId === TOP ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'
              }`}
            >
              🔥 {t('waiter.top10')}
            </button>
          )}
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategoryId(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap ${
                activeCategoryId === cat.id ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Items grid */}
      <main className="flex-1 overflow-y-auto p-3">
        {loadingMenu ? (
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="bg-white border border-gray-200 rounded-lg p-3 flex flex-col justify-between min-h-[76px]"
              >
                <div>
                  <div className="shimmer h-3.5 w-[75%]" />
                  <div className="shimmer h-3.5 w-[45%] mt-1" />
                </div>
                <div className="shimmer h-4 w-12 mt-2" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredItems.map((item) => {
              const outOfStock = isItemOutOfStock(item);
              const limitedStock = hasLimitedStock(item);
              const lowStock = isItemLowStock(item);
              const inCartQty = cartQtyByItemId.get(item.id) ?? 0;
              const isVegItem = item.isVeg ?? item.isVegetarian ?? true;
              return (
              <button
                key={item.id}
                onClick={() => !outOfStock && openPicker(item)}
                disabled={outOfStock}
                className={`relative text-left bg-white border rounded-xl p-3 active:bg-blue-50 min-h-[76px] ${
                  inCartQty > 0 ? 'border-blue-400 ring-1 ring-blue-200' : 'border-gray-200'
                } ${lowStock ? 'border-amber-400' : ''} ${outOfStock && !lowStock ? 'opacity-50' : ''}`}
              >
                {inCartQty > 0 && (
                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                    ×{inCartQty}
                  </span>
                )}
                <div className="flex items-start gap-1.5 pr-6">
                  <span
                    className={`mt-1 w-3.5 h-3.5 border rounded-[2px] flex items-center justify-center shrink-0 ${
                      isVegItem ? 'border-emerald-600' : 'border-red-600'
                    }`}
                    title={isVegItem ? 'Veg' : 'Non-Veg'}
                  >
                    {isVegItem ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    ) : (
                      <span className="w-0 h-0 border-l-[3.5px] border-l-transparent border-r-[3.5px] border-r-transparent border-b-[6px] border-b-red-600" />
                    )}
                  </span>
                  <p className="text-sm font-medium text-gray-900 line-clamp-2">{item.name}</p>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1.5">
                  <p className="text-sm text-blue-600 font-semibold">{formatCurrency(item.basePrice)}</p>
                  {limitedStock && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        lowStock
                          ? 'bg-red-600 text-white'
                          : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}
                    >
                      {t('menu.stockLeftShort', { count: item.stockQuantity ?? 0, defaultValue: '{{count}} left' })}
                    </span>
                  )}
                </div>
                {outOfStock && (
                  <span className="text-[10px] text-red-600">{t('waiter.unavailable')}</span>
                )}
              </button>
              );
            })}
            {filteredItems.length === 0 && (
              <p className="col-span-2 text-center text-sm text-gray-400 py-8">{t('waiter.noItemsInCategory')}</p>
            )}
          </div>
        )}
      </main>

      {/* Sticky bottom View Cart bar for thumb-friendly ordering */}
      {cartCount > 0 && !showCart && !pickerItem && (
        <div className="flex-shrink-0 bg-white border-t border-gray-200 p-2.5">
          <button
            type="button"
            onClick={() => setShowCart(true)}
            className="w-full min-h-[46px] px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm flex items-center justify-between shadow-md"
          >
            <span>{t('waiter.viewCartItems', { count: cartCount, defaultValue: 'View Order ({{count}} items)' })}</span>
            <span>{formatCurrency(cartTotal)} →</span>
          </button>
        </div>
      )}

      {/* Item picker modal */}
      {pickerItem && (
        <div className="fixed inset-0 bg-black/50 z-40 flex items-end sm:items-center justify-center p-2 sm:p-4 animate-fade-in">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl max-h-[90vh] flex flex-col animate-slide-up">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <p className="font-semibold text-gray-900">{pickerItem.name}</p>
              <button onClick={() => { setPickerError(''); setPickerItem(null); }} aria-label="Close" className="p-2 -mr-1 text-gray-500 rounded-lg">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {pickerLoading ? (
                <div className="space-y-3 py-2">
                  <div className="shimmer h-3 w-20" />
                  <div className="grid grid-cols-2 gap-2">
                    <div className="shimmer h-9 rounded-lg" />
                    <div className="shimmer h-9 rounded-lg" />
                  </div>
                  <div className="shimmer h-3 w-16 mt-2" />
                  <div className="grid grid-cols-2 gap-2">
                    <div className="shimmer h-9 rounded-lg" />
                    <div className="shimmer h-9 rounded-lg" />
                  </div>
                </div>
              ) : (
                <>
                  {pickerVariations.length > 0 && (
                    <div>
                      <p className="text-xs uppercase text-gray-500 mb-2">{t('waiter.variation')}</p>
                      <div className="grid grid-cols-2 gap-2">
                        {pickerVariations.map((v) => (
                          <button
                            key={v.id}
                            onClick={() => setPickerVariationId(v.id)}
                            className={`px-3 py-2 rounded-lg border text-sm ${
                              pickerVariationId === v.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'
                            }`}
                          >
                            <span>{v.name}</span>
                            <span className="ml-1 text-xs opacity-75">{formatCurrency(pickerItem.basePrice + v.priceDelta)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {pickerAddons.map((group) => (
                    <div key={group.id}>
                      <p className="text-xs uppercase text-gray-500 mb-2">
                        {group.name}
                        <span className="ml-2 text-gray-400 normal-case">
                          {group.isRequired ? `${t('waiter.required')} ` : `${t('waiter.optional')} `}
                          {t('waiter.pickRange', { min: group.minSelect, max: group.maxSelect })}
                        </span>
                      </p>
                      <div className="space-y-1">
                        {group.addons.map((a) => {
                          const selected = pickerSelectedAddonIds.has(a.id);
                          const variation = pickerVariations.find((v) => v.id === pickerVariationId);
                          const price = variation && a.variationPrices && a.variationPrices[variation.name] !== undefined
                            ? a.variationPrices[variation.name]
                            : a.price;
                          return (
                            <button
                              key={a.id}
                              onClick={() => {
                                setPickerSelectedAddonIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(a.id)) next.delete(a.id);
                                  else {
                                    // enforce maxSelect
                                    const inGroup = group.addons.filter((x) => next.has(x.id)).length;
                                    if (inGroup >= group.maxSelect) {
                                      // for single-pick groups, replace
                                      if (group.maxSelect === 1) {
                                        for (const x of group.addons) next.delete(x.id);
                                      } else {
                                        toast.error(t('waiter.maxN', { count: group.maxSelect }));
                                        return prev;
                                      }
                                    }
                                    next.add(a.id);
                                  }
                                  return next;
                                });
                              }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-sm ${
                                selected ? 'bg-blue-50 border-blue-300' : 'bg-white border-gray-200'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                {selected && <Check size={14} className="text-blue-600" />}
                                {a.name}
                              </span>
                              <span className="text-gray-500">+{formatCurrency(price)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  <div>
                    <p className="text-xs uppercase text-gray-500 mb-2">{t('waiter.notes')}</p>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {PRESET_COOKING_INSTRUCTIONS.map((preset) => {
                        const active = isCookingInstructionPresetActive(pickerNotes, preset.text);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              setPickerNotes((prev) => toggleCookingInstructionPreset(prev, preset.text))
                            }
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
                    <input
                      type="text"
                      value={pickerNotes}
                      onChange={(e) => setPickerNotes(e.target.value)}
                      placeholder={t('waiter.notesPlaceholder')}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                  </div>
                </>
              )}
            </div>
            <div className="px-4 py-3 border-t border-gray-200 space-y-2">
              {pickerError && <p role="alert" className="text-xs font-medium text-red-600">{pickerError}</p>}
              <div className="flex gap-2">
                <button
                  onClick={() => { setPickerError(''); setPickerItem(null); }}
                  className="flex-1 min-h-[44px] px-3 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700"
                >
                  {t('waiter.cancel')}
                </button>
                <button
                  onClick={confirmPicker}
                  disabled={pickerLoading}
                  className="flex-1 min-h-[44px] px-3 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  {t('waiter.addToOrder')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cart drawer */}
      {showCart && (
        <div className="fixed inset-0 bg-black/50 z-40 flex items-end sm:items-center justify-center p-2 sm:p-4 animate-fade-in">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl max-h-[90vh] flex flex-col animate-slide-up">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <p className="font-semibold text-gray-900">{t('waiter.orderSummary')}</p>
              <button onClick={() => setShowCart(false)} aria-label="Close" className="p-2 -mr-1 text-gray-500 rounded-lg">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {cart.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-8">{t('waiter.cartEmpty')}</p>
              )}
              {cart.map((line) => (
                <div key={line.uid} className="border border-gray-200 rounded-lg p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900">{line.name}</p>
                      {line.addonNames.length > 0 && (
                        <p className="text-xs text-gray-500">+ {line.addonNames.join(', ')}</p>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteLine(line);
                          setNoteDraft(line.notes ?? '');
                        }}
                        className={`mt-1 inline-flex items-center gap-1 text-[11px] rounded-md px-1.5 py-0.5 text-left max-w-full ${
                          line.notes
                            ? 'bg-amber-50 text-amber-800 border border-amber-200 font-medium'
                            : 'text-blue-600 hover:underline px-0'
                        }`}
                      >
                        <StickyNote size={11} className="shrink-0" />
                        <span className="truncate">
                          {line.notes ? line.notes : t('waiter.addNote', 'Add note')}
                        </span>
                      </button>
                      <p className="text-xs text-gray-500 mt-0.5">{formatCurrency(line.unitPrice)} × {line.quantity}</p>
                    </div>
                    <button onClick={() => removeLine(line.uid)} aria-label="Remove item" className="text-gray-400 hover:text-red-600 p-2 -mr-1 rounded-lg">
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      onClick={() => updateLineQty(line.uid, -1)}
                      aria-label="Decrease quantity"
                      className="w-10 h-10 flex items-center justify-center bg-gray-100 rounded-lg"
                    >
                      <Minus size={15} />
                    </button>
                    <span className="text-sm font-medium w-7 text-center">{line.quantity}</span>
                    <button
                      onClick={() => updateLineQty(line.uid, 1)}
                      aria-label="Increase quantity"
                      className="w-10 h-10 flex items-center justify-center bg-gray-100 rounded-lg"
                    >
                      <Plus size={15} />
                    </button>
                    <span className="ml-auto text-sm font-semibold">{formatCurrency(line.unitPrice * line.quantity)}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 py-3 border-t border-gray-200 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-700">{t('waiter.subtotal')}</span>
                <span className="font-semibold text-gray-900">{formatCurrency(cartTotal)}</span>
              </div>
              <p className="text-[11px] text-gray-400">{t('waiter.taxComputedNote')}</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => submitOrder(false)}
                  disabled={cart.length === 0 || submitting}
                  className="w-full min-h-[46px] bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-2 rounded-lg text-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {submitMode === 'send' ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />}
                  {t('waiter.sendKotShort', 'Send KOT')}
                </button>
                <button
                  onClick={() => submitOrder(true)}
                  disabled={cart.length === 0 || submitting}
                  className="w-full min-h-[46px] bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-2 rounded-lg text-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {submitMode === 'print' ? <Loader2 size={17} className="animate-spin" /> : <Printer size={17} />}
                  {t('waiter.printKot', 'Print KOT')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Cooking Instructions & Preparation Notes Modal */}
      {editingNoteLine && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4 animate-fade-in">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl max-h-[90vh] flex flex-col animate-slide-up shadow-xl">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <p className="font-semibold text-gray-900">
                {t('cart.cookingInstructions', 'Cooking Instructions & Notes')}
              </p>
              <button
                type="button"
                onClick={() => setEditingNoteLine(null)}
                aria-label="Close"
                className="p-2 -mr-1 text-gray-500 rounded-lg"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {/* Target Item Header */}
              <div className="bg-amber-50/80 border border-amber-200 rounded-lg p-2.5 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 flex-shrink-0">
                  <StickyNote size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-gray-900 truncate">{editingNoteLine.name}</p>
                </div>
              </div>

              {/* Quick Presets Section */}
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                  {t('cart.quickPresets', 'Quick Presets (Click to Add / Remove)')}:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_COOKING_INSTRUCTIONS.map((preset) => {
                    const active = isCookingInstructionPresetActive(noteDraft, preset.text);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setNoteDraft((prev) => toggleCookingInstructionPreset(prev, preset.text))
                        }
                        className={`px-2.5 py-1.5 rounded-full text-xs font-medium transition-all select-none border flex items-center gap-1 ${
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
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder={t('cart.notePlaceholder', 'e.g., Less spicy, no onion/garlic, extra crispy...')}
                  rows={3}
                  className="w-full text-sm px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-amber-400 resize-none"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  {t('cart.kotNoteHint', 'These notes will be printed on the KOT and displayed on the Kitchen Display System (KDS).')}
                </p>
              </div>
            </div>
            <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setNoteDraft('')}
                className="text-xs text-gray-500 hover:text-red-600 transition-colors font-medium px-2 py-2"
              >
                {t('common.clear', 'Clear Note')}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingNoteLine(null)}
                  className="min-h-[40px] px-3 py-2 border border-gray-300 rounded-lg text-xs font-semibold text-gray-700"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = noteDraft.trim();
                    setCart((prev) =>
                      prev.map((c) =>
                        c.uid === editingNoteLine.uid
                          ? { ...c, notes: trimmed || undefined }
                          : c,
                      ),
                    );
                    setEditingNoteLine(null);
                    setNoteDraft('');
                  }}
                  className="min-h-[40px] px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold"
                >
                  {t('common.save', 'Save Instructions')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TakeOrder;
