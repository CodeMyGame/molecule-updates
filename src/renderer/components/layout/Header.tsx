import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Clock,
  LogOut,
  Banknote,
  CreditCard,
  Smartphone,
  Bell,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  ChevronRight,
  Flame,
  ArrowUpRight,
  BarChart2,
  Download,
  RefreshCw,
  Rocket,
  Sun,
  Moon,
  Contrast,
} from 'lucide-react';
import { useAuthStore } from '../../stores/auth.store';
import { useUIStore } from '../../stores/ui.store';
import { useBillingStore } from '../../stores/billing.store';
import { useDaySessionStore } from '../../stores/daySession.store';
import { useSharedTicker } from '../../hooks/useSharedTimer';
import { useSettings } from '../../hooks/useSettings';
import { useTourStore } from '../../stores/tour.store';
import { useWhatsNewStore } from '../../stores/whatsNew.store';
import { ipc } from '../../lib/ipc';
import { formatCurrency } from '../../lib/formatters';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Tooltip from '../common/Tooltip';

const HEADER_DATE_FMT = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const HEADER_TIME_FMT = new Intl.DateTimeFormat('en-IN', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

const YESTERDAY_LABEL_FMT = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

const HeaderClock: React.FC = () => {
  const now = useSharedTicker();
  const formattedDate = HEADER_DATE_FMT.format(now);
  const formattedTime = HEADER_TIME_FMT.format(now);
  return (
    <div className="flex items-center gap-1.5 text-[11px] text-gray-600 dark:text-gray-300 leading-none">
      <Clock size={12} className="text-gray-400 dark:text-gray-500" />
      <span>{formattedDate}</span>
      <span className="font-mono font-medium text-gray-800 dark:text-gray-100">{formattedTime}</span>
    </div>
  );
};

const Header: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const clearCart = useBillingStore((s) => s.clearCart);
  const cartLength = useBillingStore((s) => s.cart.length);
  const syncedItemCount = useBillingStore((s) => s.syncedItemCount);
  const isDayOpen = useDaySessionStore((s) => s.isDayOpen);
  const fetchDaySession = useDaySessionStore((s) => s.fetch);
  const { restaurant } = useSettings();
  const openTour = useTourStore((s) => s.openTour);
  const openWhatsNew = useWhatsNewStore((s) => s.openWhatsNew);
  const hasUnseenUpdate = useWhatsNewStore((s) => s.hasUnseenUpdate);
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const toggleTheme = () => {
    if (theme === 'light') {
      setTheme('dark');
    } else if (theme === 'dark') {
      setTheme('black');
    } else {
      setTheme('light');
    }
  };
  const restaurantName = restaurant?.name?.trim() || t('header.appName');
  const [shiftReport, setShiftReport] = useState<any>(null);
  const [showShiftReport, setShowShiftReport] = useState(false);

  const [updateState, setUpdateState] = useState<'idle' | 'available' | 'downloading' | 'ready'>('idle');
  const [updateVersion, setUpdateVersion] = useState('');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [appVersion, setAppVersion] = useState('');
  const [showBellMenu, setShowBellMenu] = useState(false);
  const [activeTab, setActiveTab] = useState<'yesterday' | 'today'>('yesterday');
  const [yesterdayData, setYesterdayData] = useState<any>(null);
  const [todayData, setTodayData] = useState<any>(null);
  const [lowStockCount, setLowStockCount] = useState<number>(0);
  const [loadingStats, setLoadingStats] = useState<boolean>(false);

  useEffect(() => {
    if (!window.electronAPI?.updater) return;

    ipc<string>(window.electronAPI.updater.getVersion())
      .then((v) => { if (v) setAppVersion(v); })
      .catch(() => {});

    const unsub1 = window.electronAPI.updater.onUpdateAvailable((info: any) => {
      setUpdateVersion(info.version);
      setUpdateState('available');
    });
    const unsub2 = window.electronAPI.updater.onDownloadProgress((p: any) => {
      setUpdateState('downloading');
      setDownloadProgress(Math.round(p?.percent ?? 0));
    });
    const unsub3 = window.electronAPI.updater.onUpdateDownloaded((info: any) => {
      setUpdateVersion(info.version);
      setUpdateState('ready');
    });

    return () => {
      unsub1();
      unsub2();
      unsub3();
    };
  }, []);

  const getFormattedDates = () => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

    const yesterdayLabel = YESTERDAY_LABEL_FMT.format(yesterday);

    return { todayStr, yesterdayStr, yesterdayLabel };
  };

  const fetchStats = useCallback(async () => {
    if (!window.electronAPI?.reports) return;
    setLoadingStats(true);
    try {
      const { todayStr, yesterdayStr } = getFormattedDates();

      const [yesterdayRes, todayRes, lowStockRes] = await Promise.allSettled([
        ipc<any>(window.electronAPI.reports.dayEndSummary({ startDate: yesterdayStr, endDate: yesterdayStr })),
        ipc<any>(window.electronAPI.reports.dayEndSummary({ startDate: todayStr, endDate: todayStr })),
        window.electronAPI.inventory?.getLowStock ? ipc<any[]>(window.electronAPI.inventory.getLowStock()) : Promise.resolve([]),
      ]);

      if (yesterdayRes.status === 'fulfilled' && yesterdayRes.value) {
        setYesterdayData(yesterdayRes.value);
      }
      if (todayRes.status === 'fulfilled' && todayRes.value) {
        setTodayData(todayRes.value);
      }
      if (lowStockRes.status === 'fulfilled' && Array.isArray(lowStockRes.value)) {
        setLowStockCount(lowStockRes.value.length);
      }
    } catch (err) {
      console.error('Failed to fetch heads up stats:', err);
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleToggleBell = () => {
    if (!showBellMenu) {
      fetchStats();
    }
    setShowBellMenu((prev) => !prev);
  };

  useEffect(() => {
    fetchDaySession();
  }, [fetchDaySession]);

  useEffect(() => {
    if (!showBellMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowBellMenu(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showBellMenu]);
  const [slotHasContent, setSlotHasContent] = useState(false);
  const slotRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = document.getElementById('header-center-slot');
    if (!el) return;
    slotRef.current = el;

    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY !== 0) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener('wheel', handleWheel, { passive: false });

    const observer = new MutationObserver(() => {
      setSlotHasContent(el.childNodes.length > 0);
    });
    observer.observe(el, { childList: true });
    setSlotHasContent(el.childNodes.length > 0);

    return () => {
      el.removeEventListener('wheel', handleWheel);
      observer.disconnect();
    };
  }, []);



  const pageTitle = useMemo(() => {
    const routes: Record<string, string> = {
      '/billing': t('nav.billing'),
      '/tables': t('tables.title'),
      '/menu': t('menu.menuManagement'),
      '/inventory': t('nav.inventory'),
      '/staff': t('staff.title'),
      '/reports': t('nav.reports'),
      '/customers': t('nav.customers'),
      '/kitchen': t('kitchen.title'),
      '/settings': t('nav.settings'),
    };
    return routes[location.pathname] ?? t('header.appName');
  }, [location.pathname, t]);

  const yesterdayLabel = useMemo(() => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return YESTERDAY_LABEL_FMT.format(yesterday);
  }, []);
  const hasAlerts = updateState !== 'idle' || lowStockCount > 0;

  return (
    <>
    <header className="pos-header">
      <div className="flex items-center gap-2 flex-1 min-w-0 mr-3 max-w-[220px]">
        <div className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
        <span
          className="min-w-0 text-xs font-bold text-gray-800 dark:text-gray-100 tracking-tight whitespace-nowrap truncate leading-none"
          title={restaurantName}
        >
          {restaurantName}
        </span>
      </div>

      {/* Center slot: fixed to remaining width with independent horizontal scroll */}
      <div className="flex-1 min-w-0 h-full flex items-center overflow-hidden px-1 gap-2">
        <div
          id="header-center-slot"
          className={`flex-1 min-w-0 h-full flex items-center justify-start gap-1.5 overflow-x-auto ${
            slotHasContent ? '' : 'hidden'
          }`}
          style={{ scrollbarWidth: 'thin' }}
        />
        <div className={`flex items-center justify-center gap-3 ${slotHasContent ? 'shrink-0' : 'mx-auto'}`}>
          {!slotHasContent && <HeaderClock />}
          <div className="flex items-center gap-1.5 leading-none px-2 py-0.5 rounded-full bg-gray-50 dark:bg-gray-700/50 border border-gray-200/60 dark:border-gray-600/60 shrink-0">
            <div className={`w-1.5 h-1.5 rounded-full ${isDayOpen ? 'bg-emerald-500' : 'bg-red-400'}`} />
            <span className={`text-[10px] font-semibold tracking-wide ${isDayOpen ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-red-400'}`}>
              {isDayOpen ? t('header.dayOpen') : t('header.dayClosed')}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0 ml-2">
        {/* What's New Button */}
        <Tooltip text={t('whatsNew.button', "What's New")} position="bottom">
          <button
            onClick={() => openWhatsNew()}
            className="relative flex items-center justify-center p-2 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors active:scale-95"
            title={t('whatsNew.button', "What's New")}
            aria-label={t('whatsNew.button', "What's New")}
          >
            <Rocket size={15} />
            {hasUnseenUpdate && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            )}
          </button>
        </Tooltip>

        {/* Quick Tour Button */}
        <Tooltip text={t('header.quickTour', 'Quick Tour')} position="bottom">
          <button
            data-tour="quick-tour-btn"
            onClick={() => {
              if (location.pathname !== '/billing') {
                navigate('/billing');
              }
              openTour(0);
            }}
            className="flex items-center justify-center p-2 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors active:scale-95"
            title={t('header.quickTour', 'Quick Tour')}
            aria-label={t('header.quickTour', 'Quick Tour')}
          >
            <Sparkles size={15} />
          </button>
        </Tooltip>

        {/* Theme 3-Way Mode Toggle (Light -> Dark Slate -> Pitch Black -> Light) */}
        <Tooltip
          text={
            theme === 'light'
              ? t('header.darkSlateMode', 'Switch to Dark Mode (Slate)')
              : theme === 'dark'
              ? t('header.pitchBlackMode', 'Switch to Pitch Black Mode (OLED)')
              : t('header.lightMode', 'Switch to Light Mode')
          }
          position="bottom"
        >
          <button
            onClick={toggleTheme}
            className="flex items-center justify-center p-2 rounded-lg text-amber-500 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors active:scale-95"
            title={
              theme === 'light'
                ? 'Switch to Dark Mode (Slate)'
                : theme === 'dark'
                ? 'Switch to Pitch Black Mode (OLED)'
                : 'Switch to Light Mode'
            }
            aria-label="Toggle display theme"
          >
            {theme === 'light' ? (
              <Moon size={15} className="text-slate-600 dark:text-slate-300" />
            ) : theme === 'dark' ? (
              <Contrast size={15} className="text-sky-400" />
            ) : (
              <Sun size={15} className="text-amber-400" />
            )}
          </button>
        </Tooltip>

        {/* Daily Heads-Up & Notification Menu */}
        <div className="relative flex items-center">
          <button
            onClick={handleToggleBell}
            aria-label={t('header.dailyHeadsUp', 'Daily Heads-Up & Notifications')}
            aria-expanded={showBellMenu}
            aria-haspopup="menu"
            className={`group relative flex items-center justify-center p-2 rounded-lg transition-colors ${
              showBellMenu
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'text-amber-500 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 active:scale-95'
            }`}
            title={t('header.dailyHeadsUp', 'Daily Heads-Up & Notifications')}
          >
            <Bell
              size={15}
              className={`transition-all duration-200 ${
                showBellMenu
                  ? 'fill-amber-500 text-amber-600 dark:fill-amber-400 dark:text-amber-300'
                  : hasAlerts
                  ? 'fill-amber-400 text-amber-600 animate-bell-ring group-hover:animate-bell-ring-fast'
                  : 'text-gray-500 dark:text-slate-400'
              }`}
            />
            {hasAlerts && (
              <span className="absolute top-0.5 right-0.5 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-80" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
              </span>
            )}
          </button>

          {showBellMenu && createPortal(
            <>
              {/* Backdrop to close menu on outside click */}
              <div
                className="fixed inset-0 z-[99998] cursor-default bg-black/25"
                onClick={() => setShowBellMenu(false)}
              />

              {/* Context Dropdown Menu */}
              <div className="fixed top-9 right-2.5 w-[380px] max-w-[92vw] bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-2xl z-[99999] overflow-hidden context-menu-enter">
                {/* Header with Title and Refresh */}
                <div className="px-4 py-3 bg-gradient-to-r from-gray-50 to-blue-50/40 dark:from-slate-900 dark:to-slate-800 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-blue-600 text-white rounded-lg shadow-xs">
                      <Sparkles size={14} />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-gray-900 dark:text-white tracking-tight flex items-center gap-1.5">
                        {t('header.dailyHeadsUp', 'Daily Heads-Up')}
                      </h3>
                      <p className="text-[10px] text-gray-500 dark:text-slate-400">Quick store overview & business pulse</p>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      fetchStats();
                    }}
                    aria-label="Refresh daily overview"
                    className={`p-2 rounded-lg text-gray-400 hover:text-gray-700 dark:text-slate-400 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800 border border-transparent hover:border-gray-200 dark:hover:border-slate-700 transition ${
                      loadingStats ? 'animate-spin text-blue-600' : ''
                    }`}
                    title="Refresh data"
                  >
                    <RotateCcw size={13} />
                  </button>
                </div>

                {/* Tab selector */}
                <div className="flex border-b border-gray-100 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-950/60 p-1 text-xs">
                  <button
                    onClick={() => setActiveTab('yesterday')}
                    className={`flex-1 py-1.5 px-3 rounded-lg font-semibold transition text-center flex items-center justify-center gap-1.5 ${
                      activeTab === 'yesterday'
                        ? 'bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs border border-gray-200/60 dark:border-slate-700'
                        : 'text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <span>{t('header.yesterdayRecap', 'Yesterday')}</span>
                    <span className="text-[10px] font-normal text-gray-400 dark:text-slate-500">({yesterdayLabel})</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('today')}
                    className={`flex-1 py-1.5 px-3 rounded-lg font-semibold transition text-center flex items-center justify-center gap-1.5 ${
                      activeTab === 'today'
                        ? 'bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs border border-gray-200/60 dark:border-slate-700'
                        : 'text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      {t('header.todayLive', 'Today')}
                    </span>
                    <span className="text-[10px] font-normal text-gray-400 dark:text-slate-500">(Live)</span>
                  </button>
                </div>

                {/* Tab Content */}
                <div className="p-4 space-y-3 max-h-[420px] overflow-y-auto">
                  {/* Yesterday Tab Content */}
                  {activeTab === 'yesterday' && (
                    <>
                      {yesterdayData && yesterdayData.totalOrders > 0 ? (
                        <div className="space-y-3">
                          {/* Yesterday Revenue Card */}
                          <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 via-teal-50/70 to-blue-50/50 dark:from-slate-900 dark:via-emerald-950/40 dark:to-teal-950/30 border border-emerald-150/80 dark:border-emerald-900/40 shadow-xs">
                            <div className="flex items-center justify-between text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold uppercase tracking-wider mb-1">
                              <span>{t('header.yesterdayRevenue', "Yesterday's Revenue")}</span>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100/80 dark:bg-emerald-950/80 text-emerald-900 dark:text-emerald-300 dark:border dark:border-emerald-800/60 text-[10px] font-bold">
                                {yesterdayData.totalOrders} {yesterdayData.totalOrders === 1 ? 'order' : 'orders'}
                              </span>
                            </div>
                            <div className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                              {formatCurrency(yesterdayData.totalRevenue)}
                            </div>
                            <div className="mt-2.5 pt-2.5 border-t border-emerald-200/50 dark:border-emerald-900/40 grid grid-cols-2 gap-2 text-xs">
                              <div>
                                <span className="text-gray-500 dark:text-slate-400 text-[10px] block">{t('header.avgTicket', 'Avg Ticket')}</span>
                                <span className="font-bold text-gray-800 dark:text-slate-200">
                                  {formatCurrency(
                                    yesterdayData.totalOrders > 0
                                      ? Math.round(yesterdayData.totalRevenue / yesterdayData.totalOrders)
                                      : 0
                                  )}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500 dark:text-slate-400 text-[10px] block">Items Sold</span>
                                <span className="font-bold text-gray-800 dark:text-slate-200">
                                  {yesterdayData.totalCovers ?? 0}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Payment Breakdown Bar & List */}
                          {(yesterdayData.paymentBreakdown ?? []).length > 0 && (
                            <div className="p-3 bg-gray-50/80 dark:bg-slate-900/80 border border-gray-150 dark:border-slate-800 rounded-xl space-y-2">
                              <div className="flex items-center justify-between text-[11px] font-semibold text-gray-700 dark:text-slate-300">
                                <span>{t('header.paymentMix', 'Payment Breakdown')}</span>
                                <span className="text-[10px] text-gray-400 dark:text-slate-500 font-normal">
                                  {(yesterdayData.paymentBreakdown ?? []).length} modes
                                </span>
                              </div>

                              <div className="grid grid-cols-3 gap-1.5 pt-1">
                                {(yesterdayData.paymentBreakdown as any[]).map((p) => {
                                  const modeIcon =
                                    p.mode === 'cash' ? <Banknote size={12} className="text-emerald-600 dark:text-emerald-400" /> :
                                    p.mode === 'card' ? <CreditCard size={12} className="text-blue-600 dark:text-blue-400" /> :
                                    <Smartphone size={12} className="text-purple-600 dark:text-purple-400" />;

                                  return (
                                    <div key={p.mode} className="bg-white dark:bg-slate-800 p-2 rounded-lg border border-gray-100 dark:border-slate-700 text-center shadow-xs">
                                      <div className="flex items-center justify-center gap-1 text-[10px] font-semibold text-gray-600 dark:text-slate-300 capitalize">
                                        {modeIcon} {p.mode}
                                      </div>
                                      <div className="text-xs font-bold text-gray-900 dark:text-white mt-0.5 truncate">
                                        {formatCurrency(p.total)}
                                      </div>
                                      <div className="text-[9px] text-gray-400 dark:text-slate-500 font-medium">
                                        {p.count} {p.count === 1 ? 'bill' : 'bills'}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Top Seller Item */}
                          {(yesterdayData.topItems ?? []).length > 0 && (
                            <div className="flex items-center justify-between p-2.5 bg-amber-50/60 dark:bg-amber-950/30 border border-amber-150/70 dark:border-amber-900/50 rounded-xl text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="p-1.5 bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 rounded-lg flex-shrink-0">
                                  <Flame size={14} />
                                </div>
                                <div className="min-w-0">
                                  <span className="text-[10px] font-semibold text-amber-800 dark:text-amber-400 uppercase block">
                                    {t('header.topSeller', 'Top Seller')}
                                  </span>
                                  <p className="font-bold text-gray-900 dark:text-white truncate">
                                    {yesterdayData.topItems[0].name}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right flex-shrink-0">
                                <span className="font-bold text-amber-900 dark:text-amber-300 text-xs">
                                  {yesterdayData.topItems[0].quantity} sold
                                </span>
                                <span className="text-[10px] text-gray-500 dark:text-slate-400 block">
                                  {formatCurrency(yesterdayData.topItems[0].revenue)}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="py-8 text-center space-y-1.5">
                          <div className="w-10 h-10 mx-auto rounded-full bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-gray-400 dark:text-slate-500">
                            <BarChart2 size={18} />
                          </div>
                          <p className="text-xs font-semibold text-gray-700 dark:text-slate-300">
                            {t('header.noOrdersYesterday', 'No completed orders yesterday')}
                          </p>
                          <p className="text-[11px] text-gray-400 dark:text-slate-500">
                            Sales figures will automatically appear after yesterday's day end.
                          </p>
                        </div>
                      )}
                    </>
                  )}

                  {/* Today Tab Content */}
                  {activeTab === 'today' && (
                    <div className="space-y-3">
                      {/* Today Live Revenue Card */}
                      <div className="p-4 rounded-xl bg-gradient-to-br from-blue-50 via-indigo-50/70 to-purple-50/40 dark:from-slate-900 dark:via-blue-950/40 dark:to-indigo-950/30 border border-blue-150/80 dark:border-blue-900/40 shadow-xs">
                        <div className="flex items-center justify-between text-[11px] text-blue-800 dark:text-blue-300 font-semibold uppercase tracking-wider mb-1">
                          <span className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-ping" />
                            {t('header.todayRevenue', "Today's Revenue (Live)")}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-900 dark:text-blue-300 dark:border dark:border-blue-800/60 text-[10px] font-bold">
                            {todayData?.totalOrders ?? 0} {(todayData?.totalOrders ?? 0) === 1 ? 'order' : 'orders'}
                          </span>
                        </div>
                        <div className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                          {formatCurrency(todayData?.totalRevenue ?? 0)}
                        </div>
                        <div className="mt-2.5 pt-2.5 border-t border-blue-200/50 dark:border-blue-900/40 grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="text-gray-500 dark:text-slate-400 text-[10px] block">{t('header.avgTicket', 'Avg Ticket')}</span>
                            <span className="font-bold text-gray-800 dark:text-slate-200">
                              {formatCurrency(
                                (todayData?.totalOrders ?? 0) > 0
                                  ? Math.round((todayData?.totalRevenue ?? 0) / (todayData?.totalOrders ?? 1))
                                  : 0
                              )}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-500 dark:text-slate-400 text-[10px] block">Day Status</span>
                            <span className={`font-bold flex items-center gap-1 ${isDayOpen ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${isDayOpen ? 'bg-emerald-500' : 'bg-red-400'}`} />
                              {isDayOpen ? t('header.dayOpen') : t('header.dayClosed')}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Today Top Item */}
                      {todayData && (todayData.topItems ?? []).length > 0 && (
                        <div className="p-3 bg-gray-50 dark:bg-slate-900/80 border border-gray-150 dark:border-slate-800 rounded-xl space-y-1.5">
                          <span className="text-[10px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                            Leading Item Today
                          </span>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-gray-800 dark:text-slate-200">{todayData.topItems[0].name}</span>
                            <span className="font-semibold text-blue-600 dark:text-blue-400">{todayData.topItems[0].quantity} sold</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Actionable Alerts (Software Update & Low Stock) */}
                  {hasAlerts && (
                    <div className="pt-2 border-t border-gray-100 dark:border-slate-800 space-y-2">
                      <p className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider">
                        Alerts & Actions
                      </p>

                      {/* Software Update Card */}
                      {updateState === 'ready' ? (
                        <div className="p-3 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 font-bold text-xs">
                              <Sparkles size={14} className="text-amber-300 animate-pulse" />
                              <span>Software Update Ready (v{updateVersion})</span>
                            </div>
                            <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded font-semibold">Ready</span>
                          </div>
                          <p className="text-[11px] text-blue-100 leading-snug">
                            The update has been downloaded in background. Restart the app to apply it.
                          </p>
                          <button
                            onClick={() => window.electronAPI.updater.installNow()}
                            className="w-full py-1.5 px-3 rounded-lg bg-white hover:bg-blue-50 text-blue-700 text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
                          >
                            <Download size={13} />
                            <span>Restart & Install Update</span>
                          </button>
                        </div>
                      ) : updateState === 'downloading' ? (
                        <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 space-y-1.5">
                          <div className="flex items-center justify-between text-xs text-blue-900 dark:text-blue-200 font-bold">
                            <span className="flex items-center gap-1.5">
                              <RefreshCw size={13} className="animate-spin text-blue-600 dark:text-blue-400" />
                              <span>Downloading Update (v{updateVersion})...</span>
                            </span>
                            <span className="font-mono">{downloadProgress}%</span>
                          </div>
                          <div className="w-full bg-blue-200 dark:bg-blue-900/60 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-blue-600 dark:bg-blue-400 h-full transition-all duration-200"
                              style={{ width: `${downloadProgress}%` }}
                            />
                          </div>
                        </div>
                      ) : updateState === 'available' ? (
                        <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 font-bold text-xs text-blue-950 dark:text-blue-200">
                              <Sparkles size={14} className="text-blue-600 dark:text-blue-400" />
                              <span>New Update Available (v{updateVersion})</span>
                            </div>
                            <span className="text-[10px] bg-blue-200/70 dark:bg-blue-900/80 text-blue-800 dark:text-blue-200 px-1.5 py-0.5 rounded font-semibold">New</span>
                          </div>
                          <p className="text-[11px] text-blue-800 dark:text-blue-300 leading-snug">
                            A new version is available with latest features & improvements.
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={async () => {
                                setUpdateState('downloading');
                                try {
                                  await window.electronAPI.updater.downloadUpdate();
                                } catch (err) {
                                  console.error('Download update failed:', err);
                                }
                              }}
                              className="flex-1 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
                            >
                              <Download size={13} />
                              <span>Download Now</span>
                            </button>
                            <button
                              onClick={() => {
                                setShowBellMenu(false);
                                navigate('/settings');
                              }}
                              className="py-1.5 px-2.5 rounded-lg border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-blue-700 dark:text-blue-300 text-xs font-medium transition"
                            >
                              Details
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {/* Low Stock Alert */}
                      {lowStockCount > 0 && (
                        <button
                          onClick={() => {
                            setShowBellMenu(false);
                            navigate('/inventory');
                          }}
                          className="w-full text-left p-2.5 rounded-xl bg-amber-50/80 hover:bg-amber-100/80 dark:bg-amber-950/30 dark:hover:bg-amber-950/50 border border-amber-200 dark:border-amber-900/60 transition flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="p-1.5 bg-amber-600 text-white rounded-lg flex-shrink-0">
                              <AlertTriangle size={13} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-amber-950 dark:text-amber-200 truncate">
                                {lowStockCount} {lowStockCount === 1 ? 'item' : 'items'} Low on Stock
                              </p>
                              <p className="text-[10px] text-amber-800 dark:text-amber-400">Check inventory to reorder</p>
                            </div>
                          </div>
                          <ChevronRight size={14} className="text-amber-500 flex-shrink-0" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer: Link to Full Reports */}
                <div className="p-2.5 bg-gray-50 dark:bg-slate-900 border-t border-gray-150 dark:border-slate-800 flex items-center justify-between">
                  <button
                    onClick={() => {
                      setShowBellMenu(false);
                      navigate('/reports');
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 hover:text-blue-700 dark:hover:text-blue-300 hover:border-blue-200 dark:hover:border-slate-600 border border-gray-200/80 dark:border-slate-700 text-xs font-semibold text-gray-700 dark:text-slate-200 transition flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <span>{t('header.viewDetailedReports', 'View Detailed Reports')}</span>
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              </div>
            </>,
            document.body
          )}
        </div>
      </div>
    </header>

    {/* Shift Handover Modal */}
    <Modal
      isOpen={showShiftReport}
      onClose={() => setShowShiftReport(false)}
      title={t('header.shiftHandover')}
      size="md"
      footer={
        <Button variant="danger" icon={<LogOut size={16} />} onClick={() => { setShowShiftReport(false); logout(); }}>
          {t('nav.logout')}
        </Button>
      }
    >
      {shiftReport && (
        <div className="space-y-4">
          <p className="text-sm text-gray-500 dark:text-slate-400">
            {t('header.summaryFor', { name: shiftReport.staffName })}
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-blue-50 dark:bg-blue-950/50 rounded-lg p-3 text-center">
              <p className="text-xl font-bold text-blue-900 dark:text-blue-200">{shiftReport.totalOrders}</p>
              <p className="text-xs text-blue-600 dark:text-blue-400">{t('header.ordersHandled')}</p>
            </div>
            <div className="bg-green-50 dark:bg-emerald-950/50 rounded-lg p-3 text-center">
              <p className="text-xl font-bold text-green-900 dark:text-emerald-200">{formatCurrency(shiftReport.totalRevenue)}</p>
              <p className="text-xs text-green-600 dark:text-emerald-400">{t('header.totalRevenue')}</p>
            </div>
          </div>

          <div className="bg-gray-50 dark:bg-slate-800/60 rounded-lg p-4 space-y-2">
            <h4 className="text-sm font-semibold text-gray-700 dark:text-slate-200">{t('header.collections')}</h4>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-gray-600 dark:text-slate-300"><Banknote size={14} className="text-green-600" /> {t('header.cash')}</span>
              <span className="font-medium text-gray-900 dark:text-white">{formatCurrency(shiftReport.cashCollected)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-gray-600 dark:text-slate-300"><CreditCard size={14} className="text-blue-600" /> {t('header.card')}</span>
              <span className="font-medium text-gray-900 dark:text-white">{formatCurrency(shiftReport.cardCollected)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-gray-600 dark:text-slate-300"><Smartphone size={14} className="text-purple-600" /> {t('header.upi')}</span>
              <span className="font-medium text-gray-900 dark:text-white">{formatCurrency(shiftReport.upiCollected)}</span>
            </div>
          </div>

          {(shiftReport.ordersByType ?? []).length > 0 && (
            <div className="bg-gray-50 dark:bg-slate-800/60 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-gray-700 dark:text-slate-200 mb-2">{t('header.ordersByType')}</h4>
              <div className="flex gap-4 text-sm">
                {shiftReport.ordersByType.map((ot: any) => (
                  <span key={ot.type} className="text-gray-600 dark:text-slate-300 capitalize">
                    {ot.type.replace('_', ' ')}: <span className="font-medium text-gray-900 dark:text-white">{ot.count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
    </>
  );
};

export default Header;
