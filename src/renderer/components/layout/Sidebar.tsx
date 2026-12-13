import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Receipt,
  LayoutGrid,
  UtensilsCrossed,
  Package,
  ChefHat,
  Users,
  UserCog,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  Plus,
  Sun,
  Moon,
  QrCode,
  Bot,
  Atom,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../stores/auth.store';
import { useBillingStore } from '../../stores/billing.store';
import { useDaySessionStore } from '../../stores/daySession.store';
import { useUIStore } from '../../stores/ui.store';
import { useAssistantStore } from '../../stores/assistant.store';
import { useCountryStore } from '../../stores/country.store';
import { ipc } from '../../lib/ipc';
import Tooltip from '../common/Tooltip';
import FestivalSidebarDecor from './FestivalSidebarDecor';
import { resolveActiveFestival } from '../../lib/festivalThemes';
import { useTranslation } from 'react-i18next';
import { currencySymbolForLanguage } from '../../lib/currencyLocale';

interface NavItem {
  key: string;
  path: string;
  icon: React.ReactNode;
}

interface NavGroup {
  groupKey: string;
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupKey: 'pos',
    label: 'Point of Sale',
    items: [
      { key: 'billing', path: '/billing', icon: <Receipt size={15} /> },
      { key: 'tables', path: '/tables', icon: <LayoutGrid size={15} /> },
      { key: 'kitchen', path: '/kitchen', icon: <ChefHat size={15} /> },
    ],
  },
  {
    groupKey: 'catalog',
    label: 'Menu & Stock',
    items: [
      { key: 'menu', path: '/menu', icon: <UtensilsCrossed size={15} /> },
      { key: 'qrMenu', path: '/qr-menu', icon: <QrCode size={15} /> },
      { key: 'inventory', path: '/inventory', icon: <Package size={15} /> },
    ],
  },
  {
    groupKey: 'management',
    label: 'Management',
    items: [
      { key: 'customers', path: '/customers', icon: <Users size={15} /> },
      { key: 'staff', path: '/staff', icon: <UserCog size={15} /> },
      { key: 'reports', path: '/reports', icon: <BarChart3 size={15} /> },
      { key: 'settings', path: '/settings', icon: <Settings size={15} /> },
    ],
  },
];

