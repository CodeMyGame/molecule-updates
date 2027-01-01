import React, { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth.store';
import { useLicenseStore } from '../../stores/license.store';
import { useCountryStore } from '../../stores/country.store';
import Sidebar from './Sidebar';
import Header from './Header';
import LicenseExpiryBanner from '../license/LicenseExpiryBanner';
import TaxRegionSettingsSync from '../tax/TaxRegionSettingsSync';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { ShieldX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTourStore } from '../../stores/tour.store';
import { useWhatsNewStore } from '../../stores/whatsNew.store';
import { useAssistantStore } from '../../stores/assistant.store';
import { ipc } from '../../lib/ipc';
import { canAccessRoute, getDefaultRouteForUser } from '../../lib/permissions';

const AssistantDrawer = lazy(() => import('../assistant/AssistantDrawer'));
const QuickTourModal = lazy(() => import('../tour/QuickTourModal'));
const WhatsNewModal = lazy(() => import('../whats-new/WhatsNewModal'));

const HARD_LOCKOUT_STATES = ['unlicensed', 'invalid', 'expired_hard'];

const SIDEBAR_ROUTE_ORDER: Record<string, number> = {
  '/billing': 0,
  '/tables': 1,
  '/kitchen': 2,
  '/menu': 3,
  '/qr-menu': 4,
  '/inventory': 5,
  '/customers': 6,
  '/staff': 7,
  '/reports': 8,
  '/settings': 9,
};

const ProtectedRoute: React.FC = () => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const currentUser = useAuthStore((s) => s.currentUser);
  const logout = useAuthStore((s) => s.logout);
  const openTour = useTourStore((s) => s.openTour);
  const isTourOpen = useTourStore((s) => s.isOpen);
  const isWhatsNewOpen = useWhatsNewStore((s) => s.isOpen);
  const isAssistantOpen = useAssistantStore((s) => s.isOpen);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    let timer: number | undefined;
    try {
      const seen = localStorage.getItem('molecule_pos_tour_seen');
      if (seen) return;

      // Only auto-trigger tour for freshly installed customers (0 orders, 0 sessions)
      ipc<boolean>(window.electronAPI.settings.isFreshInstall())
        .then((isFresh) => {
          if (cancelled) return;
          if (isFresh) {
            timer = window.setTimeout(() => {
              if (!cancelled) openTour(0);
            }, 800);
          } else {
            // Existing customer: mark as seen so it never pops up automatically
            localStorage.setItem('molecule_pos_tour_seen', 'true');
          }
        })
        .catch(() => {
          if (!cancelled) {
            localStorage.setItem('molecule_pos_tour_seen', 'true');
          }
        });
    } catch {
      /* ignore */
    }
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [isAuthenticated, openTour]);
  const status = useLicenseStore((s) => s.status);
  const isLoading = useLicenseStore((s) => s.isLoading);
  const revocationNoticeOpen = useLicenseStore((s) => s.revocationNoticeOpen);
  const dismissRevocationNotice = useLicenseStore((s) => s.dismissRevocationNotice);
  const fetchLicense = useLicenseStore((s) => s.fetch);
  const { t } = useTranslation();
  const navigate = useNavigate();
  // Re-render layout when country changes so amounts and icons update everywhere.
  useCountryStore((s) => s.countryId);

  // Re-check license on every protected-layout mount so expiry is caught
  // without requiring an app restart (e.g. app left open past expiry date).
  useEffect(() => {
    fetchLicense();
  }, []);

  const location = useLocation();
  const prevPathRef = useRef<string | null>(null);
  const [transitionClass, setTransitionClass] = useState<string>('');

  useLayoutEffect(() => {
    const prevPath = prevPathRef.current;
    prevPathRef.current = location.pathname;
    if (prevPath === null || prevPath === location.pathname) {
      return;
    }

    const prevIndex = SIDEBAR_ROUTE_ORDER[prevPath];
    const nextIndex = SIDEBAR_ROUTE_ORDER[location.pathname];

    if (prevIndex !== undefined && nextIndex !== undefined) {
      setTransitionClass(nextIndex > prevIndex ? 'page-enter-down' : 'page-enter-up');
    } else {
      setTransitionClass('page-enter-fade');
    }
  }, [location.pathname]);

  // Still fetching license status on first load — show nothing to avoid flash
  if (isLoading || status === null) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Hard lockout: no license, invalid key, or past grace period
  if (HARD_LOCKOUT_STATES.includes(status.state) && !revocationNoticeOpen) {
    return <Navigate to="/activate" replace />;
  }

  // Not logged in
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Role-based route guard
  if (!canAccessRoute(currentUser, location.pathname)) {
    return <Navigate to={getDefaultRouteForUser(currentUser)} replace />;
  }

  const acknowledgeRevocation = () => {
    dismissRevocationNotice();
    useLicenseStore.getState().markUnlicensed();
    logout();
    navigate('/activate', { replace: true });
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {revocationNoticeOpen && (
        <Modal
          isOpen
          onClose={acknowledgeRevocation}
          title={t('activate.licenseCancelledTitle', { defaultValue: 'License Cancelled' })}
          size="sm"
          closeOnOverlay={false}
          dismissible={false}
          footer={
            <Button variant="primary" size="md" fullWidth onClick={acknowledgeRevocation}>
              {t('numpad.ok', { defaultValue: 'OK' })}
            </Button>
          }
        >
          <div className="flex flex-col items-center gap-4 py-2 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400">
              <ShieldX size={44} strokeWidth={1.7} aria-hidden="true" />
            </div>
            <p role="alert" className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {t('activate.licenseCancelled', {
                defaultValue: 'Your license has been cancelled. Please contact your vendor.',
              })}
            </p>
          </div>
        </Modal>
      )}
      <TaxRegionSettingsSync />
      {isTourOpen && (
        <Suspense fallback={null}>
          <QuickTourModal />
        </Suspense>
      )}
      {isWhatsNewOpen && (
        <Suspense fallback={null}>
          <WhatsNewModal />
        </Suspense>
      )}
      {isAssistantOpen && (
        <Suspense fallback={null}>
          <AssistantDrawer />
        </Suspense>
      )}
      <Sidebar />
      <div className="flex flex-col flex-1 min-w-0">
        {/* License expiry warning banner */}
        {(status.state === 'expiring_soon' || status.state === 'expired_grace') && (
          <LicenseExpiryBanner status={status} />
        )}
        <Header />
        <main className="flex-1 overflow-hidden bg-gray-100 relative">
          <div
            key={location.pathname}
            className={`h-full w-full ${transitionClass}`}
            onAnimationEnd={(e) => {
              if (e.target !== e.currentTarget) return;
              setTransitionClass('');
            }}
          >
            <Suspense
              fallback={
                <div className="flex items-center justify-center h-full">
                  <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
};

export default ProtectedRoute;