const Sidebar: React.FC = () => {
  const { currentUser, logout } = useAuthStore();
  const clearCart = useBillingStore((s) => s.clearCart);
  const cartLength = useBillingStore((s) => s.cart.length);
  const syncedItemCount = useBillingStore((s) => s.syncedItemCount);
  const isDayOpen = useDaySessionStore((s) => s.isDayOpen);
  const fetchDaySession = useDaySessionStore((s) => s.fetch);
  const setDaySession = useDaySessionStore((s) => s.setSession);
  const {
    sidebarCollapsed,
    toggleSidebar,
    theme,
    reducedMotion,
    festivalThemeEnabled,
    festivalThemePreview,
  } = useUIStore();
  const countryId = useCountryStore((s) => s.countryId);
  const [festivalTickDate, setFestivalTickDate] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setFestivalTickDate(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const activeFestivalMatch = resolveActiveFestival({
    enabled: festivalThemeEnabled,
    previewId: festivalThemePreview,
    countryId,
    now: festivalTickDate,
  });
  const activeFestival = activeFestivalMatch?.festival ?? null;
  const festivalCountdownLabel = activeFestivalMatch
    ? activeFestivalMatch.isPreview
      ? `${activeFestivalMatch.festival.emoji} ${activeFestivalMatch.festival.name} (Preview)`
      : activeFestivalMatch.daysUntil === 0
      ? `${activeFestivalMatch.festival.emoji} ${activeFestivalMatch.festival.greeting}!`
      : activeFestivalMatch.daysUntil === 1
      ? `${activeFestivalMatch.festival.emoji} ${activeFestivalMatch.festival.name} tomorrow`
      : `${activeFestivalMatch.festival.emoji} ${activeFestivalMatch.festival.name} in ${activeFestivalMatch.daysUntil}d`
    : null;
  const isAssistantOpen = useAssistantStore((s) => s.isOpen);
  const toggleAssistant = useAssistantStore((s) => s.toggleAssistant);
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const navRef = useRef<HTMLElement | null>(null);
  const [activePill, setActivePill] = useState<{ top: number; height: number } | null>(null);

  const measureActivePill = useCallback(() => {
    const navEl = navRef.current;
    if (!navEl) return;
    const activeEl = navEl.querySelector(`[data-nav-path="${location.pathname}"]`) as HTMLElement | null;
    if (!activeEl) {
      setActivePill(null);
      return;
    }
    const navRect = navEl.getBoundingClientRect();
    const elRect = activeEl.getBoundingClientRect();
    const nextTop = Math.round((elRect.top - navRect.top + navEl.scrollTop) * 10) / 10;
    const nextHeight = Math.round(elRect.height * 10) / 10;
    setActivePill((prev) =>
      prev && Math.abs(prev.top - nextTop) < 0.5 && Math.abs(prev.height - nextHeight) < 0.5
        ? prev
        : { top: nextTop, height: nextHeight }
    );
  }, [location.pathname]);

  useLayoutEffect(() => {
    measureActivePill();
    const timer = window.setTimeout(measureActivePill, 210);
    window.addEventListener('resize', measureActivePill);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measureActivePill);
    };
  }, [measureActivePill, sidebarCollapsed, activeFestival?.id]);

  const getGroupLabel = (groupKey: string): string => {
    switch (groupKey) {
      case 'pos': return t('nav.groupPos', 'Point of Sale');
      case 'catalog': return t('nav.groupCatalog', 'Menu & Stock');
      case 'management': return t('nav.groupManagement', 'Management');
      default: return '';
    }
  };

  useEffect(() => {
    fetchDaySession();
  }, [fetchDaySession]);

  const handleNewOrder = () => {
    const hasUnsyncedItems = cartLength > syncedItemCount;
    if (hasUnsyncedItems && !window.confirm(t('header.discardOrder'))) return;
    clearCart();
    navigate('/billing');
  };

  const handleDayToggle = async () => {
    try {
      if (isDayOpen) {
        await ipc(window.electronAPI.daySession.close({ closingCash: 0 }));
        setDaySession(null);
        toast.success(t('toast.dayClosed'));
      } else {
        const session = await ipc<any>(window.electronAPI.daySession.open({ openingCash: 0 }));
        setDaySession(session);
        toast.success(t('toast.dayOpened'));
      }
    } catch (err: any) {
      toast.error(err?.message ?? t('toast.daySessionFailed'));
    }
  };

  const [logoutModal, setLogoutModal] = useState<{ orders: number; revenue: number; error?: boolean } | null>(null);

  const handleLogout = async () => {
    if (!currentUser) { logout(); return; }
    try {
      const today = new Date().toISOString().split('T')[0];
      const report = await ipc<any>(window.electronAPI.reports.shiftHandover(currentUser.id, {
        startDate: today,
        endDate: today,
      }));
      setLogoutModal({ orders: report?.totalOrders ?? 0, revenue: report?.totalRevenue ?? 0 });
    } catch {
      setLogoutModal({ orders: 0, revenue: 0, error: true });
    }
  };

  const confirmLogout = () => {
    setLogoutModal(null);
    logout();
  };

  return (
    <aside
      data-festival={activeFestival ? 'true' : undefined}
      style={activeFestival ? { borderRightColor: activeFestival.sidebarBorderRight } : undefined}
      className={`pos-sidebar transition-[width,border-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden z-30 relative select-none ${
        sidebarCollapsed ? 'w-14' : 'w-36'
      }`}
    >
      {activeFestival && (
        <FestivalSidebarDecor
          festival={activeFestival}
          isBlackTheme={theme === 'black'}
          reducedMotion={reducedMotion}
          collapsed={sidebarCollapsed}
        />
      )}

      {/* Restaurant branding + toggle */}
      <div
        style={activeFestival ? { borderBottomColor: activeFestival.sectionBorderColor } : undefined}
        className={`relative z-10 px-2.5 ${activeFestival ? 'pt-3 pb-2' : 'py-2'} border-b border-gray-800 flex items-center justify-between`}
      >
        {sidebarCollapsed ? (
          <Tooltip
            text={festivalCountdownLabel ? `${t('nav.expandSidebar')} • ${festivalCountdownLabel}` : t('nav.expandSidebar')}
            position="right"
            className="w-full"
          >
            <button
              onClick={toggleSidebar}
              title={t('nav.expandSidebar')}
              aria-label={t('nav.expandSidebar')}
              className="w-full flex items-center justify-center py-2 text-gray-300 hover:text-white transition-colors"
            >
              <Menu size={16} />
            </button>
          </Tooltip>
        ) : (
          <>
            <div className="flex items-center gap-1.5 min-w-0">
              <div
                style={activeFestival ? { background: activeFestival.brandBadgeBg } : undefined}
                className="w-5 h-5 rounded-md bg-gradient-to-br from-cyan-500 via-blue-600 to-violet-600 flex items-center justify-center text-white font-black text-[10px] shrink-0 shadow-xs"
              >
                {activeFestival ? activeFestival.emoji : <Atom size={13} strokeWidth={2.2} />}
              </div>
              <span className="text-xs font-bold text-white tracking-tight truncate whitespace-nowrap sidebar-label-enter">
                Molecule
              </span>
            </div>
            <Tooltip text={t('nav.collapseSidebar')} position="bottom">
              <button
                onClick={toggleSidebar}
                title={t('nav.collapseSidebar')}
                aria-label={t('nav.collapseSidebar')}
                className="p-2 text-gray-300 hover:text-white transition-colors rounded-md hover:bg-white/10 shrink-0"
              >
                <Menu size={15} />
              </button>
            </Tooltip>
          </>
        )}
      </div>

      {/* Subtle festival banner badge when expanded */}
      {activeFestival && !sidebarCollapsed && festivalCountdownLabel && (
        <div
          className="relative z-10 mx-2 mt-1.5 px-2 py-0.5 rounded-full text-[9px] font-semibold tracking-tight text-center truncate border border-white/10"
          style={{
            backgroundColor: activeFestival.badgeBg,
            color: activeFestival.badgeText,
          }}
          title={festivalCountdownLabel}
        >
          {festivalCountdownLabel}
        </div>
      )}

      {/* Navigation */}
      <nav ref={navRef} data-tour="sidebar-nav" className="relative z-10 flex-1 py-1 overflow-y-auto no-scrollbar">
        {activePill && (
          <div
            aria-hidden="true"
            className={`sidebar-active-pill pointer-events-none absolute top-0 bg-blue-600 shadow-xs z-0 ${
              sidebarCollapsed
                ? 'left-2.5 right-2.5 rounded-xl'
                : 'left-1.5 right-1.5 rounded-lg'
            }`}
            style={{
              height: activePill.height,
              transform: `translate3d(0, ${activePill.top}px, 0)`,
              ...(activeFestival
                ? {
                    background: activeFestival.activePillBg,
                    boxShadow: activeFestival.activePillShadow,
                  }
                : {}),
            }}
          />
        )}
        {NAV_GROUPS.map((group, groupIdx) => (
          <div key={group.groupKey} className="mb-1.5">
            {!sidebarCollapsed && (
              <div className="px-2.5 pt-1.5 pb-0.5 text-[9px] font-semibold text-gray-400 uppercase tracking-wider truncate whitespace-nowrap sidebar-label-enter">
                {getGroupLabel(group.groupKey)}
              </div>
            )}
            {sidebarCollapsed && groupIdx > 0 && (
              <div className="border-t border-gray-800/80 my-1 mx-2.5" />
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                sidebarCollapsed ? (
                  <Tooltip key={item.path} text={t(`nav.${item.key}`)} position="right" className="w-full block">
                    <NavLink
                      to={item.path}
                      data-nav-path={item.path}
                      title={t(`nav.${item.key}`)}
                      className={({ isActive }) =>
                        `relative z-10 flex items-center justify-center w-9 h-9 mx-auto rounded-xl transition-colors duration-200 ${
                          isActive
                            ? `${activePill ? 'bg-transparent' : 'bg-blue-600 shadow-xs'} text-white`
                            : 'text-gray-400 hover:bg-white/[0.08] hover:text-white'
                        }`
                      }
                    >
                      <span className="w-4 h-4 flex items-center justify-center shrink-0">
                        {item.icon}
                      </span>
                    </NavLink>
                  </Tooltip>
                ) : (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    data-nav-path={item.path}
                    className={({ isActive }) =>
                      `relative z-10 flex items-center gap-2 px-2.5 py-1.5 mx-1.5 rounded-lg transition-colors duration-200 min-h-[32px] ${
                        isActive
                          ? `${activePill ? 'bg-transparent' : 'bg-blue-600 shadow-xs'} text-white font-medium`
                          : 'text-gray-300 hover:bg-white/[0.08] hover:text-white'
                      }`
                    }
                  >
                    <span className="w-4 h-4 flex items-center justify-center shrink-0">
                      {item.icon}
                    </span>
                    <span className="text-xs tracking-tight truncate whitespace-nowrap sidebar-label-enter">{t(`nav.${item.key}`)}</span>
                  </NavLink>
                )
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Action buttons */}
      <div
        data-tour="day-session-toggle"
        style={
          activeFestival
            ? {
                borderTopColor: activeFestival.sectionBorderColor,
                backgroundColor: activeFestival.footerBg,
              }
            : undefined
        }
        className="relative z-10 border-t border-gray-800/80 px-2 py-2 flex flex-col gap-1.5 bg-gray-950/40"
      >
        {sidebarCollapsed ? (
          <>
            <Tooltip text="AI Assistant" position="right" className="w-full">
              <button
                onClick={() => void toggleAssistant(location.pathname)}
                title="AI Assistant"
                aria-label="AI Assistant"
                className={`flex items-center justify-center w-9 h-9 mx-auto rounded-xl border transition-all ${
                  isAssistantOpen
                    ? 'text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 border-purple-400 shadow-xs'
                    : 'text-purple-300 bg-gradient-to-br from-indigo-500/15 via-purple-500/15 to-fuchsia-500/15 hover:from-indigo-500/30 hover:to-fuchsia-500/30 border-purple-700/50'
                }`}
              >
                <Bot size={15} />
              </button>
            </Tooltip>
            <Tooltip text={t('header.newOrder')} position="right" className="w-full">
              <button
                onClick={handleNewOrder}
                title={t('header.newOrder')}
                style={activeFestival ? { background: activeFestival.newOrderBtnBg } : undefined}
                className="flex items-center justify-center w-9 h-9 mx-auto rounded-xl text-white bg-blue-600 hover:bg-blue-500 active:bg-blue-700 transition-colors shadow-xs"
              >
                <Plus size={15} />
              </button>
            </Tooltip>
            <Tooltip text={isDayOpen ? t('header.closeDay') : t('header.openDay')} position="right" className="w-full">
              <button
                onClick={handleDayToggle}
                title={isDayOpen ? t('header.closeDay') : t('header.openDay')}
                className={`flex items-center justify-center w-9 h-9 mx-auto rounded-xl transition-colors ${
                  isDayOpen
                    ? 'text-red-400 hover:bg-red-950/40 border border-red-900/30'
                    : 'text-emerald-400 hover:bg-emerald-950/40 border border-emerald-900/30'
                }`}
              >
                {isDayOpen ? <Moon size={14} /> : <Sun size={14} />}
              </button>
            </Tooltip>
          </>
        ) : (
          <>
            <button
              onClick={() => void toggleAssistant(location.pathname)}
              title="AI Assistant"
              aria-label="AI Assistant"
              className={`flex items-center justify-center gap-1.5 w-full py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all truncate ${
                isAssistantOpen
                  ? 'text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 border-purple-400 shadow-xs'
                  : 'text-purple-200 bg-gradient-to-r from-indigo-950/60 via-purple-950/60 to-fuchsia-950/60 hover:from-indigo-900/60 hover:to-fuchsia-900/60 border-purple-700/50'
              }`}
            >
              <Bot size={13} className="shrink-0" />
              <span className="truncate">AI Assistant</span>
            </button>
            <button
              onClick={handleNewOrder}
              style={activeFestival ? { background: activeFestival.newOrderBtnBg } : undefined}
              className="flex items-center justify-center gap-1.5 w-full py-1.5 px-2 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 active:bg-blue-700 transition-all shadow-xs truncate"
            >
              <Plus size={13} className="shrink-0" />
              <span className="truncate">{t('header.newOrder')}</span>
            </button>
            <button
              onClick={handleDayToggle}
              className={`flex items-center justify-between w-full py-1 px-2 rounded-lg text-[11px] font-medium border transition-colors ${
                isDayOpen
                  ? 'text-red-300 bg-red-950/20 hover:bg-red-950/40 border-red-800/40'
                  : 'text-emerald-300 bg-emerald-950/20 hover:bg-emerald-950/40 border-emerald-800/40'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isDayOpen ? 'bg-emerald-500 animate-pulse' : 'bg-red-400'}`} />
                <span className="truncate">{isDayOpen ? t('header.closeDay') : t('header.openDay')}</span>
              </div>
              {isDayOpen ? <Moon size={12} className="text-red-400 shrink-0 ml-1" /> : <Sun size={12} className="text-emerald-400 shrink-0 ml-1" />}
            </button>
          </>
        )}
      </div>

      {/* Current user */}
      <div
        style={
          activeFestival
            ? {
                borderTopColor: activeFestival.sectionBorderColor,
                backgroundColor: activeFestival.footerBg,
              }
            : undefined
        }
        className="relative z-10 border-t border-gray-800/80 px-2 py-2 bg-gray-950/60"
      >
        {sidebarCollapsed ? (
          <Tooltip text={`${currentUser?.name ?? t('common.unknown')} (${t('nav.logout')})`} position="right" className="w-full">
            <button
              onClick={handleLogout}
              aria-label={t('nav.logout')}
              className="w-full flex items-center justify-center text-gray-400 hover:text-red-400 transition-colors"
            >
              <div className="w-9 h-9 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center text-xs font-bold text-gray-200 hover:border-red-500 transition-colors">
                {currentUser?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
            </button>
          </Tooltip>
        ) : (
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-blue-700 to-indigo-600 border border-blue-400/30 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                {currentUser?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-white truncate leading-tight">
                  {currentUser?.name ?? t('common.unknown')}
                </p>
                <span className="inline-block text-[9px] font-medium text-gray-400 capitalize truncate">
                  {currentUser?.role ?? ''}
                </span>
              </div>
            </div>
            <Tooltip text={t('nav.logout')} position="top">
              <button
                onClick={handleLogout}
                title={t('nav.logout')}
                aria-label={t('nav.logout')}
                className="p-2 text-gray-400 hover:text-red-400 transition-colors rounded-md hover:bg-gray-800 shrink-0"
              >
                <LogOut size={14} />
              </button>
            </Tooltip>
          </div>
        )}
      </div>
      {/* Logout confirmation modal */}
      {logoutModal && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-[1.5px] animate-fade-in"
          onClick={() => setLogoutModal(null)}
          onKeyDown={(e) => e.key === 'Escape' && setLogoutModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('sidebar.endShiftLogout')}
            className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 w-[340px] overflow-hidden animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-gray-50 dark:bg-gray-900 px-6 pt-5 pb-4 text-center border-b border-gray-100 dark:border-gray-700">
              <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/60 flex items-center justify-center mx-auto mb-3">
                <LogOut size={22} className="text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">{t('sidebar.endShiftLogout')}</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{currentUser?.name ?? t('sidebar.userFallback')}</p>
            </div>

            {/* Shift summary */}
            <div className="px-6 py-4">
              {logoutModal.error ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center">{t('sidebar.shiftReportError')}</p>
              ) : logoutModal.orders > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">{t('sidebar.shiftSummary')}</p>
                  <div className="flex items-center justify-between py-2 px-3 bg-gray-50 dark:bg-gray-900/60 rounded-lg">
                    <span className="text-sm text-gray-600 dark:text-gray-300">{t('sidebar.ordersHandled')}</span>
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">{logoutModal.orders}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 px-3 bg-gray-50 dark:bg-gray-900/60 rounded-lg">
                    <span className="text-sm text-gray-600 dark:text-gray-300">{t('common.revenue')}</span>
                    <span className="text-sm font-semibold text-green-600 dark:text-emerald-400">
                      {currencySymbolForLanguage(i18n.language)}{(logoutModal.revenue / 100).toFixed(2)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center">{t('sidebar.noOrdersShift')}</p>
              )}
            </div>

            {/* Actions */}
            <div className="px-6 pb-5 flex gap-3">
              <button
                onClick={() => setLogoutModal(null)}
                className="flex-1 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-700 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 border border-transparent dark:border-gray-600 transition-colors"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={confirmLogout}
                className="flex-1 py-2.5 text-sm font-medium text-white bg-red-600 rounded-xl hover:bg-red-700 transition-colors"
              >
                {t('nav.logout')}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </aside>
  );
};

export default Sidebar;
